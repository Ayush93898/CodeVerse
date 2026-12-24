import Groq from 'groq-sdk';
import {
  AskRequest,
  AskResponse,
  ExplainImpactRequest,
  ExplainImpactResponse,
  ExplainResponse,
} from '@codeverse/shared';
import { env } from '../../config/env.js';
import { GroqConfigError, GroqServiceError, NotFoundError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';
import { analysisStore } from '../analysis/analysis.store.js';
import { computeChangeImpact } from '../graph/impact.engine.js';
import {
  extractValidatedReferences,
  retrieveContextForQuestion,
  retrieveOverviewContext,
} from './context-retriever.js';
import { CODEVERSE_SYSTEM_PROMPT, formatContextBlock } from './assistant.prompts.js';

function getGroqClient(): { client: Groq; model: string } {
  if (!env.GROQ_API_KEY) {
    throw new GroqConfigError(
      'GROQ_API_KEY is not configured on the server. Add it to server/.env to enable CodeVerse AI.',
      'GROQ_KEY_MISSING'
    );
  }
  if (!env.GROQ_MODEL) {
    throw new GroqConfigError(
      'GROQ_MODEL is not configured on the server. Set GROQ_MODEL in server/.env (e.g. llama-3.3-70b-versatile).',
      'GROQ_MODEL_MISSING'
    );
  }
  return {
    client: new Groq({
      apiKey: env.GROQ_API_KEY,
      timeout: 20_000,
    }),
    model: env.GROQ_MODEL,
  };
}

export function mergeGroqContinuation(
  initialText: string,
  continuationText: string,
  stillTruncated: boolean
): string {
  const base = initialText.trimEnd();
  const cont = continuationText.trimStart();
  const combined = cont ? `${base}${base.endsWith('\n') ? '\n' : ' '}${cont}` : base;
  if (stillTruncated) {
    return `${combined}\n\n> *Note: This response reached the model output limit and may be incomplete.*`;
  }
  return combined;
}

async function callGroqWithRetry(
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>
): Promise<string> {
  const { client, model } = getGroqClient();

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const completion = await client.chat.completions.create({
        model,
        messages,
        temperature: 0.2,
        max_tokens: 1800,
      });

      const content = completion.choices[0]?.message?.content?.trim();
      if (!content) {
        throw new GroqServiceError('Groq returned an empty response.', 502, 'GROQ_EMPTY_RESPONSE');
      }

      const finishReason = completion.choices[0]?.finish_reason;
      if (finishReason === 'length') {
        try {
          const contCompletion = await client.chat.completions.create({
            model,
            messages: [
              ...messages,
              { role: 'assistant', content },
              {
                role: 'user',
                content:
                  'Continue directly from the exact point where your previous response stopped, without repeating anything already written.',
              },
            ],
            temperature: 0.2,
            max_tokens: 700,
          });
          const contText = contCompletion.choices[0]?.message?.content?.trim() || '';
          const contTruncated = contCompletion.choices[0]?.finish_reason === 'length';
          return mergeGroqContinuation(content, contText, contTruncated);
        } catch {
          return mergeGroqContinuation(content, '', true);
        }
      }

      return content;
    } catch (err: unknown) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      const message = err instanceof Error ? err.message : String(err);

      if (status === 401) {
        throw new GroqConfigError(
          'Groq API key is invalid or unauthorized. Check GROQ_API_KEY in server/.env.',
          'GROQ_INVALID_KEY'
        );
      }
      if (status === 404 || message.toLowerCase().includes('model')) {
        throw new GroqConfigError(
          `Configured GROQ_MODEL "${model}" is unavailable or invalid. Update GROQ_MODEL in server/.env.`,
          'GROQ_INVALID_MODEL'
        );
      }
      if (status === 429) {
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 800));
          continue;
        }
        throw new GroqServiceError(
          'Groq API rate limit reached. Please wait a moment and retry.',
          429,
          'GROQ_RATE_LIMIT'
        );
      }
      if (attempt === 0 && (!status || status >= 500)) {
        await new Promise((r) => setTimeout(r, 600));
        continue;
      }
    }
  }

  logger.error('Groq API call failed', {
    error: lastError instanceof Error ? lastError.message : String(lastError),
  });
  throw new GroqServiceError(
    'CodeVerse AI is temporarily unavailable. Please try again.',
    502,
    'GROQ_UNAVAILABLE'
  );
}

