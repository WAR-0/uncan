import { useEffect, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import { Loader2, CheckCircle, AlertCircle } from 'lucide-react';
import { validateLLMReadyEvent } from '@/components/SwarmVisualization/swarm-event-validation';

export function LLMStatusChip() {
  const [llmReady, setLlmReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    let unlisten: (() => void) | null = null;

    const setupListener = async () => {
      unlisten = await listen<{ ready: boolean; error?: string }>('llm_ready', (event) => {
        const validatedEvent = validateLLMReadyEvent(event.payload);
        if (!validatedEvent) {
          console.error('[LLMStatusChip] Invalid llm_ready event');
          return;
        }
        
        console.log('[LLMStatusChip] LLM ready status:', validatedEvent);
        setLlmReady(validatedEvent.ready);
        setError(validatedEvent.error || null);

        // Hide chip after 3 seconds if LLM is ready
        if (validatedEvent.ready) {
          setTimeout(() => setIsVisible(false), 3000);
        }
      });
    };

    setupListener();

    return () => {
      if (unlisten) {
        unlisten();
      }
    };
  }, []);

  if (!isVisible) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50">
      <div className={`
        flex items-center gap-2 px-3 py-2 rounded-lg shadow-lg
        ${llmReady ? 'bg-success/10 border border-success/20' : 
          error ? 'bg-error/10 border border-error/20' : 
          'bg-bg-secondary border border-border'}
        transition-all duration-300
      `}>
        {!llmReady && !error && (
          <>
            <Loader2 className="w-4 h-4 text-text-muted animate-spin" />
            <span className="text-xs text-text-muted">LLM warming up...</span>
          </>
        )}
        
        {llmReady && (
          <>
            <CheckCircle className="w-4 h-4 text-success" />
            <span className="text-xs text-success">LLM ready</span>
          </>
        )}
        
        {error && (
          <>
            <AlertCircle className="w-4 h-4 text-error" />
            <span className="text-xs text-error">LLM error</span>
          </>
        )}
      </div>
    </div>
  );
}