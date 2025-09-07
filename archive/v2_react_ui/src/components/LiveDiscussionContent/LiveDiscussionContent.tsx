import { useEffect, useState, useMemo, useRef, useCallback } from 'react';
// import { listen } from '@/utils/tauriApi';
import { ChevronDown, ChevronRight, Lock, Unlock, AlertCircle, AlertTriangle, MessageSquare, User, Users, Send, Grid3x3 } from 'lucide-react';
import { SwarmRelay } from '@/lib/swarmRelay';
import { UIEventBus } from '../../lib/UIEventBus';
import { useAgents } from '@/store/agents';
import { SwarmEventBus } from '@/components/SwarmVisualization/swarm-events';
import { MatrixView } from './MatrixView';
import { VirtualizedBurstList } from './VirtualizedBurstList';
import { validateEvent, isProximityTxStart, isMessageDelivered, type EventV1 } from '@/types/eventsV1';
import type { AgentChatter, MessageBurst } from './types';
export type { AgentChatter, MessageBurst } from './types';

type EnRouteStub = {
  stub_id: string;
  from_agent: string;
  to_agent: string;
  start_time: number;
  approach_ms: number;
  timeout_handle?: ReturnType<typeof setTimeout>;
  progress_handle?: ReturnType<typeof setInterval>;
  progress_percent: number;
};

type FilterType = 'all' | 'errors' | 'mentions' | 'replies';
type ViewMode = 'all' | 'threads' | 'agent-pov' | 'matrix';

type ConversationInfo = {
  key: string;
  participants: string[];
  lastMessage: AgentChatter | null;
  unreadCount: number;
  messageCount: number;
  highestLevel: 'info' | 'warn' | 'error';
};

