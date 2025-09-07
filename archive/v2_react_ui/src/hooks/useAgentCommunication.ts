import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import type { AgentMessage, AgentThread } from '../components/ThreadView';

// Message batching for performance
class MessageBatcher {
  private queue: AgentMessage[] = [];
  private batchTimeout: ReturnType<typeof setTimeout> | null = null;
  private readonly BATCH_SIZE = 10;
  private readonly BATCH_DELAY = 100; // ms
  private processBatch: (messages: AgentMessage[]) => void;

  constructor(processBatch: (messages: AgentMessage[]) => void) {
    this.processBatch = processBatch;
  }

  addMessage(message: AgentMessage) {
    console.log('[MessageBatcher] Adding message to queue:', message);
    this.queue.push(message);
    console.log('[MessageBatcher] Queue length:', this.queue.length);
    
    if (this.queue.length >= this.BATCH_SIZE) {
      console.log('[MessageBatcher] Batch size reached, flushing immediately');
      this.flush();
    } else if (!this.batchTimeout) {
      console.log('[MessageBatcher] Setting timeout for batch flush');
      this.batchTimeout = setTimeout(() => this.flush(), this.BATCH_DELAY);
    }
  }

  private flush() {
    console.log('[MessageBatcher] Flush called, queue length:', this.queue.length);
    if (this.queue.length === 0) return;
    
    const batch = this.queue.splice(0, this.BATCH_SIZE);
    console.log('[MessageBatcher] Flushing batch of', batch.length, 'messages');
    this.processBatch(batch);
    
    if (this.batchTimeout) {
      clearTimeout(this.batchTimeout);
      this.batchTimeout = null;
    }
    
    // Continue processing if more messages
    if (this.queue.length > 0) {
      this.batchTimeout = setTimeout(() => this.flush(), this.BATCH_DELAY);
    }
  }

  destroy() {
    if (this.batchTimeout) {
      clearTimeout(this.batchTimeout);
    }
  }
}

export interface UseAgentCommunicationOptions {
  maxThreads?: number;
  maxMessagesPerThread?: number;
  onNewThread?: (thread: AgentThread) => void;
  onThreadUpdate?: (thread: AgentThread) => void;
  onError?: (error: Error) => void;
}

