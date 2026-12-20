import { z } from 'zod';

export const NodeClassificationSchema = z.enum([
  'root',
  'directory',
  'component',
  'page',
  'route',
  'controller',
  'service',
  'model',
  'middleware',
  'utility',
  'hook',
  'configuration',
  'test',
  'unknown',
]);

export type NodeClassification = z.infer<typeof NodeClassificationSchema>;

export const RelationshipTypeSchema = z.enum([
  'IMPORTS',
  'RE_EXPORTS',
  'DYNAMIC_IMPORTS',
  'REQUIRES',
  'CALLS',
  'CONTAINS',
  'ROUTE_USES',
]);

export type RelationshipType = z.infer<typeof RelationshipTypeSchema>;

export const ConfidenceLevelSchema = z.enum(['high', 'medium', 'low']);
export type ConfidenceLevel = z.infer<typeof ConfidenceLevelSchema>;

export const EdgeEvidenceSchema = z.object({
  filePath: z.string(),
  line: z.number().int().nonnegative(),
  column: z.number().int().nonnegative().optional(),
  description: z.string(),
});

export type EdgeEvidence = z.infer<typeof EdgeEvidenceSchema>;

export const GraphNodeSchema = z.object({
  id: z.string(),
  label: z.string(),
  path: z.string(),
  kind: z.enum(['root', 'directory', 'file']),
  fileType: z.string(),
  classification: NodeClassificationSchema,
  importsCount: z.number().int().nonnegative(),
  exportsCount: z.number().int().nonnegative(),
  loc: z.number().int().nonnegative().default(0),
  symbols: z.array(z.string()).default([]),
  description: z.string().optional(),
  cluster: z.string().optional(),
});

export type GraphNode = z.infer<typeof GraphNodeSchema>;

export const GraphEdgeSchema = z.object({
  id: z.string(),
  source: z.string(),
  target: z.string(),
  type: RelationshipTypeSchema,
  confidence: ConfidenceLevelSchema.optional(),
  evidence: EdgeEvidenceSchema.optional(),
});

export type GraphEdge = z.infer<typeof GraphEdgeSchema>;

export const RepositoryMetadataSchema = z.object({
  owner: z.string(),
  name: z.string(),
  branch: z.string(),
  commitSha: z.string(),
  language: z.string(),
  description: z.string().optional(),
  stars: z.number().int().nonnegative().optional(),
  isDemo: z.boolean().optional(),
});

export type RepositoryMetadata = z.infer<typeof RepositoryMetadataSchema>;

export const LanguageStatSchema = z.object({
  name: z.string(),
  count: z.number().int().nonnegative(),
  percentage: z.number().nonnegative(),
});

export type LanguageStat = z.infer<typeof LanguageStatSchema>;

export const GraphStatisticsSchema = z.object({
  totalFiles: z.number().int().nonnegative(),
  analyzedFiles: z.number().int().nonnegative(),
  skippedFiles: z.number().int().nonnegative(),
  directories: z.number().int().nonnegative(),
  dependencies: z.number().int().nonnegative(),
  detectedLanguages: z.array(z.string()),
  languageBreakdown: z.array(LanguageStatSchema).optional(),
  clusterCounts: z.record(z.string(), z.number().int().nonnegative()).optional(),
  isPartial: z.boolean().optional(),
  partialReason: z.string().optional(),
});

export type GraphStatistics = z.infer<typeof GraphStatisticsSchema>;

export const CodebaseGraphSchema = z.object({
  repository: RepositoryMetadataSchema,
  nodes: z.array(GraphNodeSchema),
  edges: z.array(GraphEdgeSchema),
  statistics: GraphStatisticsSchema,
});

export type CodebaseGraph = z.infer<typeof CodebaseGraphSchema>;

export const AnalysisStatusSchema = z.enum([
  'queued',
  'processing',
  'completed',
  'partial',
  'failed',
]);

export type AnalysisStatus = z.infer<typeof AnalysisStatusSchema>;

export const AnalysisStageItemSchema = z.object({
  id: z.string(),
  label: z.string(),
  status: z.enum(['queued', 'in_progress', 'done', 'failed']),
  detail: z.string().optional(),
});

export type AnalysisStageItem = z.infer<typeof AnalysisStageItemSchema>;

export const AnalysisJobStatusResponseSchema = z.object({
  analysisId: z.string(),
  status: AnalysisStatusSchema,
  progress: z.number().min(0).max(100),
  currentStage: z.string(),
  stages: z.array(AnalysisStageItemSchema),
  repository: RepositoryMetadataSchema.partial().extend({
    owner: z.string(),
    name: z.string(),
  }),
  metrics: z.object({
    files: z.number().int().nonnegative(),
    edges: z.number().int().nonnegative(),
    languages: z.number().int().nonnegative(),
  }),
  languageBreakdown: z.array(LanguageStatSchema).optional(),
  error: z.string().optional(),
  errorCode: z.string().optional(),
  isPartial: z.boolean().optional(),
  partialReason: z.string().optional(),
  createdAt: z.string(),
  expiresAt: z.string(),
});