export function LiveDiscussionContent() {
  // Core view state
  const [viewMode, setViewMode] = useState<ViewMode>('all');
  const [filter, setFilter] = useState<FilterType>('all');
  const [isLocked, setIsLocked] = useState(false);
  const [expandedBursts, setExpandedBursts] = useState<Set<number>>(new Set());
  const [showNewMessages, setShowNewMessages] = useState(false);
  const [isProcessing] = useState(false);
  const [viewedBurstIds, setViewedBurstIds] = useState<Set<string>>(new Set());
  const [burstUnreadCounts, setBurstUnreadCounts] = useState<Map<string, number>>(new Map());
  
  // Composer state
  const [composerInput, setComposerInput] = useState('');
  const [composerTarget, setComposerTarget] = useState<string>('all');
  const composerInputRef = useRef<HTMLTextAreaElement>(null);
  
  // Get agents from store
  const { agents } = useAgents();
  
  // Enhanced conversation indexing
  const [messagesByConv, setMessagesByConv] = useState<Map<string, AgentChatter[]>>(new Map());
  const [conversationsByAgent, setConversationsByAgent] = useState<Map<string, Set<string>>>(new Map());
  const [unreadByConv, setUnreadByConv] = useState<Map<string, number>>(new Map());
  const [unreadByAgent, setUnreadByAgent] = useState<Map<string, number>>(new Map());
  const [lastSeenTsByView, setLastSeenTsByView] = useState<Map<string, number>>(new Map());
  
  // Selection state
  const [selectedConversationKey, setSelectedConversationKey] = useState<string>('');
  const [selectedAgent, setSelectedAgent] = useState<string>('');
  
  // En route tracking state
  const [enRouteStubs, setEnRouteStubs] = useState<Map<string, EnRouteStub>>(new Map());
  const [stubProgress, setStubProgress] = useState<Map<string, number>>(new Map());
  const [pendingDeliveries, setPendingDeliveries] = useState<number>(0);
  // Keep a ref mirror to avoid effect re-runs cancelling batch flushes
  const enRouteStubsRef = useRef<Map<string, EnRouteStub>>(new Map());
  useEffect(() => {
    enRouteStubsRef.current = enRouteStubs;
  }, [enRouteStubs]);
  
  // Legacy state for compatibility (kept for potential future use)
  const [, setConversations] = useState<Map<string, AgentChatter[]>>(new Map());
  
  // Refs for auto-scroll behavior
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const lastScrollPositionRef = useRef(0);
  const batchTimeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const pendingMessagesRef = useRef<AgentChatter[]>([]);

  // Helper to generate conversation key
  const getConversationKey = (message: AgentChatter): string => {
    // If has explicit conversation_id, use it
    if (message.conversation_id) {
      return message.conversation_id;
    }
    
    // If broadcast (to "all" or no recipient)
    if (!message.to_agent || message.to_agent === 'all') {
      return 'broadcast';
    }
    
    // For two participants, create sorted key
    const participants = [message.from_agent, message.to_agent].sort();
    return participants.join('|');
  };
  
  // Helper to extract participants from key
  const getParticipantsFromKey = (key: string): string[] => {
    if (key === 'broadcast') return ['all'];
    if (key.includes('|')) return key.split('|');
    // Assume it's a conversation_id, try to extract from messages
    return [];
  };
  
  // Helper to normalize conversation ID (legacy compatibility)
  const normalizeConversationId = (id?: string) => id || '_default';

  // Batch message updates for performance
  const processPendingMessages = useCallback(() => {
    if (pendingMessagesRef.current.length === 0) return;
    
    const messagesToProcess = [...pendingMessagesRef.current];
    pendingMessagesRef.current = [];
    
    const currentTime = Date.now();
    
    // Deduplicate messages based on content, from, to, and timestamp
    const seen = new Set<string>();
    const uniqueMessages = messagesToProcess.filter(msg => {
      const key = `${msg.from_agent}|${msg.to_agent}|${msg.content}|${msg.timestamp}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
    
    // Update enhanced indexes
    setMessagesByConv(prev => {
      const updated = new Map(prev);
      
      for (const message of uniqueMessages) {
        const convKey = getConversationKey(message);
        const existing = updated.get(convKey) || [];
        
        // Additional deduplication check against existing messages
        const isDuplicate = existing.some(existingMsg => 
          existingMsg.from_agent === message.from_agent &&
          existingMsg.to_agent === message.to_agent &&
          existingMsg.content === message.content &&
          existingMsg.timestamp === message.timestamp
        );
        
        if (!isDuplicate) {
          // Ring buffer: keep last 200 messages
          const newBuffer = [...existing, message].slice(-200);
          updated.set(convKey, newBuffer);
          
          // Auto-select first conversation for threads view
          if (!selectedConversationKey && updated.size === 1) {
            setSelectedConversationKey(convKey);
          }
        }
      }
      
      return updated;
    });
    
    // Update agent conversation index
    setConversationsByAgent(prev => {
      const updated = new Map(prev);
      
      for (const message of messagesToProcess) {
        const convKey = getConversationKey(message);
        
        // Add to from_agent's conversations
        const fromConvs = updated.get(message.from_agent) || new Set();
        fromConvs.add(convKey);
        updated.set(message.from_agent, fromConvs);
        
        // Add to to_agent's conversations if not broadcast
        if (message.to_agent && message.to_agent !== 'all') {
          const toConvs = updated.get(message.to_agent) || new Set();
          toConvs.add(convKey);
          updated.set(message.to_agent, toConvs);
        }
      }
      
      return updated;
    });
    
    // Update unread counts based on current view
    const currentViewKey = `${viewMode}:${viewMode === 'threads' ? selectedConversationKey : viewMode === 'agent-pov' ? selectedAgent : ''}`;
    const lastSeen = lastSeenTsByView.get(currentViewKey) || 0;
    
    setUnreadByConv(prev => {
      const updated = new Map(prev);
      
      for (const message of messagesToProcess) {
        const convKey = getConversationKey(message);
        const messageTime = message.timestamp ? new Date(message.timestamp).getTime() : currentTime;
        
        if (messageTime > lastSeen) {
          const current = updated.get(convKey) || 0;
          updated.set(convKey, current + 1);
        }
      }
      
      return updated;
    });
    
    setUnreadByAgent(prev => {
      const updated = new Map(prev);
      
      for (const message of messagesToProcess) {
        const messageTime = message.timestamp ? new Date(message.timestamp).getTime() : currentTime;
        
        if (messageTime > lastSeen) {
          // Increment for from_agent
          const fromCurrent = updated.get(message.from_agent) || 0;
          updated.set(message.from_agent, fromCurrent + 1);
          
          // Increment for to_agent if not broadcast
          if (message.to_agent && message.to_agent !== 'all') {
            const toCurrent = updated.get(message.to_agent) || 0;
            updated.set(message.to_agent, toCurrent + 1);
          }
        }
      }
      
      return updated;
    });
    
    // Legacy compatibility: update old conversations state
    setConversations(prev => {
      const updated = new Map(prev);
      
      for (const message of messagesToProcess) {
        const convId = normalizeConversationId(message.conversation_id);
        const existing = updated.get(convId) || [];
        const newBuffer = [...existing, message].slice(-200);
        updated.set(convId, newBuffer);
      }
      
      return updated;
    });
  }, [viewMode, selectedConversationKey, selectedAgent, lastSeenTsByView]);

  // Listen for Agents updates via UIEventBus (reduces duplicate window listeners)
  useEffect(() => {
    const unsub = UIEventBus.on('agents:updated', () => {
      // Placeholder: side-effect consolidation via event bus
    });
    return () => unsub();
  }, []);

  // SwarmEventBus listeners - Single source of truth for message timing
  useEffect(() => {
    // Handle agent intent - insert en route stub
    const unsubIntent = SwarmEventBus.on('agent_intent', (event) => {
      console.log('[LiveDiscussion] Agent intent:', event.from, '→', event.to);
      const stubId = `stub-${event.from}-${event.to}-${Date.now()}`;
      
      // Increment pending deliveries count
      setPendingDeliveries(prev => prev + 1);
      
      // Insert lightweight stub message
      const stubMessage: AgentChatter = {
        from_agent: event.from,
        to_agent: event.to,
        content: '⟳ En route...',
        timestamp: new Date().toISOString(),
        message_type: 'stub',
        stub_id: stubId,
        is_stub: true,
        status: 'en_route' as const
      };
      
      pendingMessagesRef.current.push(stubMessage);
      
      if (batchTimeoutRef.current) {
        clearTimeout(batchTimeoutRef.current);
      }
      
      batchTimeoutRef.current = setTimeout(() => {
        processPendingMessages();
      }, 50);
    });
    
    // Handle chase started - store approach time and start progress
    const unsubChase = SwarmEventBus.on('chase_started', (event) => {
      console.log('[LiveDiscussion] Chase started:', event.from, '→', event.to);
      const stubId = `stub-${event.from}-${event.to}-${Date.now()}`;
      const approachMs = (event as { approach_ms?: number } as unknown as { approach_ms?: number }).approach_ms || 2000;
      
      // Create en route stub with progress tracking
      const stub: EnRouteStub = {
        stub_id: stubId,
        from_agent: event.from,
        to_agent: event.to,
        start_time: Date.now(),
        approach_ms: approachMs,
        progress_percent: 0
      };
      
      // Start progress animation
      const progressInterval = setInterval(() => {
        setEnRouteStubs(prev => {
          const current = prev.get(stubId);
          if (!current) {
            clearInterval(progressInterval);
            return prev;
          }
          
          const elapsed = Date.now() - current.start_time;
          const progress = Math.min(100, (elapsed / approachMs) * 100);
          
          setStubProgress(prev => {
            const updated = new Map(prev);
            updated.set(stubId, progress);
            return updated;
          });
          
          if (progress >= 100) {
            clearInterval(progressInterval);
          }
          
          return prev;
        });
      }, 50);
      
      stub.progress_handle = progressInterval;
      
      // Set timeout for failure
      const timeoutHandle = setTimeout(() => {
        console.log('[LiveDiscussion] Chase timeout for stub:', stubId);
        
        // Decrement pending deliveries count on failure
        setPendingDeliveries(prev => Math.max(0, prev - 1));
        
        setEnRouteStubs(prev => {
          const current = prev.get(stubId);
          if (current) {
            if (current.progress_handle) clearInterval(current.progress_handle);
          }
          const updated = new Map(prev);
          updated.delete(stubId);
          return updated;
        });
        
        // Mark stub as failed in messages
        setMessagesByConv(prev => {
          const updated = new Map(prev);
          updated.forEach((messages, key) => {
            const updatedMessages = messages.map(msg => {
              if (msg.stub_id === stubId) {
                return { ...msg, status: 'failed' as const, content: '✗ Exchange failed' };
              }
              return msg;
            });
            updated.set(key, updatedMessages);
          });
          return updated;
        });
      }, approachMs + 5000); // Add 5s buffer
      
      stub.timeout_handle = timeoutHandle;
      
      setEnRouteStubs(prev => {
        const updated = new Map(prev);
        updated.set(stubId, stub);
        return updated;
      });
    });
    
    // Handle proximity transmission start - replace stub with actual message
    const unsubProximity = SwarmEventBus.on('proximity_tx_start', (event) => {
      console.log('[LiveDiscussion] Proximity start:', event.from, '→', event.to);
      // Decrement pending deliveries count
      setPendingDeliveries(prev => Math.max(0, prev - 1));
      
      // Find and remove any matching stub
      const stubPattern = `stub-${event.from}-${event.to}-`;
      setEnRouteStubs(prev => {
        const updated = new Map(prev);
        updated.forEach((stub, id) => {
          if (id.startsWith(stubPattern)) {
            if (stub.timeout_handle) clearTimeout(stub.timeout_handle);
            if (stub.progress_handle) clearInterval(stub.progress_handle);
            updated.delete(id);
          }
        });
        return updated;
      });
      
      // Remove stub from messages and add real message
      setMessagesByConv(prev => {
        const updated = new Map(prev);
        updated.forEach((messages, key) => {
          const filteredMessages = messages.filter(msg => 
            !msg.stub_id || !msg.stub_id.startsWith(stubPattern)
          );
          updated.set(key, filteredMessages);
        });
        return updated;
      });
      
      const message: AgentChatter = {
        from_agent: event.from,
        to_agent: event.to,
        content: event.content || '',
        timestamp: event.realTimestamp,
        message_type: 'message',
        conversation_id: event.metadata?.conversationId,
        message_id: (event as { messageId?: string } as unknown as { messageId?: string }).messageId,
        status: 'transmitting' as const,
        tx_start_time: Date.now()
      };
      
      pendingMessagesRef.current.push(message);
      
      if (batchTimeoutRef.current) {
        clearTimeout(batchTimeoutRef.current);
      }
      
      batchTimeoutRef.current = setTimeout(() => {
        processPendingMessages();
      }, 50);
    });
    
    // Handle exchange end - finalize message with duration
    const unsubExchangeEnd = SwarmEventBus.on('exchange_end', (event) => {
      const txDuration = (event as { tx_duration?: number } as unknown as { tx_duration?: number }).tx_duration || 0;
      console.log('[LiveDiscussion] Exchange ended:', event.from, '→', event.to, 'duration:', txDuration);
      
      // Update message status to delivered. Some engines emit exchange_end
      // from the receiver side; match on pair regardless of direction.
      setMessagesByConv(prev => {
        const updated = new Map(prev);
        updated.forEach((messages, key) => {
          const updatedMessages = messages.map(msg => {
            const eventMsgId = (event as { messageId?: string } as unknown as { messageId?: string }).messageId;
            const idMatch = eventMsgId && msg.message_id && msg.message_id === eventMsgId;
            const isSameDirection = msg.from_agent === event.from && msg.to_agent === event.to;
            const isOppositeDirection = msg.from_agent === event.to && msg.to_agent === event.from;
            if ((isSameDirection || isOppositeDirection) && msg.status === 'transmitting') {
              return { ...msg, status: 'delivered' as const, tx_duration: txDuration };
            }
            if (idMatch && msg.status === 'transmitting') {
              return { ...msg, status: 'delivered' as const, tx_duration: txDuration };
            }
            return msg;
          });
          updated.set(key, updatedMessages);
        });
        return updated;
      });
    });
    
    // Handle message delivered - final confirmation
    const unsubDelivered = SwarmEventBus.on('message_delivered', (event) => {
      const txMs = (event as { txMs?: number } as unknown as { txMs?: number }).txMs || 0;
      const messageId = (event as { messageId?: string } as unknown as { messageId?: string }).messageId;
      console.log('[LiveDiscussion] Message delivered:', messageId, 'in', txMs, 'ms');
      
      // Ensure delivered state even if exchange_end raced ahead of insert
      setMessagesByConv(prev => {
        const updated = new Map(prev);
        let found = false;
        updated.forEach((messages, key) => {
          const newMessages = messages.map(msg => {
            if (messageId && msg.message_id === messageId) {
              found = true;
              return { ...msg, status: 'delivered' as const, tx_duration: txMs };
            }
            if (!messageId && msg.from_agent === event.from && msg.to_agent === event.to && msg.status === 'transmitting') {
              found = true;
              return { ...msg, status: 'delivered' as const, tx_duration: txMs };
            }
            return msg;
          });
          updated.set(key, newMessages);
        });
        
        // If not found, upsert a delivered message for visibility
        if (!found) {
          const convKey = `${[event.from, event.to].sort().join('|')}`;
          const existing = updated.get(convKey) || [];
          const fallback: AgentChatter = {
            from_agent: event.from,
            to_agent: event.to,
            content: (event as { content?: string } as unknown as { content?: string }).content || '',
            timestamp: (event as { realTimestamp?: string } as unknown as { realTimestamp?: string }).realTimestamp || new Date().toISOString(),
            message_type: 'message',
            message_id: messageId,
            status: 'delivered' as const,
            tx_duration: txMs
          };
          updated.set(convKey, [...existing, fallback].slice(-200));
        }
        return updated;
      });
    });
    
    return () => {
      if (batchTimeoutRef.current) {
        clearTimeout(batchTimeoutRef.current);
      }
      // Clean up all en route stubs using ref to avoid dependency churn
      enRouteStubsRef.current.forEach(stub => {
        if (stub.timeout_handle) clearTimeout(stub.timeout_handle);
        if (stub.progress_handle) clearInterval(stub.progress_handle);
      });
      unsubIntent();
      unsubChase();
      unsubProximity();
      unsubExchangeEnd();
      unsubDelivered();
    };
  }, [processPendingMessages]);

  // Mark current view as seen and dispatch focus events
  useEffect(() => {
    const currentViewKey = `${viewMode}:${viewMode === 'threads' ? selectedConversationKey : viewMode === 'agent-pov' ? selectedAgent : ''}`;
    setLastSeenTsByView(prev => {
      const updated = new Map(prev);
      updated.set(currentViewKey, Date.now());
      return updated;
    });
    
    // Clear unread counts for current view
    if (viewMode === 'threads' && selectedConversationKey) {
      setUnreadByConv(prev => {
        const updated = new Map(prev);
        updated.set(selectedConversationKey, 0);
        return updated;
      });
      
      // Dispatch focus event for thread pair
      const participants = getParticipantsFromKey(selectedConversationKey);
      if (participants.length === 2) {
        console.log('[LiveDiscussion] Focusing pair:', participants);
        window.dispatchEvent(new CustomEvent('swarm:focus-pair', {
          detail: { a: participants[0], b: participants[1] }
        }));
      } else if (participants.length === 1 && participants[0] !== 'all') {
        // Single participant (not broadcast)
        console.log('[LiveDiscussion] Focusing agent from thread:', participants[0]);
        window.dispatchEvent(new CustomEvent('swarm:focus-agent', {
          detail: { id: participants[0] }
        }));
      }
    } else if (viewMode === 'agent-pov' && selectedAgent) {
      setUnreadByAgent(prev => {
        const updated = new Map(prev);
        updated.set(selectedAgent, 0);
        return updated;
      });
      
      // Dispatch focus event for selected agent
      console.log('[LiveDiscussion] Focusing agent:', selectedAgent);
      window.dispatchEvent(new CustomEvent('swarm:focus-agent', {
        detail: { id: selectedAgent }
      }));
    }
  }, [viewMode, selectedConversationKey, selectedAgent]);
  
  // Listen for swarm visualization interactions via UIEventBus
  useEffect(() => {
    const unsub1 = UIEventBus.on('swarm:agent-clicked', ({ agentId }) => {
      console.log('[LiveDiscussion] Agent clicked in swarm:', agentId);
      setViewMode('agent-pov');
      setSelectedAgent(agentId);
    });
    const unsub2 = UIEventBus.on('swarm:thread-clicked', ({ a, b }) => {
      console.log('[LiveDiscussion] Thread clicked in swarm:', { a, b });
      const key = [a, b].sort().join('|');
      setViewMode('threads');
      setSelectedConversationKey(key);
    });
    return () => { unsub1(); unsub2(); };
  }, [processPendingMessages]);
  
  // Update composer target when view mode or selection changes
  useEffect(() => {
    if (viewMode === 'agent-pov' && selectedAgent) {
      setComposerTarget(selectedAgent);
    } else if (viewMode === 'threads' && selectedConversationKey) {
      // For threads, default to non-director participant if possible
      const participants = getParticipantsFromKey(selectedConversationKey);
      const nonDirector = participants.find(p => p !== 'director');
      setComposerTarget(nonDirector || participants[0] || 'all');
    } else if (viewMode === 'all') {
      setComposerTarget('all');
    }
  }, [viewMode, selectedAgent, selectedConversationKey]);

  // Get messages based on current view mode
  const currentMessages = useMemo(() => {
    if (viewMode === 'all') {
      // Show all messages chronologically
      const allMessages: AgentChatter[] = [];
      messagesByConv.forEach(messages => {
        allMessages.push(...messages);
      });
      return allMessages.sort((a, b) => {
        const timeA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
        const timeB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
        return timeA - timeB;
      });
    }
    
    if (viewMode === 'threads') {
      // Show messages for selected conversation
      if (!selectedConversationKey) return [];
      return messagesByConv.get(selectedConversationKey) || [];
    }
    
    if (viewMode === 'agent-pov') {
      // Show only messages where selected agent is sender or recipient
      if (!selectedAgent) return [];
      const agentMessages: AgentChatter[] = [];
      const agentConvs = conversationsByAgent.get(selectedAgent) || new Set();
      
      agentConvs.forEach(convKey => {
        const messages = messagesByConv.get(convKey) || [];
        messages.forEach(msg => {
          // Only include messages where the selected agent is involved
          if (msg.from_agent === selectedAgent || msg.to_agent === selectedAgent || msg.to_agent === 'all') {
            // Tag direction for POV
            const taggedMsg = { ...msg };
            taggedMsg.direction = msg.from_agent === selectedAgent ? 'out' : 'in';
            agentMessages.push(taggedMsg);
          }
        });
      });
      
      return agentMessages.sort((a, b) => {
        const timeA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
        const timeB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
        return timeA - timeB;
      });
    }
    
    return [];
  }, [viewMode, selectedConversationKey, selectedAgent, messagesByConv, conversationsByAgent]);

  // Group messages into bursts
  const messageBursts = useMemo(() => {
    if (currentMessages.length === 0) return [];
    
    const bursts: MessageBurst[] = [];
    let currentBurst: AgentChatter[] = [];
    let lastTimestamp: Date | null = null;
    
    for (const message of currentMessages) {
      const messageTime = message.timestamp ? new Date(message.timestamp) : new Date();
      
      if (lastTimestamp && messageTime.getTime() - lastTimestamp.getTime() > 250) {
        // Gap > 250ms, start new burst
        if (currentBurst.length > 0) {
          const participants = new Set<string>();
          let highestLevel: 'info' | 'warn' | 'error' = 'info';
          
          for (const msg of currentBurst) {
            participants.add(msg.from_agent);
            if (msg.to_agent) participants.add(msg.to_agent);
            
            if (msg.level === 'error') highestLevel = 'error';
            else if (msg.level === 'warn' && highestLevel !== 'error') highestLevel = 'warn';
          }
          
          const burstId = `burst-${currentBurst[0].timestamp}-${currentBurst.length}`;
          const unreadCount = viewedBurstIds.has(burstId) ? 0 : currentBurst.length;
          
          bursts.push({
            id: burstId,
            messages: currentBurst,
            participants,
            count: currentBurst.length,
            startTime: currentBurst[0].timestamp || '',
            endTime: currentBurst[currentBurst.length - 1].timestamp || '',
            highestLevel,
            unreadCount,
            hasBeenViewed: viewedBurstIds.has(burstId)
          });
        }
        currentBurst = [message];
      } else {
        currentBurst.push(message);
      }
      
      lastTimestamp = messageTime;
    }
    
    // Add final burst
    if (currentBurst.length > 0) {
      const participants = new Set<string>();
      let highestLevel: 'info' | 'warn' | 'error' = 'info';
      
      for (const msg of currentBurst) {
        participants.add(msg.from_agent);
        if (msg.to_agent) participants.add(msg.to_agent);
        
        if (msg.level === 'error') highestLevel = 'error';
        else if (msg.level === 'warn' && highestLevel !== 'error') highestLevel = 'warn';
      }
      
      const burstId = `burst-${currentBurst[0].timestamp}-${currentBurst.length}`;
      const unreadCount = viewedBurstIds.has(burstId) ? 0 : currentBurst.length;
      
      bursts.push({
        id: burstId,
        messages: currentBurst,
        participants,
        count: currentBurst.length,
        startTime: currentBurst[0].timestamp || '',
        endTime: currentBurst[currentBurst.length - 1].timestamp || '',
        highestLevel,
        unreadCount,
        hasBeenViewed: viewedBurstIds.has(burstId)
      });
    }
    
    return bursts.reverse(); // Newest first
  }, [currentMessages, viewedBurstIds]);

  // Filter bursts based on selected filter
  const filteredBursts = useMemo(() => {
    if (filter === 'all') return messageBursts;
    
    if (filter === 'errors') {
      return messageBursts.filter(burst => burst.highestLevel === 'error');
    }
    
    if (filter === 'mentions') {
      return messageBursts.filter(burst => 
        burst.messages.some(msg => 
          msg.content.includes('@') || 
          msg.content.toLowerCase().includes('director')
        )
      );
    }
    
    if (filter === 'replies') {
      return messageBursts.filter(burst => 
        burst.messages.some(msg => msg.reply_to)
      );
    }
    
    return messageBursts;
  }, [messageBursts, filter]);

  // Auto-scroll logic
  useEffect(() => {
    if (!scrollContainerRef.current || isLocked) return;
    
    const container = scrollContainerRef.current;
    const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 64;
    
    if (isNearBottom) {
      container.scrollTop = container.scrollHeight;
      setShowNewMessages(false);
    } else if (currentMessages.length > 0) {
      setShowNewMessages(true);
    }
  }, [currentMessages, isLocked]);

  // Handle scroll events
  const handleScroll = useCallback(() => {
    if (!scrollContainerRef.current) return;
    
    const container = scrollContainerRef.current;
    const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 64;
    
    if (isNearBottom) {
      setShowNewMessages(false);
    }
    
    lastScrollPositionRef.current = container.scrollTop;
  }, []);

  // Jump to latest messages
  const jumpToLatest = useCallback(() => {
    if (!scrollContainerRef.current) return;
    scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
    setShowNewMessages(false);
  }, []);

  // Toggle burst expansion and mark as viewed
  const toggleBurst = useCallback((index: number, burstId?: string) => {
    setExpandedBursts(prev => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
        // Mark burst as viewed when expanded
        if (burstId) {
          setViewedBurstIds(prevViewed => {
            const newViewed = new Set(prevViewed);
            newViewed.add(burstId);
            return newViewed;
          });
          setBurstUnreadCounts(prev => {
            const updated = new Map(prev);
            updated.set(burstId, 0);
            return updated;
          });
        }
      }
      return next;
    });
  }, []);

  // Format time helper
  const formatTime = (timestamp?: string) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', { 
      hour12: false, 
      hour: '2-digit', 
      minute: '2-digit', 
      second: '2-digit' 
    });
  };

  // Format time range
  const formatTimeRange = (start: string, end: string) => {
    const startTime = formatTime(start);
    const endTime = formatTime(end);
    if (startTime === endTime) return startTime;
    return `${startTime}–${endTime}`;
  };
  
  // Handle sending messages
  const handleSendMessage = useCallback(() => {
    const trimmedInput = composerInput.trim();
    if (!trimmedInput) return;
    
    console.log('[LiveDiscussion] Sending message:', {
      from: 'director',
      to: composerTarget,
      content: trimmedInput
    });
    
    // Handle broadcast
    if (composerTarget === 'all') {
      // Get all connected agents excluding director
      const connectedAgents = agents
        .filter(a => a.status === 'connected' && a.id !== 'director')
        .map(a => a.id);
      
      // Queue message to each agent
      connectedAgents.forEach(agentId => {
        SwarmRelay.queueCommunication({
          from: 'director',
          to: agentId,
          content: trimmedInput,
          type: 'chat',
          priority: 0.5
        });
      });
      
      console.log('[LiveDiscussion] Broadcast sent to', connectedAgents.length, 'agents');
    } else {
      // Direct message to single agent
      SwarmRelay.queueCommunication({
        from: 'director',
        to: composerTarget,
        content: trimmedInput,
        type: 'chat',
        priority: 0.5
      });
    }
    
    // Clear input and keep focus
    setComposerInput('');
    composerInputRef.current?.focus();
  }, [composerInput, composerTarget, agents]);
  
  // Handle Enter key in composer
  const handleComposerKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  }, [handleSendMessage]);
  
  // Get available target options based on view mode
  const targetOptions = useMemo(() => {
    const options: { value: string; label: string }[] = [];
    
    // Always include broadcast
    options.push({ value: 'all', label: 'Broadcast' });
    
    if (viewMode === 'threads' && selectedConversationKey) {
      // Add participants from the thread
      const participants = getParticipantsFromKey(selectedConversationKey);
      participants.forEach(p => {
        if (p !== 'all' && p !== 'director') {
          options.push({ value: p, label: p });
        }
      });
    } else if (viewMode === 'agent-pov' && selectedAgent) {
      // Add selected agent
      options.push({ value: selectedAgent, label: selectedAgent });
    } else {
      // Add all connected agents
      agents
        .filter(a => a.status === 'connected' && a.id !== 'director')
        .forEach(a => {
          options.push({ value: a.id, label: a.name || a.id });
        });
    }
    
    return options;
  }, [viewMode, selectedConversationKey, selectedAgent, agents]);
  
  // Get conversation info for display
  const getConversationInfos = useMemo((): ConversationInfo[] => {
    const infos: ConversationInfo[] = [];
    
    messagesByConv.forEach((messages, key) => {
      if (messages.length === 0) return;
      
      const participants = new Set<string>();
      let highestLevel: 'info' | 'warn' | 'error' = 'info';
      
      messages.forEach(msg => {
        participants.add(msg.from_agent);
        if (msg.to_agent) participants.add(msg.to_agent);
        
        if (msg.level === 'error') highestLevel = 'error';
        else if (msg.level === 'warn' && highestLevel !== 'error') highestLevel = 'warn';
      });
      
      infos.push({
        key,
        participants: Array.from(participants),
        lastMessage: messages[messages.length - 1],
        unreadCount: unreadByConv.get(key) || 0,
        messageCount: messages.length,
        highestLevel
      });
    });
    
    // Sort by last message time
    return infos.sort((a, b) => {
      const timeA = a.lastMessage?.timestamp ? new Date(a.lastMessage.timestamp).getTime() : 0;
      const timeB = b.lastMessage?.timestamp ? new Date(b.lastMessage.timestamp).getTime() : 0;
      return timeB - timeA;
    });
  }, [messagesByConv, unreadByConv]);
  
  // Get agent list for POV
  const agentList = useMemo(() => {
    const agents = new Map<string, { lastActivity: number; unread: number }>();
    
    conversationsByAgent.forEach((convs, agent) => {
      let lastActivity = 0;
      convs.forEach(convKey => {
        const messages = messagesByConv.get(convKey) || [];
        if (messages.length > 0) {
          const lastMsg = messages[messages.length - 1];
          const msgTime = lastMsg.timestamp ? new Date(lastMsg.timestamp).getTime() : 0;
          lastActivity = Math.max(lastActivity, msgTime);
        }
      });
      
      agents.set(agent, {
        lastActivity,
        unread: unreadByAgent.get(agent) || 0
      });
    });
    
    // Sort by last activity
    return Array.from(agents.entries()).sort((a, b) => b[1].lastActivity - a[1].lastActivity);
  }, [conversationsByAgent, messagesByConv, unreadByAgent]);
  
  // Render burst messages (extracted for reuse)
  const renderBursts = () => (
    <>
      {filteredBursts.map((burst, burstIndex) => {
        const isExpanded = expandedBursts.has(burstIndex);
        
        return (
          <div
            key={burstIndex}
            className="bg-bg-secondary/30 border border-border-subtle rounded overflow-hidden"
          >
            {/* Burst summary */}
            <button
              onClick={() => toggleBurst(burstIndex, burst.id)}
              className="w-full px-2 py-1.5 flex items-center gap-2 hover:bg-bg-secondary/50 text-left"
              aria-expanded={isExpanded}
              aria-label={`Agent discussion burst with ${burst.count} messages`}
            >
              <span className="text-text-muted">
                {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
              </span>
              <span className="flex-1 text-xs text-text-primary">
                {burst.participants.size} agent{burst.participants.size !== 1 ? 's' : ''} • {burst.count} msg{burst.count !== 1 ? 's' : ''} • {formatTimeRange(burst.startTime, burst.endTime)}
              </span>
              {burst.unreadCount > 0 && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-accent/20 text-accent font-medium">
                  {burst.unreadCount}
                </span>
              )}
              {burst.highestLevel === 'error' && (
                <span className="text-xs px-1 py-0.5 rounded bg-red-500/20 text-red-500 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" />
                </span>
              )}
              {burst.highestLevel === 'warn' && (
                <span className="text-xs px-1 py-0.5 rounded bg-yellow-500/20 text-yellow-500 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                </span>
              )}
            </button>
            
            {/* Expanded burst content */}
            {isExpanded && (
              <div className="px-2 py-1 border-t border-border-subtle space-y-1">
                {burst.messages.map((message, msgIndex) => (
                  <div
                    key={msgIndex}
                    className={`text-xs p-1.5 rounded relative ${
                      message.is_stub
                        ? 'bg-bg-secondary/30 border border-border-subtle/50 opacity-70'
                        : message.level === 'error' 
                        ? 'bg-red-500/10 border border-red-500/20' 
                        : message.level === 'warn'
                        ? 'bg-yellow-500/10 border border-yellow-500/20'
                        : 'bg-bg-primary/50 border border-border-subtle'
                    }`}
                  >
                    {/* Progress bar for en route stubs */}
                    {message.is_stub && message.stub_id && stubProgress.has(message.stub_id) && (
                      <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-bg-secondary/50 rounded-b overflow-hidden">
                        <div 
                          className="h-full bg-accent/50 transition-all duration-100"
                          style={{ width: `${stubProgress.get(message.stub_id)}%` }}
                        />
                      </div>
                    )}
                    
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="font-medium text-accent">{message.from_agent}</span>
                      <span className="text-text-muted">→</span>
                      <span className="text-text-secondary">{message.to_agent || 'All'}</span>
                      
                      {/* Reply indicator */}
                      {message.reply_to && (
                        <span className="text-[10px] px-1 py-0.5 rounded bg-purple-500/20 border border-purple-500/30 text-purple-500 flex items-center gap-0.5">
                          ↩︎ reply
                        </span>
                      )}
                      
                      {/* Status indicator */}
                      {message.status && (
                        <span className={`text-[10px] px-1 py-0.5 rounded border ${
                          message.status === 'en_route' ? 'bg-blue-500/10 border-blue-500/20 text-blue-500' :
                          message.status === 'approaching' ? 'bg-yellow-500/10 border-yellow-500/20 text-yellow-500' :
                          message.status === 'transmitting' ? 'bg-green-500/10 border-green-500/20 text-green-500' :
                          message.status === 'delivered' ? 'bg-bg-secondary/70 border-border-subtle text-text-muted' :
                          message.status === 'failed' ? 'bg-red-500/10 border-red-500/20 text-red-500' :
                          'bg-bg-secondary/70 border-border-subtle'
                        }`}>
                          {message.status === 'en_route' ? '⟳ en route' :
                           message.status === 'approaching' ? '→ approaching' :
                           message.status === 'transmitting' ? '⚡ transmitting' :
                           message.status === 'delivered' ? `✓ ${message.tx_duration ? `${message.tx_duration}ms` : 'delivered'}` :
                           message.status === 'failed' ? '✗ failed' :
                           message.message_type}
                        </span>
                      )}
                      
                      {!message.status && message.message_type && (
                        <span className="text-[10px] px-1 py-0.5 rounded bg-bg-secondary/70 border border-border-subtle">
                          {message.message_type}
                        </span>
                      )}
                      
                      <span className="ml-auto text-[10px] text-text-muted">
                        {formatTime(message.timestamp)}
                      </span>
                    </div>
                    <div className="text-text-secondary whitespace-pre-wrap break-words">
                      {message.content}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </>
  );

  return (
    <div className="h-full flex flex-col">
      {/* View Mode Tabs */}
      <div className="flex items-center gap-1 px-2 py-1 border-b border-border-subtle bg-bg-secondary/40">
        <button
          onClick={() => setViewMode('all')}
          className={`text-xs px-3 py-1 rounded-t flex items-center gap-1 ${
            viewMode === 'all' 
              ? 'bg-bg-primary border-t border-l border-r border-border-subtle text-text-primary' 
              : 'bg-bg-secondary/50 text-text-muted hover:text-text-secondary'
          }`}
          aria-label="All activity view"
        >
          <MessageSquare className="w-3 h-3" />
          All Activity
        </button>
        <button
          onClick={() => setViewMode('threads')}
          className={`text-xs px-3 py-1 rounded-t flex items-center gap-1 ${
            viewMode === 'threads' 
              ? 'bg-bg-primary border-t border-l border-r border-border-subtle text-text-primary' 
              : 'bg-bg-secondary/50 text-text-muted hover:text-text-secondary'
          }`}
          aria-label="Threads view"
        >
          <Users className="w-3 h-3" />
          Threads
          {unreadByConv.size > 0 && (
            <span className="ml-1 px-1 py-0.5 text-[10px] bg-accent/20 text-accent rounded-full">
              {Array.from(unreadByConv.values()).reduce((a, b) => a + b, 0)}
            </span>
          )}
        </button>
        <button
          onClick={() => setViewMode('agent-pov')}
          className={`text-xs px-3 py-1 rounded-t flex items-center gap-1 ${
            viewMode === 'agent-pov' 
              ? 'bg-bg-primary border-t border-l border-r border-border-subtle text-text-primary' 
              : 'bg-bg-secondary/50 text-text-muted hover:text-text-secondary'
          }`}
          aria-label="Agent POV view"
        >
          <User className="w-3 h-3" />
          Agent POV
          {unreadByAgent.size > 0 && (
            <span className="ml-1 px-1 py-0.5 text-[10px] bg-accent/20 text-accent rounded-full">
              {Array.from(unreadByAgent.values()).reduce((a, b) => a + b, 0)}
            </span>
          )}
        </button>
        <button
          onClick={() => setViewMode('matrix')}
          className={`text-xs px-3 py-1 rounded-t flex items-center gap-1 ${
            viewMode === 'matrix' 
              ? 'bg-bg-primary border-t border-l border-r border-border-subtle text-text-primary' 
              : 'bg-bg-secondary/50 text-text-muted hover:text-text-secondary'
          }`}
          aria-label="Matrix view"
        >
          <Grid3x3 className="w-3 h-3" />
          Matrix
        </button>
        <div className="flex-1" />
        <button
          onClick={() => setIsLocked(!isLocked)}
          className="w-6 h-6 flex items-center justify-center rounded bg-bg-primary/80 border border-border-subtle text-text-muted hover:text-text-primary hover:bg-bg-secondary/80"
          title={isLocked ? 'Unlock auto-scroll' : 'Lock auto-scroll'}
          aria-label={isLocked ? 'Unlock auto-scroll' : 'Lock auto-scroll'}
        >
          {isLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
        </button>
      </div>
      
      {/* Controls */}
      <div className="px-2 py-1.5 border-b border-border-subtle bg-bg-secondary/30 space-y-1">
        <div className="flex items-center justify-between">
          <span className="text-xs text-text-muted">
            {isProcessing && (
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-accent animate-pulse mr-2" />
            )}
            {viewMode === 'all' && 'All Activity'}
            {viewMode === 'threads' && (selectedConversationKey ? `Thread: ${getParticipantsFromKey(selectedConversationKey).join(' ↔ ')}` : 'Select a thread')}
            {viewMode === 'agent-pov' && (selectedAgent ? `Agent: ${selectedAgent}` : 'Select an agent')}
            {viewMode === 'matrix' && 'Communication Performance Matrix'}
          </span>
          {pendingDeliveries > 0 && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/20 border border-blue-500/30 text-blue-500 animate-pulse">
              En route: {pendingDeliveries}
            </span>
          )}
        </div>
        
        
        {/* Filter chips - hide for matrix view */}
        {viewMode !== 'matrix' && (
        <div className="flex gap-1">
          <button
            onClick={() => setFilter('all')}
            className={`text-xs px-2 py-0.5 rounded border ${
              filter === 'all' 
                ? 'bg-accent/20 border-accent text-accent' 
                : 'bg-bg-primary border-border-subtle text-text-muted hover:text-text-primary'
            }`}
            aria-label="Show all messages"
          >
            All
          </button>
          <button
            onClick={() => setFilter('errors')}
            className={`text-xs px-2 py-0.5 rounded border ${
              filter === 'errors' 
                ? 'bg-red-500/20 border-red-500 text-red-500' 
                : 'bg-bg-primary border-border-subtle text-text-muted hover:text-text-primary'
            }`}
            aria-label="Show only error messages"
          >
            Errors
          </button>
          <button
            onClick={() => setFilter('mentions')}
            className={`text-xs px-2 py-0.5 rounded border ${
              filter === 'mentions' 
                ? 'bg-blue-500/20 border-blue-500 text-blue-500' 
                : 'bg-bg-primary border-border-subtle text-text-muted hover:text-text-primary'
            }`}
            aria-label="Show messages with mentions"
          >
            Mentions
          </button>
          <button
            onClick={() => setFilter('replies')}
            className={`text-xs px-2 py-0.5 rounded border ${
              filter === 'replies' 
                ? 'bg-purple-500/20 border-purple-500 text-purple-500' 
                : 'bg-bg-primary border-border-subtle text-text-muted hover:text-text-primary'
            }`}
            aria-label="Show only reply messages"
          >
            Replies
          </button>
        </div>
        )}
      </div>
      
      {/* Main content area - conditional based on view mode */}
      {viewMode === 'threads' ? (
        // Threads View - Two panel layout
        <div className="flex-1 flex overflow-hidden">
          {/* Conversation List */}
          <div className="w-48 border-r border-border-subtle overflow-y-auto">
            {getConversationInfos.map(conv => (
              <button
                key={conv.key}
                onClick={() => {
                  setSelectedConversationKey(conv.key);
                  // Immediately dispatch focus event
                  const participants = conv.participants.filter(p => p !== 'all');
                  if (participants.length === 2) {
                    window.dispatchEvent(new CustomEvent('swarm:focus-pair', {
                      detail: { a: participants[0], b: participants[1] }
                    }));
                  } else if (participants.length === 1) {
                    window.dispatchEvent(new CustomEvent('swarm:focus-agent', {
                      detail: { id: participants[0] }
                    }));
                  }
                }}
                className={`w-full px-2 py-2 text-left hover:bg-bg-secondary/50 border-b border-border-subtle ${
                  selectedConversationKey === conv.key ? 'bg-bg-secondary/70' : ''
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium text-text-primary truncate">
                    {conv.participants.slice(0, 2).join(' ↔ ')}
                  </span>
                  {conv.unreadCount > 0 && (
                    <span className="text-[10px] px-1 py-0.5 bg-accent/20 text-accent rounded-full">
                      {conv.unreadCount}
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-text-muted truncate flex items-center gap-1">
                  {conv.lastMessage?.reply_to && (
                    <span className="text-purple-500" title="Has replies">↩︎</span>
                  )}
                  {conv.lastMessage?.content.slice(0, 30)}...
                </div>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-[10px] text-text-muted">
                    {conv.messageCount} msgs
                  </span>
                  {conv.highestLevel !== 'info' && (
                    <span className={`w-2 h-2 rounded-full ${
                      conv.highestLevel === 'error' ? 'bg-red-500' : 'bg-yellow-500'
                    }`} />
                  )}
                </div>
              </button>
            ))}
          </div>
          
          {/* Thread Messages */}
          <div 
            ref={scrollContainerRef}
            onScroll={handleScroll}
            className="flex-1 overflow-y-auto p-2 space-y-2 relative"
            style={{
              scrollBehavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
            }}
          >
            {selectedConversationKey ? (
              filteredBursts.length === 0 ? (
                <div className="text-xs text-text-muted text-center py-4">
                  {currentMessages.length === 0 
                    ? 'No messages in this thread' 
                    : 'No messages match the selected filter'}
                </div>
              ) : (
                renderBursts()
              )
            ) : (
              <div className="text-xs text-text-muted text-center py-4">
                Select a conversation to view messages
              </div>
            )}
          </div>
        </div>
      ) : viewMode === 'agent-pov' ? (
        // Agent POV View - Two panel layout
        <div className="flex-1 flex overflow-hidden">
          {/* Agent List */}
          <div className="w-40 border-r border-border-subtle overflow-y-auto">
            {agentList.map(([agent, info]) => (
              <button
                key={agent}
                onClick={() => {
                  setSelectedAgent(agent);
                  // Immediately dispatch focus event
                  window.dispatchEvent(new CustomEvent('swarm:focus-agent', {
                    detail: { id: agent }
                  }));
                }}
                className={`w-full px-2 py-2 text-left hover:bg-bg-secondary/50 border-b border-border-subtle ${
                  selectedAgent === agent ? 'bg-bg-secondary/70' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-text-primary">
                    {agent}
                  </span>
                  {info.unread > 0 && (
                    <span className="text-[10px] px-1 py-0.5 bg-accent/20 text-accent rounded-full">
                      {info.unread}
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-text-muted">
                  Last: {formatTime(new Date(info.lastActivity).toISOString())}
                </div>
              </button>
            ))}
          </div>
          
          {/* Agent Messages */}
          <div 
            ref={scrollContainerRef}
            onScroll={handleScroll}
            className="flex-1 overflow-y-auto p-2 space-y-2 relative"
            style={{
              scrollBehavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
            }}
          >
            {selectedAgent ? (
              currentMessages.length === 0 ? (
                <div className="text-xs text-text-muted text-center py-4">
                  No messages involving {selectedAgent}
                </div>
              ) : (
                currentMessages.map((message, idx) => (
                  <div
                    key={idx}
                    className={`text-xs p-1.5 rounded relative ${
                      message.is_stub
                        ? 'bg-bg-secondary/30 border border-border-subtle/50 opacity-70'
                        : message.direction === 'out' 
                        ? 'ml-8 bg-accent/10 border border-accent/20' 
                        : 'mr-8 bg-bg-secondary/50 border border-border-subtle'
                    }`}
                  >
                    {/* Progress bar for en route stubs */}
                    {message.is_stub && message.stub_id && stubProgress.has(message.stub_id) && (
                      <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-bg-secondary/50 rounded-b overflow-hidden">
                        <div 
                          className="h-full bg-accent/50 transition-all duration-100"
                          style={{ width: `${stubProgress.get(message.stub_id)}%` }}
                        />
                      </div>
                    )}
                    
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="font-medium text-accent">{message.from_agent}</span>
                      <span className="text-text-muted">→</span>
                      <span className="text-text-secondary">{message.to_agent || 'All'}</span>
                      
                      {/* Reply indicator */}
                      {message.reply_to && (
                        <span className="text-[10px] px-1 py-0.5 rounded bg-purple-500/20 border border-purple-500/30 text-purple-500 flex items-center gap-0.5">
                          ↩︎ reply
                        </span>
                      )}
                      
                      {/* Status indicator */}
                      {message.status && (
                        <span className={`text-[10px] px-1 py-0.5 rounded border ${
                          message.status === 'en_route' ? 'bg-blue-500/10 border-blue-500/20 text-blue-500' :
                          message.status === 'approaching' ? 'bg-yellow-500/10 border-yellow-500/20 text-yellow-500' :
                          message.status === 'transmitting' ? 'bg-green-500/10 border-green-500/20 text-green-500' :
                          message.status === 'delivered' ? 'bg-bg-secondary/70 border-border-subtle text-text-muted' :
                          message.status === 'failed' ? 'bg-red-500/10 border-red-500/20 text-red-500' :
                          'bg-bg-secondary/70 border-border-subtle'
                        }`}>
                          {message.status === 'en_route' ? '⟳ en route' :
                           message.status === 'approaching' ? '→ approaching' :
                           message.status === 'transmitting' ? '⚡ transmitting' :
                           message.status === 'delivered' ? `✓ ${message.tx_duration ? `${message.tx_duration}ms` : 'delivered'}` :
                           message.status === 'failed' ? '✗ failed' :
                           message.message_type}
                        </span>
                      )}
                      
                      {!message.status && message.message_type && (
                        <span className="text-[10px] px-1 py-0.5 rounded bg-bg-secondary/70 border border-border-subtle">
                          {message.message_type}
                        </span>
                      )}
                      
                      <span className="ml-auto text-[10px] text-text-muted">
                        {formatTime(message.timestamp)}
                      </span>
                    </div>
                    <div className="text-text-secondary whitespace-pre-wrap break-words">
                      {message.content}
                    </div>
                  </div>
                ))
              )
            ) : (
              <div className="text-xs text-text-muted text-center py-4">
                Select an agent to view their messages
              </div>
            )}
          </div>
        </div>
      ) : viewMode === 'matrix' ? (
        // Matrix View - Communication performance matrix
        <MatrixView 
          onCellClick={(from, to) => {
            // Switch to threads view and select the conversation
            const key = [from, to].sort().join('|')
            setViewMode('threads')
            setSelectedConversationKey(key)
            // Dispatch focus event for the pair
            window.dispatchEvent(new CustomEvent('swarm:focus-pair', {
              detail: { a: from, b: to }
            }))
          }}
        />
      ) : (
        // All Activity View - Use virtualized list for better performance
        <div className="flex-1 relative">
          {filteredBursts.length === 0 ? (
            <div className="text-xs text-text-muted text-center py-4">
              {currentMessages.length === 0 
                ? 'No active discussion' 
                : 'No messages match the selected filter'}
            </div>
          ) : filteredBursts.length > 20 ? (
            // Use virtualized list for many bursts
            <VirtualizedBurstList
              bursts={filteredBursts}
              expandedBursts={expandedBursts}
              stubProgress={stubProgress}
              toggleBurst={toggleBurst}
              formatTime={formatTime}
              formatTimeRange={formatTimeRange}
              height={window.innerHeight - 200} // Adjust based on header/footer heights
              width={window.innerWidth}
            />
          ) : (
            // Use regular rendering for fewer bursts
            <div 
              ref={scrollContainerRef}
              onScroll={handleScroll}
              className="h-full overflow-y-auto p-2 space-y-2"
              style={{
                scrollBehavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
              }}
            >
              {renderBursts()}
            </div>
          )}
        </div>
      )}
      
      {/* New messages floating button */}
      {showNewMessages && !isLocked && (
        <button
          onClick={jumpToLatest}
          className="absolute bottom-16 right-4 px-3 py-1 text-xs bg-accent text-white rounded-full shadow-lg hover:bg-accent/90"
          aria-label="Jump to latest messages"
        >
          New messages ↓
        </button>
      )}
      
      {/* Composer - hide for matrix view */}
      {viewMode !== 'matrix' && (
      <div className="border-t border-border-subtle bg-bg-secondary/40 p-2">
        <div className="flex items-start gap-2">
          {/* Target selector */}
          <div className="flex items-center gap-1">
            <span className="text-xs text-text-muted">To:</span>
            <select
              value={composerTarget}
              onChange={(e) => setComposerTarget(e.target.value)}
              className="text-xs px-2 py-1 rounded bg-bg-primary border border-border-subtle text-text-primary min-w-[100px]"
              aria-label="Select message target"
            >
              {targetOptions.map(option => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          
          {/* Message input */}
          <textarea
            ref={composerInputRef}
            value={composerInput}
            onChange={(e) => setComposerInput(e.target.value)}
            onKeyDown={handleComposerKeyDown}
            placeholder="Type a message... (Enter to send, Shift+Enter for newline)"
            className="flex-1 text-xs px-2 py-1 rounded bg-bg-primary border border-border-subtle text-text-primary resize-none min-h-[32px] max-h-[80px]"
            rows={1}
            aria-label="Message input"
          />
          
          {/* Send button */}
          <button
            onClick={handleSendMessage}
            disabled={!composerInput.trim()}
            className={`p-1.5 rounded ${
              composerInput.trim() 
                ? 'bg-accent text-white hover:bg-accent/90' 
                : 'bg-bg-secondary text-text-muted cursor-not-allowed'
            }`}
            aria-label="Send message"
          >
            <Send className="w-3 h-3" />
          </button>
        </div>
      </div>
      )}
    </div>
  );
}