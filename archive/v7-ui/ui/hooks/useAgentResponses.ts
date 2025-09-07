import { useEffect } from 'react';
import { listen, type TauriEventPayload } from '@/utils/tauriApi';
import { useAppStore } from '@/store';
import { AgentType } from '@/types';

export function useAgentResponses() {
  const { addSuggestion, updateAgentStatus, setError } = useAppStore();

  useEffect(() => {
    let unlistenPromise: Promise<() => void> | null = null;

    const setupListener = async () => {
      try {
        const unlisten = await listen('agent_responses', (responses: TauriEventPayload<any[]>) => {
          
          responses.payload.forEach(response => {
            // Update agent status to 'responding'
            updateAgentStatus(response.agent_type as AgentType, 'responding');
          
          // Handle different display types
          if (response.display_type === 'inline') {
            addSuggestion({
              agent: response.agent_type as AgentType,
              content: response.content,
              position: response.metadata?.position,
              priority: response.metadata?.priority || 'medium',
            });
            
            // Auto-dismiss if configured
            if (response.metadata?.auto_dismiss && response.metadata?.dismiss_after_ms) {
              setTimeout(() => {
                // In a real implementation, we'd dismiss specific suggestion by ID
              }, response.metadata.dismiss_after_ms);
            }
          } else if (response.display_type === 'toast') {
            // Handle toast notifications
            // TODO: Implement toast notification system
          } else if (response.display_type === 'panel') {
            // Handle panel displays
            // TODO: Implement panel display system
          }
          
          // Reset agent status after a delay
          setTimeout(() => {
            updateAgentStatus(response.agent_type as AgentType, 'idle');
          }, 2000);
        });
        });
        
        return unlisten;
      } catch (error) {
        setError('agent', 'Failed to connect to agent system');
        throw error;
      }
    };

    // Set up the listener
    unlistenPromise = setupListener();

    // Cleanup
    return () => {
      if (unlistenPromise) {
        unlistenPromise.then(unlisten => unlisten());
      }
    };
  }, [addSuggestion, updateAgentStatus]);
}

// Hook to measure agent response time
export function useAgentMetrics() {
  useEffect(() => {
    let unlistenPromise: Promise<() => void> | null = null;
    const requestTimestamps = new Map<string, number>();

    const setupListeners = async () => {
      try {
        // Listen for agent requests (to measure start time)
        const unlistenRequest = await listen('agent_request_sent', (event: TauriEventPayload<{id: string}>) => {
          requestTimestamps.set(event.payload.id, Date.now());
          // Set loading state for this request
          useAppStore.getState().setAgentLoading(event.payload.id, true);
        });

      // Listen for agent responses (to measure end time)
      const unlistenResponse = await listen('agent_response_received', (event: TauriEventPayload<{id: string}>) => {
        const startTime = requestTimestamps.get(event.payload.id);
        if (startTime) {
          Date.now() - startTime;
          
          // Clear loading state for this request
          useAppStore.getState().setAgentLoading(event.payload.id, false);
          
          // Track metrics
          if (window.performance && window.performance.measure) {
            window.performance.measure(
              `agent-response-${event.payload.id}`,
              `agent-request-${event.payload.id}`
            );
          }
          
          requestTimestamps.delete(event.payload.id);
        }
      });

        return () => {
          unlistenRequest();
          unlistenResponse();
        };
      } catch (error) {
        throw error;
      }
    };

    unlistenPromise = setupListeners();

    return () => {
      if (unlistenPromise) {
        unlistenPromise.then(cleanup => cleanup());
      }
    };
  }, []);
}