import { invoke } from '@/utils/tauriApi';
import { useConnectionStore } from '../store/connection';
import { useChatStore } from '../store/chat';

// Type-safe command invocation with error handling and queueing

export function useTauriCommands() {
  const { isConnected, queueAction } = useConnectionStore();
  const { addOptimisticMessage, confirmOptimisticMessage, rollbackOptimisticMessage } = useChatStore();

  // Chat commands
  const createConversation = async (title: string): Promise<{ id: string } | void> => {
    if (!isConnected()) {
      queueAction(() => createConversation(title));
      return;
    }

    try {
      const result = await invoke('create_conversation', { title }) as { id: string };
      return result;
    } catch (error) {
      console.error('Failed to create conversation:', error);
      throw error;
    }
  };

  const sendMessage = async (conversationId: string, content: string) => {
    // Add optimistic message immediately
    const tempId = `temp-${Date.now()}`;
    addOptimisticMessage(conversationId, tempId, {
      role: 'user',
      content,
      metadata: {},
      timestamp: new Date().toISOString(),
    });

    if (!isConnected()) {
      // Queue the action for later
      queueAction(async () => {
        try {
          const result = await invoke('send_user_message', { conversationId, content });
          confirmOptimisticMessage(tempId, result as any);
        } catch (error) {
          rollbackOptimisticMessage(tempId);
          throw error;
        }
      });
      return tempId;
    }

    try {
      const result = await invoke('send_user_message', { conversationId, content });
      confirmOptimisticMessage(tempId, result as any);
      return result;
    } catch (error) {
      rollbackOptimisticMessage(tempId);
      console.error('Failed to send message:', error);
      throw error;
    }
  };

  // Terminal commands
  const createTerminal = async (params: { cols: number; rows: number }): Promise<string | void> => {
    if (!isConnected()) {
      queueAction(() => createTerminal(params));
      return;
    }

    try {
      const result = await invoke('create_terminal', params) as string;
      return result;
    } catch (error) {
      console.error('Failed to create terminal:', error);
      throw error;
    }
  };

  const writeTerminal = async (id: string, data: string): Promise<void> => {
    if (!isConnected()) {
      queueAction(() => writeTerminal(id, data));
      return;
    }

    try {
      await invoke('write_terminal', { id, data });
    } catch (error) {
      console.error('Failed to write to terminal:', error);
      throw error;
    }
  };

  // Agent commands
  const getAgentStatus = async () => {
    if (!isConnected()) {
      throw new Error('Cannot fetch agent status while disconnected');
    }

    try {
      const result = await invoke('get_agent_status');
      return result;
    } catch (error) {
      console.error('Failed to get agent status:', error);
      throw error;
    }
  };

  const processTerminalContext = async (terminalId: string, context: any): Promise<any> => {
    if (!isConnected()) {
      queueAction(() => processTerminalContext(terminalId, context));
      return;
    }

    try {
      const result = await invoke('process_terminal_context', { terminalId, context });
      return result;
    } catch (error) {
      console.error('Failed to process terminal context:', error);
      throw error;
    }
  };

  // State demo commands (for testing)
  const demoChatWithEvents = async () => {
    try {
      const result = await invoke('demo_chat_with_events') as string;
      return result;
    } catch (error) {
      console.error('Failed to run chat demo:', error);
      throw error;
    }
  };

  const demoTerminalWithEvents = async () => {
    try {
      const result = await invoke('demo_terminal_with_events') as string;
      return result;
    } catch (error) {
      console.error('Failed to run terminal demo:', error);
      throw error;
    }
  };

  const getEventStats = async () => {
    try {
      const result = await invoke('get_event_stats') as { total_events: number; start_time: string };
      return result;
    } catch (error) {
      console.error('Failed to get event stats:', error);
      throw error;
    }
  };

  return {
    // Chat
    createConversation,
    sendMessage,
    
    // Terminal
    createTerminal,
    writeTerminal,
    
    // Agents
    getAgentStatus,
    processTerminalContext,
    
    // Demos
    demoChatWithEvents,
    demoTerminalWithEvents,
    getEventStats,
  };
}