export type AnalysisJobStatusResponse = z.infer<typeof AnalysisJobStatusResponseSchema>;

export const AnalyzeRepositoryRequestSchema = z.object({
  repositoryUrl: z.string().trim().min(1, 'Repository URL is required'),
});

export type AnalyzeRepositoryRequest = z.infer<typeof AnalyzeRepositoryRequestSchema>;

export const AnalyzeRepositoryResponseSchema = z.object({
  analysisId: z.string(),
  status: AnalysisStatusSchema,
});

export type AnalyzeRepositoryResponse = z.infer<typeof AnalyzeRepositoryResponseSchema>;

export const FileDetailsResponseSchema = z.object({
  node: GraphNodeSchema,
  sourceCode: z.string().optional(),
  sourceTruncated: z.boolean().optional(),
  imports: z.array(z.object({
    specifier: z.string(),
    resolvedNodeId: z.string().optional(),
    resolvedPath: z.string().optional(),
    type: RelationshipTypeSchema,
    line: z.number().int().nonnegative(),
    isExternal: z.boolean(),
  })),
  exports: z.array(z.object({
    name: z.string(),
    kind: z.string(),
    line: z.number().int().nonnegative(),
  })),
  incomingDependencies: z.array(z.object({
    nodeId: z.string(),
    label: z.string(),
    path: z.string(),
    classification: NodeClassificationSchema,
    type: RelationshipTypeSchema,
    line: z.number().int().nonnegative(),
  })),
  outgoingDependencies: z.array(z.object({
    nodeId: z.string(),
    label: z.string(),
    path: z.string(),
    classification: NodeClassificationSchema,
    type: RelationshipTypeSchema,
    line: z.number().int().nonnegative(),
  })),
});

export type FileDetailsResponse = z.infer<typeof FileDetailsResponseSchema>;

export const FlowStepSchema = z.object({
  stepIndex: z.number().int().nonnegative(),
  nodeId: z.string(),
  label: z.string(),
  path: z.string(),
  classification: NodeClassificationSchema,
  edgeType: RelationshipTypeSchema.optional(),
  description: z.string(),
  line: z.number().int().nonnegative().optional(),
});

export type FlowStep = z.infer<typeof FlowStepSchema>;

export const ExecutionFlowSchema = z.object({
  id: z.string(),
  title: z.string(),
  routeBadge: z.string().optional(),
  confidence: ConfidenceLevelSchema,
  steps: z.array(FlowStepSchema),
});

export type ExecutionFlow = z.infer<typeof ExecutionFlowSchema>;

export const FlowsResponseSchema = z.object({
  analysisId: z.string(),
  label: z.string(),
  flows: z.array(ExecutionFlowSchema),
});

export type FlowsResponse = z.infer<typeof FlowsResponseSchema>;

export const SourceReferenceSchema = z.object({
  nodeId: z.string(),
  label: z.string(),
  path: z.string(),
  classification: NodeClassificationSchema,
});

export type SourceReference = z.infer<typeof SourceReferenceSchema>;

export const ExplainRequestSchema = z.object({
  nodeId: z.string().min(1),
});

export type ExplainRequest = z.infer<typeof ExplainRequestSchema>;

export const ExplainResponseSchema = z.object({
  nodeId: z.string(),
  explanation: z.string(),
  references: z.array(SourceReferenceSchema),
  cached: z.boolean().optional(),
});

export type ExplainResponse = z.infer<typeof ExplainResponseSchema>;

export const ChatMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string(),
});

export type ChatMessage = z.infer<typeof ChatMessageSchema>;

export const AskRequestSchema = z.object({
  question: z.string().trim().min(1).max(1000),
  selectedNodeId: z.string().optional(),
  conversationHistory: z.array(ChatMessageSchema).max(10).default([]),
});

export type AskRequest = z.infer<typeof AskRequestSchema>;

export const AskResponseSchema = z.object({
  answer: z.string(),
  references: z.array(SourceReferenceSchema),
  evidenceInsufficient: z.boolean().optional(),
});

export type AskResponse = z.infer<typeof AskResponseSchema>;

export const EntryPointInfoSchema = z.object({
  nodeId: z.string(),
  path: z.string(),
  label: z.string(),
  role: z.string(),
  evidence: z.string(),
  reason: z.string(),
});