export const useAgentCommunication = (options: UseAgentCommunicationOptions = {}) => {
  const {
    maxThreads = 50,
    maxMessagesPerThread = 1000,
    onNewThread,
    onThreadUpdate,
    onError
  } = options;

  const [threads, setThreads] = useState<Map<string, AgentThread>>(new Map());
  const [isConnected, setIsConnected] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  
  const batcherRef = useRef<MessageBatcher | null>(null);
  const activeQueriesRef = useRef<Map<string, string>>(new Map());
  const messageCounterRef = useRef<number>(0);

  // Process batched messages
  const processBatch = useCallback((messages: AgentMessage[]) => {
    console.log('[useAgentCommunication] Processing batch of', messages.length, 'messages');
    console.log('[useAgentCommunication] Messages to process:', messages);
    setThreads(prevThreads => {
      console.log('[useAgentCommunication] Previous threads:', prevThreads.size);
      console.log('[useAgentCommunication] Previous threads map:', Array.from(prevThreads.entries()));
      const newThreads = new Map(prevThreads);
      
      messages.forEach(message => {
        const conversationId = message.conversation_id;
        console.log('[useAgentCommunication] Processing message with conversation_id:', conversationId);
        console.log('[useAgentCommunication] Active queries:', Array.from(activeQueriesRef.current.entries()));
        
        let thread = newThreads.get(conversationId);
        
        if (!thread) {
          // Try to find a query for this conversation ID or any active query
          let query = activeQueriesRef.current.get(conversationId);
          
          // If no exact match, check if this might be an agent-initiated conversation
          // and look for the most recent user query
          if (!query && activeQueriesRef.current.size > 0) {
            // Get the most recent query
            const entries = Array.from(activeQueriesRef.current.entries());
            const mostRecent = entries[entries.length - 1];
            query = mostRecent[1];
            console.log('[useAgentCommunication] No exact match for conversation ID, using most recent query:', query);
          }
          
          query = query || 'Agent Discussion';
          
          thread = {
            id: conversationId,
            query,
            startTime: new Date(message.timestamp).getTime(),
            participants: [message.from_agent],
            messages: [],
            branches: [],
            isActive: true
          };
          console.log('[useAgentCommunication] Creating new thread:', conversationId, 'with query:', query);
          newThreads.set(conversationId, thread);
          onNewThread?.(thread);
        }
        
        // Add message to thread
        thread.messages.push({
          ...message,
          id: message.id || `${conversationId}-${thread.messages.length}`
        });
        
        // Update participants
        if (!thread.participants.includes(message.from_agent)) {
          thread.participants.push(message.from_agent);
        }
        if (message.to_agent !== 'all' && !thread.participants.includes(message.to_agent)) {
          thread.participants.push(message.to_agent);
        }
        
        // Limit messages per thread
        if (thread.messages.length > maxMessagesPerThread) {
          thread.messages = thread.messages.slice(-maxMessagesPerThread);
        }
        
        onThreadUpdate?.(thread);
      });
      
      // Limit total threads
      if (newThreads.size > maxThreads) {
        const sortedThreads = Array.from(newThreads.entries())
          .sort((a, b) => b[1].startTime - a[1].startTime)
          .slice(0, maxThreads);
        return new Map(sortedThreads);
      }
      
      console.log('[useAgentCommunication] Updated threads:', newThreads.size, 'threads with messages:', 
        Array.from(newThreads.values()).map(t => ({ id: t.id, messages: t.messages.length })));
      return newThreads;
    });
  }, [maxThreads, maxMessagesPerThread, onNewThread, onThreadUpdate]);

  // Create message batcher outside effect to maintain stability
  useEffect(() => {
    console.log('[useAgentCommunication] Batcher effect running, current batcher:', batcherRef.current);
    if (!batcherRef.current) {
      console.log('[useAgentCommunication] Creating new MessageBatcher');
      batcherRef.current = new MessageBatcher(processBatch);
      console.log('[useAgentCommunication] MessageBatcher created:', batcherRef.current);
    }
  }, [processBatch]);

  // Listen for Tauri events
  useEffect(() => {
    console.log('[useAgentCommunication] Effect running - setting up listeners');
    
    // Check for Tauri environment similar to existing codebase
    const windowAny = window as any;
    const hasTauriGlobal = windowAny.__TAURI__ && typeof windowAny.__TAURI__ === 'object';
    
    if (typeof window === 'undefined' || !hasTauriGlobal) {
      console.warn('Tauri not available, using mock data');
      return;
    }

    const { listen } = windowAny.__TAURI__.event;
    let unlistenFn: (() => void) | null = null;
    let mounted = true;

    const setupListener = async () => {
      try {
        
        console.log('[useAgentCommunication] Setting up agent-communication listener');
        
        // LEGACY LISTENER: Only for director summaries and thread tracking
        // IMPORTANT: Agent-to-agent messages MUST come from SwarmEventBus only
        // This listener should NOT process agent↔agent rows when "Route via Swarm" is ON
        const unlisten = await listen('agent-communication', (event: { payload: string }) => {
          if (!mounted) {
            console.log('[useAgentCommunication] Component unmounted, ignoring event');
            return;
          }
          
          try {
            const backendMessage = event.payload as any;
            
            // STRICT GUARD: Only process director-involved messages
            // All agent↔agent communication MUST go through SwarmEventBus
            const isDirectorInvolved = backendMessage.from_agent === 'director' || backendMessage.to_agent === 'director';
            
            if (!isDirectorInvolved) {
              // Silent skip - agent↔agent messages are handled by SwarmEventBus in LiveDiscussion
              return;
            }
            
            console.log('[useAgentCommunication] Processing director message:', {
              from: backendMessage.from_agent,
              to: backendMessage.to_agent,
              type: backendMessage.message_type
            });
            
            // Generate unique ID using conversation, agent, and counter
            messageCounterRef.current++;
            
            // Debug logging to track messages
            console.log('[useAgentCommunication] Processing director-related event:', {
              from: backendMessage.from_agent,
              to: backendMessage.to_agent,
              type: backendMessage.message_type,
              content: backendMessage.content.substring(0, 50) + '...',
              conversation_id: backendMessage.conversation_id,
              counter: messageCounterRef.current
            });
            
            // Convert backend message to our internal AgentMessage type
            const agentMessage: AgentMessage = {
              id: `${backendMessage.conversation_id}-${backendMessage.from_agent}-${messageCounterRef.current}`,
              from_agent: backendMessage.from_agent,
              to_agent: backendMessage.to_agent,
              message_type: backendMessage.message_type as AgentMessage['message_type'],
              content: backendMessage.content,
              conversation_id: typeof backendMessage.conversation_id === 'string' 
                ? backendMessage.conversation_id 
                : backendMessage.conversation_id,
              timestamp: typeof backendMessage.timestamp === 'string' 
                ? new Date(backendMessage.timestamp)
                : backendMessage.timestamp
            };
            batcherRef.current?.addMessage(agentMessage);
          } catch (error) {
            console.error('Error processing agent communication message:', error, event.payload);
            onError?.(error as Error);
          }
        });

        // Store the unlisten function for cleanup
        unlistenFn = unlisten;

        // Note: Removed agent-message listener as backend emits both agent-communication 
        // and agent-message events, causing duplicate processing

        setIsConnected(true);
        setConnectionError(null);
      } catch (error) {
        console.error('Failed to setup agent communication listener:', error);
        setConnectionError(error?.toString() || 'Unknown error');
        setIsConnected(false);
        onError?.(error as Error);
      }
    };

    setupListener();

    return () => {
      console.log('[useAgentCommunication] Effect cleanup - removing listeners');
      mounted = false;
      unlistenFn?.();
      batcherRef.current?.destroy();
    };
  }, [onError]); // Remove processBatch dependency - batcherRef maintains the latest version

  // Track user queries to associate with threads
  const trackUserQuery = useCallback((query: string, conversationId?: string) => {
    const id = conversationId || `query-${Date.now()}`;
    console.log('[useAgentCommunication] trackUserQuery called with:', { query, conversationId, id });
    activeQueriesRef.current.set(id, query);
    
    // Also track without hyphens (in case backend removes them)
    const idWithoutHyphens = id.replace(/-/g, '');
    activeQueriesRef.current.set(idWithoutHyphens, query);
    
    // Clean up old queries after 5 minutes
    setTimeout(() => {
      activeQueriesRef.current.delete(id);
      activeQueriesRef.current.delete(idWithoutHyphens);
    }, 5 * 60 * 1000);
    
    return id;
  }, []);

  // Mark thread as complete
  const completeThread = useCallback((threadId: string, summary?: string) => {
    setThreads(prev => {
      const newThreads = new Map(prev);
      const thread = newThreads.get(threadId);
      if (thread) {
        thread.isActive = false;
        thread.endTime = Date.now();
        if (summary) {
          thread.summary = summary;
        }
      }
      return newThreads;
    });
  }, []);

  // Clear all threads
  const clearThreads = useCallback(() => {
    setThreads(new Map());
    activeQueriesRef.current.clear();
  }, []);

  // Get threads as array and consolidate if needed
  const threadsArray = Array.from(threads.values());
  
  // Consolidate threads that start within 5 seconds of each other
  const consolidatedThreads = useMemo(() => {
    if (threadsArray.length <= 1) return threadsArray;
    
    const sorted = [...threadsArray].sort((a, b) => a.startTime - b.startTime);
    const consolidated: AgentThread[] = [];
    
    for (const thread of sorted) {
      const lastThread = consolidated[consolidated.length - 1];
      
      // If this thread starts within 5 seconds of the last one and has the same or similar query
      if (lastThread && 
          Math.abs(thread.startTime - lastThread.startTime) < 5000 &&
          (thread.query === 'Agent Discussion' || lastThread.query === 'Agent Discussion' || 
           thread.query === lastThread.query)) {
        // Merge threads
        lastThread.messages.push(...thread.messages);
        lastThread.messages.sort((a, b) => 
          new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
        );
        lastThread.participants = Array.from(new Set([
          ...lastThread.participants,
          ...thread.participants
        ]));
        if (thread.query !== 'Agent Discussion') {
          lastThread.query = thread.query;
        }
      } else {
        consolidated.push(thread);
      }
    }
    
    return consolidated;
  }, [threadsArray]);
  
  // Debug log thread state (only on changes)
  useEffect(() => {
    if (threadsArray.length > 0) {
      console.log('[useAgentCommunication] Active threads:', consolidatedThreads.length);
    }
  }, [consolidatedThreads.length]);

  return {
    threads: consolidatedThreads,
    isConnected,
    connectionError,
    trackUserQuery,
    completeThread,
    clearThreads
  };
};

