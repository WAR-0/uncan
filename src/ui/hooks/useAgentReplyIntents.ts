import { useEffect, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import { 
  validateLLMReadyEvent 
} from '@/components/SwarmVisualization/swarm-event-validation';

// Reply intent handling is now centralized in SwarmRelay
// This hook only manages LLM ready state

export function useAgentReplyIntents() {
  const [llmReady, setLlmReady] = useState(false);
  
  // Listen for LLM ready event
  useEffect(() => {
    let unlistenLlmReady: (() => void) | null = null;
    
    const setupLlmListener = async () => {
      unlistenLlmReady = await listen<{ ready: boolean; error?: string }>('llm_ready', (event) => {
        // Validate the LLM ready event
        const validatedEvent = validateLLMReadyEvent(event.payload);
        if (!validatedEvent) {
          console.error('[AgentReplyIntents] Invalid llm_ready event - validation failed');
          return;
        }
        
        console.log('[AgentReplyIntents] LLM ready status:', validatedEvent);
        setLlmReady(validatedEvent.ready);
        
        if (!validatedEvent.ready && validatedEvent.error) {
          console.error('[AgentReplyIntents] LLM initialization error:', validatedEvent.error);
        }
      });
    };
    
    setupLlmListener();
    
    return () => {
      if (unlistenLlmReady) {
        unlistenLlmReady();
      }
    };
  }, []);
  
  // Reply intent handling has been moved to SwarmRelay for centralization
  // The SwarmRelay now handles all agent reply intents directly when the engine is registered
  // This ensures proper priority (0.7) and lineage tracking
  
  return { llmReady };
}