export type EntryPointInfo = z.infer<typeof EntryPointInfoSchema>;

export const ArchitectureAreaSchema = z.object({
  id: z.string(),
  label: z.string(),
  count: z.number().int().nonnegative(),
  description: z.string(),
});

export type ArchitectureArea = z.infer<typeof ArchitectureAreaSchema>;

export const TourStepSchema = z.object({
  stepIndex: z.number().int().nonnegative(),
  nodeId: z.string(),
  path: z.string(),
  label: z.string(),
  title: z.string(),
  explanation: z.string(),
  role: z.string(),
});

export type TourStep = z.infer<typeof TourStepSchema>;

export const SummaryResponseSchema = z.object({
  analysisId: z.string(),
  repository: RepositoryMetadataSchema,
  statistics: GraphStatisticsSchema,
  overview: z.string().optional(),
  overviewGeneratedByAi: z.boolean().optional(),
  repoKind: z.enum(['fullstack', 'frontend', 'backend', 'library']).optional(),
  entryPoints: z.array(EntryPointInfoSchema).optional(),
  architectureAreas: z.array(ArchitectureAreaSchema).optional(),
  explorationRecommendations: z.array(z.string()).optional(),
  tourSteps: z.array(TourStepSchema).optional(),
  suggestedQuestions: z.array(z.string()).optional(),
});

export type SummaryResponse = z.infer<typeof SummaryResponseSchema>;

export const DEFAULT_IMPACT_RELATIONSHIPS: RelationshipType[] = [
  'IMPORTS',
  'RE_EXPORTS',
  'DYNAMIC_IMPORTS',
  'REQUIRES',
];

export const ImpactRequestSchema = z.object({
  nodeId: z.string().min(1),
  maxDepth: z.number().int().min(1).max(5).default(3),
  relationshipTypes: z
    .array(RelationshipTypeSchema)
    .min(1)
    .default(DEFAULT_IMPACT_RELATIONSHIPS),
});

export type ImpactRequest = z.infer<typeof ImpactRequestSchema>;

export const ImpactAffectedNodeSchema = z.object({
  id: z.string(),
  label: z.string(),
  path: z.string(),
  classification: NodeClassificationSchema,
  hop: z.number().int().positive(),
  relationshipType: RelationshipTypeSchema,
  parentNodeId: z.string(),
  parentPath: z.string(),
  sourceFile: z.string(),
  sourceLine: z.number().int().nonnegative().optional(),
  evidenceDescription: z.string(),
});

export type ImpactAffectedNode = z.infer<typeof ImpactAffectedNodeSchema>;

export const ImpactLevelSchema = z.object({
  hop: z.number().int().positive(),
  nodes: z.array(ImpactAffectedNodeSchema),
});

export type ImpactLevel = z.infer<typeof ImpactLevelSchema>;

export const ImpactPathStepSchema = z.object({
  nodeId: z.string(),
  path: z.string(),
  relationshipType: RelationshipTypeSchema.optional(),
  line: z.number().int().nonnegative().optional(),
});

export const ImpactPathSchema = z.object({
  targetNodeId: z.string(),
  targetPath: z.string(),
  hop: z.number().int().positive(),
  steps: z.array(ImpactPathStepSchema),
});

export type ImpactPath = z.infer<typeof ImpactPathSchema>;

export const ImpactResponseSchema = z.object({
  selectedNode: z.object({
    id: z.string(),
    label: z.string(),
    path: z.string(),
    classification: NodeClassificationSchema,
  }),
  summary: z.object({
    directDependents: z.number().int().nonnegative(),
    indirectDependents: z.number().int().nonnegative(),
    totalAffectedFiles: z.number().int().nonnegative(),
    maxDepth: z.number().int().positive(),
  }),
  levels: z.array(ImpactLevelSchema),
  paths: z.array(ImpactPathSchema),
  limitations: z.array(z.string()),
});

export type ImpactResponse = z.infer<typeof ImpactResponseSchema>;

export const ExplainImpactRequestSchema = z.object({
  nodeId: z.string().min(1),
  maxDepth: z.number().int().min(1).max(5).default(3),
  relationshipTypes: z
    .array(RelationshipTypeSchema)
    .min(1)
    .default(DEFAULT_IMPACT_RELATIONSHIPS),
  question: z.string().trim().max(500).optional(),
});

export type ExplainImpactRequest = z.infer<typeof ExplainImpactRequestSchema>;

export const ExplainImpactResponseSchema = z.object({
  nodeId: z.string(),
  explanation: z.string(),
  references: z.array(SourceReferenceSchema),
  cached: z.boolean().optional(),
});

export type ExplainImpactResponse = z.infer<typeof ExplainImpactResponseSchema>;