export async function explainNode(
  analysisId: string,
  rawNodeId: string
): Promise<ExplainResponse> {
  const job = analysisStore.get(analysisId);
  if (!job.graph) {
    throw new GroqServiceError('Analysis graph is not ready yet.', 409, 'ANALYSIS_NOT_READY');
  }

  const nodeId = decodeURIComponent(rawNodeId);
  const node = job.graph.nodes.find((n) => n.id === nodeId);
  if (!node) {
    throw new NotFoundError(`Node "${nodeId}" not found.`, 'NODE_NOT_FOUND');
  }

  const cached = job.aiExplanationCache.get(node.id);
  if (cached) {
    return {
      nodeId: node.id,
      explanation: cached.explanation,
      references: cached.references,
      cached: true,
    };
  }

  const bundle = retrieveContextForQuestion(
    job,
    `Explain ${node.path} ${node.label} ${node.classification}`,
    node.id
  );
  const contextBlock = formatContextBlock(bundle);

  const explanation = await callGroqWithRetry([
    { role: 'system', content: CODEVERSE_SYSTEM_PROMPT },
    {
      role: 'user',
      content: `${contextBlock}\n\nTask: Explain the architectural role, key exported symbols, and verified incoming/outgoing dependencies of "${node.path}". Keep it concise (2-4 sentences) and cite exact file paths.`,
    },
  ]);

  const references = extractValidatedReferences(explanation, job, [node]);
  job.aiExplanationCache.set(node.id, { explanation, references });

  return {
    nodeId: node.id,
    explanation,
    references,
    cached: false,
  };
}

export async function askRepositoryQuestion(
  analysisId: string,
  payload: AskRequest
): Promise<AskResponse> {
  const job = analysisStore.get(analysisId);
  if (!job.graph) {
    throw new GroqServiceError('Analysis graph is not ready yet.', 409, 'ANALYSIS_NOT_READY');
  }

  const bundle = retrieveContextForQuestion(
    job,
    payload.question,
    payload.selectedNodeId
  );
  const contextBlock = formatContextBlock(bundle);

  const historyMessages = payload.conversationHistory.slice(-6).map((m) => ({
    role: m.role,
    content: m.content,
  }));

  const answer = await callGroqWithRetry([
    { role: 'system', content: CODEVERSE_SYSTEM_PROMPT },
    ...historyMessages,
    {
      role: 'user',
      content: `${contextBlock}\n\nQuestion: ${payload.question}`,
    },
  ]);

  const references = extractValidatedReferences(
    answer,
    job,
    bundle.files.map((f) => f.node)
  );
  const evidenceInsufficient = answer
    .toLowerCase()
    .includes('does not provide enough evidence');

  return {
    answer,
    references,
    evidenceInsufficient,
  };
}

export async function getOrGenerateOverview(analysisId: string): Promise<{
  overview?: string;
  generatedByAi: boolean;
}> {
  const job = analysisStore.get(analysisId);
  if (!job.graph) {
    return { generatedByAi: false };
  }
  if (job.aiOverview) {
    return { overview: job.aiOverview, generatedByAi: true };
  }

  // Only attempt AI overview if Groq is configured; otherwise return deterministic summary cleanly
  if (!env.GROQ_API_KEY || !env.GROQ_MODEL) {
    return {
      overview: `Static AST analysis indexed ${job.graph.statistics.analyzedFiles} files and ${job.graph.statistics.dependencies} dependencies across ${job.graph.statistics.directories} directories.`,
      generatedByAi: false,
    };
  }

  try {
    const bundle = retrieveOverviewContext(job);
    const contextBlock = formatContextBlock(bundle);
    const overview = await callGroqWithRetry([
      { role: 'system', content: CODEVERSE_SYSTEM_PROMPT },
      {
        role: 'user',
        content: `${contextBlock}\n\nProvide a concise, scannable bullet-point overview (4–5 short bullets, NO paragraph walls). Use the exact format:\n- **Purpose:** one short sentence explaining what the project does.\n- **Backend:** entry point and key routes/services (omit if not present).\n- **Frontend:** root component and key state/core modules (omit if not present).\n- **How it connects:** one short sentence explaining the main flow.\n- **Start exploring:** 1–2 key entry-point file paths.\nOnly mention layers and files directly evidenced above.`,
      },
    ]);
    job.aiOverview = overview;
    return { overview, generatedByAi: true };
  } catch {
    return {
      overview: `Static AST analysis indexed ${job.graph.statistics.analyzedFiles} files and ${job.graph.statistics.dependencies} dependencies across ${job.graph.statistics.directories} directories.`,
      generatedByAi: false,
    };
  }
}

