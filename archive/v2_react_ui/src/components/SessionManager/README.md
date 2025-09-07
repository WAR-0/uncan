# SessionManager Component

A React component for managing goal-driven work sessions with task assignment and progress tracking.

## Features

- **Session Creation**: Create new work sessions with goals and descriptions
- **Task Management**: Add tasks with priorities and agent assignments
- **Task Locking**: Lock task list to prevent changes during execution
- **Progress Tracking**: Visual progress bars and completion statistics
- **Agent Assignment**: Assign tasks to specific agents/worktrees
- **Status Management**: Track session and task status (draft, active, paused, completed)
- **Tauri Integration**: Emits events and integrates with backend for persistence

## Usage

```tsx
import { SessionManager } from '@/components/SessionManager';

function App() {
  return (
    <div className="h-screen">
      <SessionManager className="w-full h-full" />
    </div>
  );
}
```

## Required Tauri Commands

The component expects these Tauri commands to be implemented in the backend:

### Session Management
- `create_session(request: CreateSessionRequest)` - Create a new session
- `update_session(request: UpdateSessionRequest)` - Update session details
- `get_current_session()` - Get the currently active session
- `get_session_progress(session_id: string)` - Get session progress data

### Task Management
- `create_task(request: CreateTaskRequest)` - Add a task to a session
- `update_task(request: UpdateTaskRequest)` - Update task details/status

### Events
- `emit_event(event: string, payload: any)` - Emit events to other components

## Tauri Events

The component listens for these events:

- `session_updated` - Session data changed
- `task_updated` - Task status or details changed
- `session_progress_updated` - Progress metrics updated

And emits:

- `session_created` - New session was created

## Database Schema

The component expects PostgreSQL tables with this structure:

```sql
CREATE TABLE work_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR NOT NULL,
    goal TEXT NOT NULL,
    description TEXT,
    status VARCHAR NOT NULL CHECK (status IN ('draft', 'active', 'paused', 'completed', 'cancelled')),
    tasks_locked BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    started_at TIMESTAMP,
    completed_at TIMESTAMP,
    metadata JSONB
);

CREATE TABLE session_tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID REFERENCES work_sessions(id) ON DELETE CASCADE,
    title VARCHAR NOT NULL,
    description TEXT,
    priority VARCHAR NOT NULL CHECK (priority IN ('low', 'medium', 'high', 'critical')),
    assigned_agent VARCHAR,
    status VARCHAR NOT NULL CHECK (status IN ('pending', 'in_progress', 'completed', 'blocked')),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    dependencies JSONB,
    estimated_duration INTEGER
);
```

## TypeScript Types

All types are exported from `@/types/session`:

- `WorkSession` - Main session interface
- `SessionTask` - Task interface
- `CreateSessionRequest` - Session creation payload
- `UpdateSessionRequest` - Session update payload
- `CreateTaskRequest` - Task creation payload
- `UpdateTaskRequest` - Task update payload
- `SessionProgress` - Progress statistics
- `AgentOption` - Available agents for assignment

## Styling

The component uses Tailwind CSS with custom design tokens:

- `bg-primary`, `bg-secondary`, `bg-tertiary` - Background colors
- `text-primary`, `text-secondary`, `text-muted` - Text colors
- `accent`, `success`, `warning`, `error` - Status colors
- `border-subtle`, `focus` - Border colors

## Agent Integration

Tasks can be assigned to agents from multiple sources:

1. **Live Agents**: From the agents store (connected agents)
2. **Worktree Agents**: Predefined agents for each worktree
   - orchestration
   - terminal-engine  
   - react-ui
   - context-analyzer
   - chat-backend
   - testing

## State Management

The component manages local state and integrates with:

- `useAgents()` - Get connected agents
- Activity Logger - Log operations and errors
- Tauri Events - Real-time updates

## Example Session Flow

1. **Create Session**: User sets goal and title
2. **Add Tasks**: Break down goal into actionable tasks
3. **Assign Agents**: Delegate tasks to appropriate specialists
4. **Lock Tasks**: Prevent changes to task list
5. **Start Session**: Begin work execution
6. **Track Progress**: Monitor completion status
7. **Complete Session**: Mark as finished when goal achieved

## Error Handling

- Displays error banners for failed operations
- Logs errors to activity logger
- Graceful fallbacks for missing data
- Validation for required fields

## Performance Considerations

- Optimistic updates for better UX
- Debounced API calls
- Efficient re-renders with proper keys
- Memory cleanup for event listeners