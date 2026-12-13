import { BranchId, SectionInstance, TemplatePageKey } from './builder';

export type SwarmAgentId =
  | 'ORCHESTRATOR'
  | 'EYE-VISION'
  | 'SECTION-ARCHITECT'
  | 'CMS-METAOBJECT'
  | 'COMMERCE-SYNC'
  | 'QA-SENTINEL';

export type AgentExecutionStatus = 'Idle' | 'Running' | 'Done' | 'Patched';

export type SwarmBrainMode = 'local' | 'cloud' | 'hybrid';

export type SwarmPromptLanguage = 'en' | 'bn' | 'mixed';

export interface SwarmToolCallTrace {
  id: string;
  name: string;
  agentId: SwarmAgentId;
  args: Record<string, unknown>;
  status: 'Running' | 'Applied' | 'Skipped' | 'Error';
  resultSummaryEn?: string;
  resultSummaryBn?: string;
  affectedCount?: number;
  durationMs?: number;
  serverExecuted?: boolean;
}

export interface SwarmDiffFieldChange {
  field: string;
  before: string;
  after: string;
}

export interface SwarmDiffEntry {
  id: string;
  entityType: 'product' | 'order' | 'rfq' | 'section' | 'metaobject' | 'discount' | 'courier';
  entityId: string;
  label: string;
  action: 'created' | 'updated' | 'patched' | 'dispatched';
  fields: SwarmDiffFieldChange[];
}

export interface SwarmRollbackSnapshot {
  runId: string;
  capturedAt: string;
  labelEn: string;
  labelBn: string;
  reverted: boolean;
  templates: Record<TemplatePageKey, SectionInstance[]>;
  metaobjects: unknown[];
  discounts: unknown[];
  builderProducts: unknown[];
  createdVaultProductIds: string[];
  updatedVaultProducts: Record<string, Record<string, unknown>>;
  createdVaultOrderIds: string[];
  updatedVaultOrders: Record<string, Record<string, unknown>>;
  createdRfqIds: string[];
}

export interface SwarmStreamRunState {
  runId: string;
  prompt: string;
  detectedLang: SwarmPromptLanguage;
  brainUsed: SwarmBrainMode;
  status: 'idle' | 'preflight' | 'streaming' | 'awaiting_tools' | 'completed' | 'error' | 'aborted';
  activeAgent: SwarmAgentId | null;
  phaseLabelEn: string;
  phaseLabelBn: string;
  narrativeText: string;
  localLatencyMs: number;
  totalElapsedMs: number;
  hasVisionAttachment: boolean;
  hasVoiceInput: boolean;
  toolCalls: SwarmToolCallTrace[];
  diffs: SwarmDiffEntry[];
  snapshotId: string | null;
  errorMessage: string | null;
  canEscalateToGemini?: boolean;
}

export type SwarmDirectiveId =
  | 'full_storefront_build'
  | 'spawn_vertical_drop'
  | 'distant_shuffle_all'
  | 'bind_regional_markets'
  | 'validate_schema_pack'
  | 'run_qa_and_fix'
  | 'custom';

export interface SwarmAgentDescriptor {
  id: SwarmAgentId;
  roleEn: string;
  roleBn: string;
  code: string;
}

export interface SwarmPipelineStep {
  agentId: SwarmAgentId;
  status: AgentExecutionStatus;
  summaryEn: string;
  summaryBn: string;
  handoffTo?: SwarmAgentId;
}

export interface SwarmTraceEvent {
  id: string;
  timestamp: string;
  agentId: SwarmAgentId;
  status: AgentExecutionStatus;
  messageEn: string;
  messageBn: string;
  patchTag?: string;
  brainMode?: SwarmBrainMode;
}

export interface QaAuditFinding {
  sectionId: string;
  sectionName: string;
  check: 'density' | 'italics' | 'media_adjacency' | 'schema';
  passed: boolean;
  detailEn: string;
  detailBn: string;
}

export interface QaAuditReport {
  passedCount: number;
  totalChecks: number;
  zeroItalicsCompliant: boolean;
  schemaValid: boolean;
  adjacentRepeats: number;
  denseHeadingsCount: number;
  findings: QaAuditFinding[];
  auditedAt: string;
}

export interface SwarmWorkflowRecord {
  id: string;
  directiveId: SwarmDirectiveId;
  labelEn: string;
  labelBn: string;
  targetTemplate: TemplatePageKey;
  branchId: BranchId;
  agentsExecuted: SwarmAgentId[];
  brainMode: SwarmBrainMode;
  executionMs: number;
  timestamp: string;
  summaryEn: string;
  summaryBn: string;
}

export interface SwarmConfigState {
  autoQaFix: boolean;
  distantStrideSeed: number;
  packAuthor: string;
  packLicense: string;
}

export interface SwarmExecutionState {
  running: boolean;
  brainMode: SwarmBrainMode;
  activeDirective: SwarmDirectiveId | null;
  customPrompt: string;
  recentPrompts: string[];
  lastExecutionMs: number;
  cloudError: string | null;
  agentStatuses: Record<SwarmAgentId, AgentExecutionStatus>;
  agentOutputs: Record<SwarmAgentId, string>;
  pipelineSteps: SwarmPipelineStep[];
  executionLog: SwarmTraceEvent[];
  lastQaReport: QaAuditReport | null;
  workflowHistory: SwarmWorkflowRecord[];
  config: SwarmConfigState;
  streamRun?: SwarmStreamRunState | null;
  rollbackSnapshots?: SwarmRollbackSnapshot[];
}

