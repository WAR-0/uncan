// TypeScript types for SessionManager component

export interface SessionTask {
  id: string;
  title: string;
  description?: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  assigned_agent?: string;
  status: 'pending' | 'in_progress' | 'completed' | 'blocked';
  created_at: Date;
  updated_at: Date;
  dependencies?: string[]; // Task IDs this task depends on
  estimated_duration?: number; // Minutes
}

export interface WorkSession {
  id: string;
  title: string;
  goal: string;
  description?: string;
  status: 'draft' | 'active' | 'paused' | 'completed' | 'cancelled';
  tasks: SessionTask[];
  tasks_locked: boolean;
  created_at: Date;
  updated_at: Date;
  started_at?: Date;
  completed_at?: Date;
  metadata?: {
    project_path?: string;
    agent_preferences?: Record<string, any>;
    session_notes?: string;
  };
}

export interface SessionProgress {
  session_id: string;
  total_tasks: number;
  completed_tasks: number;
  in_progress_tasks: number;
  blocked_tasks: number;
  completion_percentage: number;
  estimated_time_remaining?: number; // Minutes
}

export interface CreateSessionRequest {
  title: string;
  goal: string;
  description?: string;
  initial_tasks?: Omit<SessionTask, 'id' | 'created_at' | 'updated_at'>[];
}

export interface UpdateSessionRequest {
  session_id: string;
  title?: string;
  goal?: string;
  description?: string;
  status?: WorkSession['status'];
  tasks_locked?: boolean;
  metadata?: WorkSession['metadata'];
}

export interface CreateTaskRequest {
  session_id: string;
  title: string;
  description?: string;
  priority: SessionTask['priority'];
  assigned_agent?: string;
  estimated_duration?: number;
  dependencies?: string[];
}

export interface UpdateTaskRequest {
  session_id: string;
  task_id: string;
  title?: string;
  description?: string;
  priority?: SessionTask['priority'];
  assigned_agent?: string;
  status?: SessionTask['status'];
  estimated_duration?: number;
  dependencies?: string[];
}

export interface AgentOption {
  id: string;
  name: string;
  worktree?: string;
  capabilities?: string[];
}