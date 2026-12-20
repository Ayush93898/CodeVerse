import {
  AnalysisJobStatusResponse,
  AnalyzeRepositoryResponse,
  AskRequest,
  AskResponse,
  CodebaseGraph,
  ExplainImpactRequest,
  ExplainImpactResponse,
  ExplainResponse,
  FileDetailsResponse,
  FlowsResponse,
  ImpactRequest,
  ImpactResponse,
  SummaryResponse,
} from '@codeverse/shared';

const API_BASE = '/api';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(message: string, status: number, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

async function requestJson<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(options?.headers || {}),
      },
      ...options,
    });
  } catch {
    throw new ApiClientError(
      'Unable to reach the CodeVerse backend server. Ensure the server is running.',
      0,
      'NETWORK_ERROR'
    );
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg = data?.error?.message || `Request failed with status ${res.status}`;
    const errCode = data?.error?.code || 'API_ERROR';
    throw new ApiClientError(errMsg, res.status, errCode);
  }
  return data as T;
}

export const api = {
  analyzeRepository(repositoryUrl: string): Promise<AnalyzeRepositoryResponse> {
    return requestJson('/repositories/analyze', {
      method: 'POST',
      body: JSON.stringify({ repositoryUrl }),
    });
  },

  startDemoAnalysis(): Promise<AnalyzeRepositoryResponse> {
    return requestJson('/repositories/demo', {
      method: 'POST',
    });
  },

  getAnalysisStatus(analysisId: string, signal?: AbortSignal): Promise<AnalysisJobStatusResponse> {
    return requestJson(`/analyses/${encodeURIComponent(analysisId)}`, { signal });
  },

  getGraph(analysisId: string): Promise<CodebaseGraph> {
    return requestJson(`/analyses/${encodeURIComponent(analysisId)}/graph`);
  },

  getSummary(analysisId: string): Promise<SummaryResponse> {
    return requestJson(`/analyses/${encodeURIComponent(analysisId)}/summary`);
  },

  getFileDetails(analysisId: string, nodeId: string): Promise<FileDetailsResponse> {
    return requestJson(
      `/analyses/${encodeURIComponent(analysisId)}/files/${encodeURIComponent(nodeId)}`
    );
  },

  getFlows(analysisId: string): Promise<FlowsResponse> {
    return requestJson(`/analyses/${encodeURIComponent(analysisId)}/flows`);
  },

  explainNode(analysisId: string, nodeId: string): Promise<ExplainResponse> {
    return requestJson(`/analyses/${encodeURIComponent(analysisId)}/explain`, {
      method: 'POST',
      body: JSON.stringify({ nodeId }),
    });
  },

  askQuestion(analysisId: string, payload: AskRequest): Promise<AskResponse> {
    return requestJson(`/analyses/${encodeURIComponent(analysisId)}/ask`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  computeImpact(analysisId: string, payload: ImpactRequest): Promise<ImpactResponse> {
    return requestJson(`/analyses/${encodeURIComponent(analysisId)}/impact`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  explainImpact(
    analysisId: string,
    payload: ExplainImpactRequest
  ): Promise<ExplainImpactResponse> {
    return requestJson(`/analyses/${encodeURIComponent(analysisId)}/impact/explain`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
