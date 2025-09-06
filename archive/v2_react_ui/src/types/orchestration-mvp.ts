// Orchestration MVP UI Types (stubs)

export type WOStatus =
  | 'Planning'
  | 'Queued'
  | 'Active'
  | 'WaitingApproval'
  | 'PROpen'
  | 'WaitingCI'
  | 'InReview'
  | 'Done'
  | 'Merged'
  | 'Abandoned'
  | 'Blocked';

export interface WorkOrderNode {
  id: string;
  title: string;
  status: WOStatus;
  assignees: string[];
  priority: number;
  risk: 'low' | 'med' | 'high';
  progress?: number; // 0..1
}

export interface WorkOrderEdge {
  from: string;
  to: string;
  ready: boolean;
}

export type LeaseMode = 'Read' | 'Write';

export interface LeaseOverlay {
  path: string;
  holder: string;
  mode: LeaseMode;
  ttlIso: string; // ISO string
  workOrderId?: string;
}

export interface ChangeSetSummary {
  base_commit: string;
  files: Array<{ path: string; hunkCount: number }>;
}

export interface AmpEnvelope<T = unknown> {
  id: string;
  version: '0.1';
  created_at: string; // ISO
  work_order_id?: string;
  correlation_id?: string;
  intent: { kind: string; data: T };
}

export interface CiStatus {
  state: 'queued' | 'running' | 'success' | 'failed' | 'canceled';
  url?: string;
}
