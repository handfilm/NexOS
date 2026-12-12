import { BranchId, SectionInstance, TemplatePageKey } from './builder';

export type SwarmAgentId =
  | 'ORCHESTRATOR'
  | 'EYE-VISION'
  | 'SECTION-ARCHITECT'
  | 'CMS-METAOBJECT'
  | 'COMMERCE-SYNC'
  | 'QA-SENTINEL';

export type AgentExecutionStatus = 'Idle' | 'Running' | 'Done' | 'Patched';

export type SwarmBrainMode = 'local' | 'cloud';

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
}