// Mock data generator for testing
export const generateMockThread = (query: string): AgentThread => {
  const conversationId = `mock-${Date.now()}`;
  const startTime = Date.now() - 3000;
  const agents = ['director', 'alice', 'bob', 'charlie', 'dana'];
  
  const messages: AgentMessage[] = [
    {
      from_agent: 'director',
      to_agent: 'all',
      message_type: 'delegation',
      content: `Let's analyze: "${query}"`,
      conversation_id: conversationId,
      timestamp: new Date(startTime).toISOString()
    }
  ];
  
  // Generate random conversation
  for (let i = 0; i < Math.floor(Math.random() * 10) + 5; i++) {
    const fromAgent = agents[Math.floor(Math.random() * agents.length)];
    const toAgent = Math.random() > 0.7 ? 'all' : agents[Math.floor(Math.random() * agents.length)];
    
    messages.push({
      from_agent: fromAgent,
      to_agent: toAgent,
      message_type: ['response', 'question', 'task'][Math.floor(Math.random() * 3)] as any,
      content: generateMockContent(fromAgent),
      conversation_id: conversationId,
      timestamp: new Date(startTime + (i + 1) * 200).toISOString()
    });
  }
  
  return {
    id: conversationId,
    query,
    startTime,
    endTime: startTime + messages.length * 200,
    participants: agents.slice(0, Math.floor(Math.random() * 3) + 3),
    messages,
    branches: [],
    summary: 'The team discussed various approaches and reached a consensus on the implementation strategy.'
  };
};

const generateMockContent = (agent: string): string => {
  const templates = {
    director: [
      'Let me coordinate the team on this task.',
      'Based on our analysis, I recommend we proceed with option A.',
      'Team, please provide your insights on this approach.'
    ],
    alice: [
      'From a UX perspective, we should prioritize user experience.',
      'The interface needs to be intuitive and accessible.',
      'I suggest we implement progressive disclosure here.'
    ],
    bob: [
      'The backend architecture can handle this efficiently.',
      'Performance metrics show we can optimize this further.',
      'Let me run some benchmarks on this approach.'
    ],
    charlie: [
      'What if we try a completely different approach?',
      'I have a creative solution that might work here.',
      'Let\'s think outside the box on this one.'
    ],
    dana: [
      'We need to consider the deployment implications.',
      'This approach is practical and can be implemented quickly.',
      'Let\'s ensure this scales properly in production.'
    ]
  };
  
  const agentTemplates = templates[agent as keyof typeof templates] || templates.director;
  return agentTemplates[Math.floor(Math.random() * agentTemplates.length)];
};