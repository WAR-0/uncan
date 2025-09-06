# Frontend State Management Migration Guide

This guide explains how to migrate from the old API-based state management to the new event-driven system.

## Overview of Changes

### Before (Old Pattern)
- Zustand stores contained API calls
- Components triggered API calls through store actions
- State updates happened after API responses
- No real-time sync with backend state

### After (New Pattern)
- Zustand stores are pure state containers
- Components call Tauri commands directly
- Backend events automatically update store state
- Real-time sync with optimistic updates

## Step-by-Step Migration

### 1. Import the New Types

```typescript
import { AppEvent, EventEnvelope } from '../types/backend-events';
```

### 2. Initialize Backend Sync in Your App

```typescript
import { useBackendSyncInitializer } from './hooks/useBackendSync';
import { ConnectionStatus } from './components/ConnectionStatus';

function App() {
  // Initialize backend event synchronization
  const { isConnected } = useBackendSyncInitializer();

  return (
    <div>
      {/* Your app content */}
      <ConnectionStatus />
    </div>
  );
}
```

### 3. Update Store Usage

#### Old Store Pattern
```typescript
// ❌ Old way - store has API calls
const useChatStore = create((set) => ({
  messages: [],
  sendMessage: async (content) => {
    const result = await invoke('send_message', { content });
    set(state => ({ messages: [...state.messages, result] }));
  },
}));
```

#### New Store Pattern
```typescript
// ✅ New way - store is pure state
const useChatStore = create((set) => ({
  messages: [],
  // Only state setters, no API calls
  addMessage: (message) => set(state => ({ 
    messages: [...state.messages, message] 
  })),
  addOptimisticMessage: (tempId, message) => {
    // Handle optimistic updates
  },
}));
```

### 4. Update Component Usage

#### Old Component Pattern
```typescript
// ❌ Old way - component uses store action
function ChatComponent() {
  const { sendMessage } = useChatStore();
  
  const handleSend = async () => {
    await sendMessage(content); // Store handles API call
  };
}
```

#### New Component Pattern
```typescript
// ✅ New way - component calls Tauri directly
import { useTauriCommands } from '../hooks/useTauriCommands';

function ChatComponent() {
  const { sendMessage } = useTauriCommands();
  const { isConnected } = useConnectionStore();
  
  const handleSend = async () => {
    // Direct API call with optimistic updates
    await sendMessage(conversationId, content);
  };
}
```

### 5. Handle Optimistic Updates

```typescript
function MessageInput() {
  const { sendMessage } = useTauriCommands();
  const [isLoading, setIsLoading] = useState(false);
  
  const handleSend = async (content: string) => {
    setIsLoading(true);
    try {
      // This automatically handles optimistic updates
      await sendMessage(conversationId, content);
    } catch (error) {
      // Error handling - optimistic message will show as error
      console.error('Failed to send message:', error);
    } finally {
      setIsLoading(false);
    }
  };
}
```

### 6. Add Connection Awareness

```typescript
function MyComponent() {
  const { isConnected, connectionStatus } = useConnectionStore();
  
  return (
    <div>
      {!isConnected() && (
        <div className="banner">
          Offline - actions will be queued
        </div>
      )}
      
      <button 
        disabled={!isConnected() && !canWorkOffline}
        onClick={handleAction}
      >
        Send Message
      </button>
    </div>
  );
}
```

## Store Migration Examples

### Chat Store
```typescript
// ✅ New chat store
interface ChatStore {
  // State only
  conversations: Record<string, Conversation>;
  messages: Record<string, Message[]>;
  
  // Pure state actions
  addConversation: (conv: Conversation) => void;
  addMessage: (convId: string, message: Message) => void;
  addOptimisticMessage: (convId: string, tempId: string, message: MessageData) => void;
  confirmOptimisticMessage: (tempId: string, realMessage: Message) => void;
  rollbackOptimisticMessage: (tempId: string) => void;
}
```

### Terminal Store
```typescript
// ✅ New terminal store
interface TerminalStore {
  // State only
  sessions: Record<string, TerminalSession>;
  executionStates: Record<string, ExecutionState>;
  
  // Pure state actions
  addSession: (session: TerminalSession) => void;
  appendOutput: (sessionId: string, output: string) => void;
  setExecutionState: (sessionId: string, state: ExecutionState) => void;
}
```

### Agent Store
```typescript
// ✅ New agent store  
interface AgentStore {
  // State only
  agents: Record<string, Agent>;
  tasks: Record<string, Task>;
  
  // Pure state actions
  registerAgent: (agent: Agent) => void;
  updateAgentStatus: (agentId: string, status: AgentStatus) => void;
  addTask: (task: Task) => void;
  updateTaskStatus: (taskId: string, status: TaskStatus) => void;
}
```

## Component Patterns

### Loading States
```typescript
function MyComponent() {
  const [isLoading, setIsLoading] = useState(false);
  const { createConversation } = useTauriCommands();
  
  const handleCreate = async () => {
    setIsLoading(true);
    try {
      await createConversation(title);
    } finally {
      setIsLoading(false);
    }
  };
}
```

### Error Handling
```typescript
function MyComponent() {
  const [error, setError] = useState<string | null>(null);
  
  const handleAction = async () => {
    setError(null);
    try {
      await someCommand();
    } catch (err) {
      setError(err.message);
    }
  };
  
  return (
    <div>
      {error && <div className="error">{error}</div>}
      {/* component content */}
    </div>
  );
}
```

### Offline Queueing
```typescript
function MyComponent() {
  const { queueAction, isConnected } = useConnectionStore();
  
  const handleOfflineAction = async () => {
    if (!isConnected()) {
      // Queue for later execution
      queueAction(() => invoke('my_command', params));
      showToast('Action queued - will execute when online');
    } else {
      await invoke('my_command', params);
    }
  };
}
```

## Testing the Migration

1. Check that `useBackendSyncInitializer()` is called in your App component
2. Verify that components use `useTauriCommands()` instead of store actions
3. Test optimistic updates work correctly
4. Test offline queueing functionality
5. Verify connection status indicator shows correct state

## Event Flow Debugging

To debug the event flow:

```typescript
// Enable debug logging
console.debug('[BackendSync] Event received:', event);

// Check event stats
const { getEventStats } = useTauriCommands();
const stats = await getEventStats();
console.log('Total events processed:', stats.total_events);
```

## Common Issues

### Events Not Received
- Check that `useBackendSyncInitializer()` is called in App component
- Verify backend is emitting events correctly
- Check browser console for connection errors

### Store State Not Updating
- Ensure backend events match the expected type structure
- Check that event handlers in `useBackendSync.ts` are correct
- Verify store actions are being called from event handlers

### Optimistic Updates Not Working
- Check that `tempId` generation is unique
- Verify `confirmOptimisticMessage`/`rollbackOptimisticMessage` are called
- Ensure backend sends confirmation events

### Connection Issues
- Check Tauri app configuration
- Verify event listener setup
- Test with demo commands to isolate issues