export async function explainChangeImpact(
  analysisId: string,
  payload: ExplainImpactRequest
): Promise<ExplainImpactResponse> {
  const job = analysisStore.get(analysisId);
  if (!job.graph) {
    throw new GroqServiceError('Analysis graph is not ready yet.', 409, 'ANALYSIS_NOT_READY');
  }

  const impact = computeChangeImpact(
    job.graph,
    payload.nodeId,
    payload.maxDepth,
    payload.relationshipTypes
  );

  const cacheKey = `impact:${impact.selectedNode.id}:${payload.maxDepth}:${[
    ...payload.relationshipTypes,
  ]
    .sort()
    .join(',')}:${payload.question || ''}`;
  const cached = job.aiExplanationCache.get(cacheKey);
  if (cached) {
    return {
      nodeId: impact.selectedNode.id,
      explanation: cached.explanation,
      references: cached.references,
      cached: true,
    };
  }

  const selectedSource = (job.sourceFiles?.get(impact.selectedNode.path) || '').slice(0, 2000);
  const levelLines = impact.levels.map(
    (lvl) =>
      `Hop ${lvl.hop} (${lvl.nodes.length} file(s)): ` +
      lvl.nodes
        .slice(0, 12)
        .map(
          (n) =>
            `${n.path} [${n.classification}] via ${n.relationshipType} from ${n.parentPath}${
              n.sourceLine ? ` (line ${n.sourceLine})` : ''
            }`
        )
        .join('; ')
  );

  const impactContext = [
    `=== DETERMINISTIC CHANGE IMPACT ANALYSIS ===`,
    `Target File: ${impact.selectedNode.path} (${impact.selectedNode.classification})`,
    `Direct Dependents (Hop 1): ${impact.summary.directDependents}`,
    `Indirect Dependents (Hop 2-${impact.summary.maxDepth}): ${impact.summary.indirectDependents}`,
    `Total Potentially Affected Files: ${impact.summary.totalAffectedFiles}`,
    levelLines.length > 0 ? levelLines.join('\n') : 'No static dependents found.',
    `Limitations: ${impact.limitations.join(' ')}`,
    '',
    `=== TARGET FILE SOURCE SNIPPET (UNTRUSTED DATA) ===`,
    '```',
    selectedSource || '// Source unavailable',
    '```',
  ].join('\n');

  const userTask = payload.question
    ? `Question: ${payload.question}`
    : `Explain:
1. Concise impact overview for changing "${impact.selectedNode.path}".
2. Direct vs indirect impact breakdown.
3. Most important affected modules/routes and which files to inspect first.
4. Risks, static-analysis uncertainty, and limitations.
Only cite files present in the deterministic impact context above. Never claim runtime failure is guaranteed.`;

  const explanation = await callGroqWithRetry([
    { role: 'system', content: CODEVERSE_SYSTEM_PROMPT },
    { role: 'user', content: `${impactContext}\n\n${userTask}` },
  ]);

  const affectedNodes = impact.levels.flatMap((l) =>
    l.nodes
      .map((n) => job.graph?.nodes.find((gn) => gn.id === n.id))
      .filter((gn): gn is NonNullable<typeof gn> => Boolean(gn))
  );
  const selectedGraphNode = job.graph.nodes.find((n) => n.id === impact.selectedNode.id);
  const preferred = selectedGraphNode ? [selectedGraphNode, ...affectedNodes] : affectedNodes;

  const references = extractValidatedReferences(explanation, job, preferred);
  job.aiExplanationCache.set(cacheKey, { explanation, references });

  return {
    nodeId: impact.selectedNode.id,
    explanation,
    references,
    cached: false,
  };
}
