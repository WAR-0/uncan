import { useState, useRef, useEffect, useCallback } from 'react';
import { UIEventBus } from '../../lib/UIEventBus';
import { motion } from 'framer-motion';
import { listen, invoke } from '@/utils/tauriApi';
import { logInfo, logError, logDebug } from '@/utils/activityLogger';
import { useAgents, useAgentStore, DirectorTask } from '@/store/agents';
import { ThreadView } from '../ThreadView';
import { useLayout } from '@/store/layout';
import { useAgentCommunication } from '@/hooks/useAgentCommunication';
import { SwarmRelay } from '@/lib/swarmRelay';
import '../../styles/thread-view.css';

interface DirectorMessage {
  id: string;
  type: 'user' | 'director' | 'delegation' | 'status' | 'system' | 'tasks' | 'agent-chatter' | 'director-routing';
  content: string;
  timestamp: Date;
  metadata?: {
    priority?: 'high' | 'medium' | 'low';
    agents?: string[];
    turn?: number;
    streaming?: boolean;
    conversationId?: string;
    status?: string;
    routed_to?: string;
    agentResponses?: number;
    role?: string;
    messageId?: string;
    fromAgent?: string;
    toAgent?: string;
    messageType?: string;
    commandType?: string;
    agentCount?: number;
    tasks?: Array<{
      task_id: string;
      description: string;
      assigned_to: string | null;
      status: string;
      dependencies: string[];
    }>;
  };
}

interface DirectorChatProps {
  className?: string;
}

export function DirectorChat({ className = '' }: DirectorChatProps) {
  
  const [messages, setMessages] = useState<DirectorMessage[]>(() => {
    console.log('🎯 [DirectorChat] Initializing messages state');
    return [];
  });
  const [inputValue, setInputValue] = useState('');
  const [isConnected, setIsConnected] = useState(false);
  const [currentTurn, setCurrentTurn] = useState(1);
  const [projectContext, setProjectContext] = useState<any>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [isDirectorTyping, setIsDirectorTyping] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [isMessagingReady, setIsMessagingReady] = useState(false);
  const [messagingError, setMessagingError] = useState<string | null>(null);
  const [initializationStatus, setInitializationStatus] = useState('Initializing messaging service...');
  const [selectedProvider, setSelectedProvider] = useState<'openai' | 'anthropic'>(() => {
    const saved = localStorage.getItem('selectedAIProvider');
    return (saved === 'anthropic' || saved === 'openai') ? saved : 'openai';
  });
  const [isProviderDropdownOpen, setIsProviderDropdownOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editingTaskDescription, setEditingTaskDescription] = useState('');
  const [hasInitializedSession, setHasInitializedSession] = useState(false);
  const [showAgentCommunication, setShowAgentCommunication] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const { agents, deleteTask, editTask, completeTask } = useAgents();
  const [showAgentCapabilities, setShowAgentCapabilities] = useState(false);
  const [agentsProcessingCount, setAgentsProcessingCount] = useState(0);
  const [activeAgentMessages, setActiveAgentMessages] = useState<DirectorMessage[]>([]);
  const [routeViaSwarm, setRouteViaSwarm] = useState(true);
  const [targetAgent, setTargetAgent] = useState<string>('broadcast');
  const [isAgentSelectorOpen, setIsAgentSelectorOpen] = useState(false);
  // Discussion rail is managed globally via Layout
  const [currentBurstStatusId, setCurrentBurstStatusId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const providerDropdownRef = useRef<HTMLDivElement>(null);
  const agentSelectorRef = useRef<HTMLDivElement>(null);
  const messageIdCounterRef = useRef<number>(0);
  const railAutoCloseRef = useRef<number | null>(null);
  const layout = useLayout();

  const openDiscussionRail = useCallback(() => {
    layout.openPanel('live-discussion');
    if (railAutoCloseRef.current) window.clearTimeout(railAutoCloseRef.current);
    railAutoCloseRef.current = window.setTimeout(() => layout.closePanel('live-discussion'), 10000);
    // Also inform other components via UIEventBus
    UIEventBus.emit('layout:right-panel:open', { tabId: 'live-discussion' });
  }, [layout]);

  useEffect(() => {
    return () => {
      if (railAutoCloseRef.current) window.clearTimeout(railAutoCloseRef.current);
    };
  }, []);

  // Memoize error handler to prevent unnecessary re-renders
  const handleAgentCommunicationError = useCallback((error: Error) => {
    logError('DirectorChat', 'Agent communication error', error);
  }, []);

  // Agent communication hook for ThreadView
  const { threads, trackUserQuery } = useAgentCommunication({
    maxThreads: 50,
    maxMessagesPerThread: 1000,
    onError: handleAgentCommunicationError
  });

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Task action handlers
  const handleEditTask = (taskId: string, currentDescription: string) => {
    setEditingTaskId(taskId);
    setEditingTaskDescription(currentDescription);
  };

  const handleSaveTaskEdit = (taskId: string) => {
    editTask(taskId, { description: editingTaskDescription });
    setEditingTaskId(null);
    setEditingTaskDescription('');
    
    // Log the edit action
    logInfo('DirectorChat', `Task ${taskId} edited`);
  };

  const handleDeleteTask = (taskId: string) => {
    if (confirm('Are you sure you want to delete this task?')) {
      deleteTask(taskId);
      logInfo('DirectorChat', `Task ${taskId} deleted`);
    }
  };

  const handleCompleteTask = (taskId: string) => {
    completeTask(taskId);
    logInfo('DirectorChat', `Task ${taskId} marked as complete`);
  };

  // Handle provider change
  const handleProviderChange = (provider: 'openai' | 'anthropic') => {
    setSelectedProvider(provider);
    localStorage.setItem('selectedAIProvider', provider);
    setIsProviderDropdownOpen(false);
    logInfo('DirectorChat', `AI provider changed to ${provider}`);
  };

  // Retry messaging initialization
  const retryMessagingInitialization = () => {
    setMessagingError(null);
    setIsMessagingReady(false);
    setInitializationStatus('Retrying messaging service...');
    logInfo('DirectorChat', 'Retrying messaging service initialization');
    
    // Force a page reload as the simplest retry mechanism
    setTimeout(() => {
      window.location.reload();
    }, 1000);
  };

  // Auto-scroll on new messages and typing indicator
  useEffect(() => {
    scrollToBottom();
  }, [messages, isDirectorTyping]);

  // Handle clicking outside dropdowns
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (providerDropdownRef.current && !providerDropdownRef.current.contains(event.target as Node)) {
        setIsProviderDropdownOpen(false);
      }
      if (agentSelectorRef.current && !agentSelectorRef.current.contains(event.target as Node)) {
        setIsAgentSelectorOpen(false);
      }
    };

    if (isProviderDropdownOpen || isAgentSelectorOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isProviderDropdownOpen, isAgentSelectorOpen]);
  
  // Listen for agent updates from admin panel via UIEventBus
  useEffect(() => {
    const unsubscribe = UIEventBus.on('agents:updated', () => {
      const selectedExists = agents.some(a => a.id === targetAgent);
      if (!selectedExists && targetAgent !== 'broadcast') {
        setTargetAgent('broadcast');
      }
    });
    return () => unsubscribe();
  }, [agents, targetAgent]);

  // Initialize session with task context
  const initializeSession = async () => {
    // Prevent duplicate initialization
    if (hasInitializedSession) {
      return;
    }
    setHasInitializedSession(true);
    
    // Get current tasks from store
    const currentTasks = useAgentStore.getState().getAllTasks();
    
    if (currentTasks.length > 0) {
      // Create a session context message
      const sessionMessage: DirectorMessage = {
        id: `session-${Date.now()}`,
        type: 'director',
        content: `Welcome Commander. I have loaded your task context with ${currentTasks.length} active tasks:\n${
          currentTasks.map(t => `- [${t.task_id}] ${t.description} - Status: ${t.status}`).join('\n')
        }\n\nHow can I help you manage these tasks today?`,
        timestamp: new Date(),
        metadata: {
          tasks: currentTasks.map(t => ({
            task_id: t.task_id,
            description: t.description,
            assigned_to: t.assigned_to,
            status: t.status,
            dependencies: t.dependencies
          }))
        }
      };
      
      setMessages(prev => [...prev, sessionMessage]);
    } else {
      // Welcome message for new session
      const welcomeMessage: DirectorMessage = {
        id: `welcome-${Date.now()}`,
        type: 'director',
        content: 'Welcome Commander. Ready to help you manage your development tasks. What would you like to work on today?',
        timestamp: new Date()
      };
      
      setMessages(prev => [...prev, welcomeMessage]);
    }
  };

  // Listen for messaging service initialization events
  useEffect(() => {
    // Initialize messaging listeners
    const setupMessagingListeners = async () => {
      try {
        // Setting up messaging service listeners
        logInfo('DirectorChat', 'Setting up messaging service listeners...');
        
        // Listen for messaging ready event
        const unlistenMessagingReady = await listen('messaging_service_ready', (event: any) => {
          // Only process if not already ready
          setIsMessagingReady(prev => {
            if (!prev) {
              // Messaging ready event received
              logInfo('DirectorChat', 'Messaging service is ready', event.payload);
              setMessagingError(null);
              setInitializationStatus('Messaging service ready');
              
              // Initialize session with task context
              setTimeout(() => initializeSession(), 500);
              return true;
            }
            return prev;
          });
        });

        // Listen for messaging error event
        const unlistenMessagingError = await listen('messaging_error', (event: any) => {
          logError('DirectorChat', 'Messaging service error', event.payload);
          setIsMessagingReady(false);
          setMessagingError(event.payload?.error || 'Messaging service failed to initialize');
          setInitializationStatus('Messaging service failed');
        });

        // Also listen for backend_ready to test if any Tauri events work
        const unlistenBackendReady = await listen('backend_ready', () => {
          // Backend ready event received
        });

        return () => {
          unlistenMessagingReady();
          unlistenMessagingError();
          unlistenBackendReady();
        };
      } catch (error) {
        logError('DirectorChat', 'Failed to setup messaging listeners', error);
        setMessagingError('Failed to connect to messaging service');
        setInitializationStatus('Connection failed');
      }
    };

    setupMessagingListeners().then(() => {
      // Messaging listeners setup complete
      
      // Check if messaging is already ready by requesting status
      invoke('get_messaging_status').then((status: any) => {
        // Check current messaging status
        if (status && status.ready && !isMessagingReady) {
          // Messaging already ready
          setIsMessagingReady(true);
          setMessagingError(null);
          setInitializationStatus('Messaging service ready');
          
          // Initialize session with task context
          setTimeout(() => initializeSession(), 500);
        }
      }).catch(() => {
        // Could not get messaging status
      });
    }).catch((error) => {
      console.error('[DirectorChat] Messaging listeners setup failed:', error);
    });
  }, []);

  // Retry function
  const retryWithBackoff = async (fn: () => Promise<void>, maxRetries = 3) => {
    for (let i = 0; i <= maxRetries; i++) {
      try {
        await fn();
        setConnectionError(null);
        return;
      } catch (error) {
        const isLastAttempt = i === maxRetries;
        if (isLastAttempt) {
          setConnectionError(error instanceof Error ? error.message : 'Connection failed');
          throw error;
        }
        // Exponential backoff: 1s, 2s, 4s
        const delay = Math.pow(2, i) * 1000;
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  };

  // Fetch project context and conversation history when messaging is ready
  useEffect(() => {
    // Initialize chat when messaging is ready
    if (!isMessagingReady) return;

    const initializeChat = async () => {
      // Starting chat initialization
      try {
        setInitializationStatus('Loading project context...');
        await retryWithBackoff(async () => {
          // Fetch project context with current working directory
          // Fetching project context
          logInfo('DirectorChat', 'Fetching project context...');
          
          // Get current working directory for projectRoot parameter
          // Getting current directory
          const currentDir = await invoke('get_current_dir');
          // Current directory obtained
          
          // Getting project info
          const projectInfo = await invoke('get_project_info');
          // Project info received
          logDebug('DirectorChat', 'Project info received', projectInfo);
          
          // Convert project info to context format expected by DirectorChat
          const context = {
            project_name: projectInfo.name || 'uncan-ai',
            project_path: projectInfo.path || currentDir,
            description: projectInfo.description || 'AI-powered terminal',
            has_config: projectInfo.has_uncan_config || false
          };
          setProjectContext(context);

          setInitializationStatus('Loading conversation history...');
          // Load conversation history only if we have an active conversation
          if (conversationId) {
            logInfo('DirectorChat', 'Loading conversation history for:', conversationId);
            const history = await invoke('get_conversation_history', { 
              conversationId: conversationId 
            });
            logDebug('DirectorChat', 'Conversation history loaded', history);
            
            if (history && Array.isArray(history)) {
            const historicalMessages: DirectorMessage[] = history.map((msg: any) => ({
              id: msg.id || `msg-${Date.now()}-${Math.random()}`,
              type: msg.role === 'user' ? 'user' : 
                    msg.role === 'assistant' ? 'director' : 
                    msg.role === 'system' ? 'system' : 'director',
              content: msg.content || msg.message || '',
              timestamp: new Date(msg.created_at || msg.timestamp || Date.now()),
              metadata: {
                conversationId: msg.conversation_id,
                ...(msg.metadata || {})
              }
            }));
            setMessages(historicalMessages);
            
              // Set conversation ID from last message
              if (historicalMessages.length > 0) {
                const lastConvId = historicalMessages[historicalMessages.length - 1].metadata?.conversationId;
                if (lastConvId) setConversationId(lastConvId);
              }
            }
          } else {
            // No existing conversation - start fresh
            logInfo('DirectorChat', 'No conversation ID - starting fresh chat');
          }
          
          setInitializationStatus('Ready to chat');
        });
      } catch (error) {
        console.error('[DirectorChat] Failed to initialize chat after retries:', error);
        logError('DirectorChat', 'Failed to initialize chat after retries', error);
        setConnectionError('Failed to load chat data');
      } finally {
        setIsInitializing(false);
      }
    };

    // Calling initializeChat
    initializeChat();
  }, [isMessagingReady, conversationId]);

  // Listen for Director updates and agent thread changes
  useEffect(() => {
    const setupDirectorListeners = async () => {
      try {
        logInfo('DirectorChat', 'Setting up listeners...');
        
        // Listen for new messages from the messaging system
        const unlistenNewMessage = await listen('new_message', (event: any) => {
          logDebug('DirectorChat', 'New message received', event.payload);
          const msg = event.payload;
          
          const newMessage: DirectorMessage = {
            id: msg.id || `msg-${Date.now()}`,
            type: msg.role === 'user' ? 'user' : 
                  msg.role === 'assistant' ? 'director' : 
                  msg.role === 'system' ? 'system' : 'director',
            content: msg.content || '',
            timestamp: new Date(msg.created_at || Date.now()),
            metadata: {
              conversationId: msg.conversation_id,
              streaming: false
            }
          };
          
          setMessages(prev => [...prev, newMessage]);
        });
        
        // Listen for streaming message updates
        const unlistenStreamingUpdate = await listen('message_stream_update', (event: any) => {
          logDebug('DirectorChat', 'Streaming update received', event.payload);
          const { message_id, content, is_complete } = event.payload;
          
          setMessages(prev => prev.map(msg => {
            if (msg.id === message_id || msg.id === streamingMessageId) {
              return {
                ...msg,
                content: content,
                metadata: {
                  ...msg.metadata,
                  streaming: !is_complete
                }
              };
            }
            return msg;
          }));
          
          if (is_complete) {
            setStreamingMessageId(null);
            setIsDirectorTyping(false);
          }
        });
        
        // Listen for typing indicators
        const unlistenTyping = await listen('director_typing', (event: any) => {
          logDebug('DirectorChat', 'Director typing status', event.payload);
          setIsDirectorTyping(event.payload.typing || false);
        });
        
        // Listen for agent processing status
        const unlistenAgentProcessing = await listen('agent_processing', (event: any) => {
          const { count } = event.payload;
          setAgentsProcessingCount(count);
          openDiscussionRail();
          if (currentBurstStatusId) {
            setMessages(prev => prev.map(m => m.id === currentBurstStatusId ? {
              ...m,
              content: `Agents discussing… ${count} active`
            } : m));
          }
        });
        
        // Listen for agent chatter messages
        const unlistenAgentChatter = await listen('agent_chatter', (event: any) => {
          const chatterMsg = event.payload;
          const agentMsg: DirectorMessage = {
            id: `chatter-${Date.now()}-${Math.random()}`,
            type: 'agent-chatter',
            content: chatterMsg.content,
            timestamp: new Date(),
            metadata: {
              fromAgent: chatterMsg.from_agent,
              toAgent: chatterMsg.to_agent,
              messageType: chatterMsg.message_type,
              conversationId: chatterMsg.conversation_id
            }
          };
          
          setActiveAgentMessages(prev => [...prev.slice(-9), agentMsg]);
          openDiscussionRail();
        });
        
        // Listen for agent responses (including Director)
        const unlistenAgentResponses = await listen('agent_responses', (event: any) => {
          logDebug('DirectorChat', 'Received agent responses', event.payload);
          const responses = event.payload;
          
          // Reset agent processing count when responses arrive
          setAgentsProcessingCount(0);
          
          // Check if we need to update a placeholder message
          setMessages(prev => {
            // Find the last assistant message that's a placeholder
            let lastAssistantIndex = -1;
            for (let i = prev.length - 1; i >= 0; i--) {
              const msg = prev[i];
              if (msg.type === 'director' && 
                  (msg.content === 'Processing your request through the agent system...' ||
                   msg.metadata?.status === 'processing' ||
                   msg.metadata?.routed_to === 'agent_system')) {
                lastAssistantIndex = i;
                break;
              }
            }
            
            if (lastAssistantIndex >= 0) {
              // Replace the placeholder with agent responses
              const updatedMessages = [...prev];
              
              // Build aggregated response content
              let aggregatedContent = '';
              
              // Find Director response first
              const directorResponse = responses.find((r: any) => 
                r.agent_name === 'Director' || r.agent_id === 'director' || r.agent_id === 'Director'
              );
              
              if (directorResponse) {
                aggregatedContent = directorResponse.content || 
                                   directorResponse.formatted?.content || 
                                   directorResponse.response?.content || 
                                   directorResponse.message ||
                                   directorResponse.text ||
                                   'Director is processing...';
              }
              
              // Add other agent responses
              const otherResponses = responses.filter((r: any) => 
                r.agent_name !== 'Director' && r.agent_id !== 'director' && r.agent_id !== 'Director'
              );
              
              if (otherResponses.length > 0) {
                if (aggregatedContent) aggregatedContent += '\n\n---\n\n';
                aggregatedContent += '**Other Agent Responses:**\n\n';
                
                otherResponses.forEach((response: any) => {
                  const agentName = response.agent_name || response.agent_id;
                  const agentIcon = response.agent_icon || '🤖';
                  const content = response.content || 
                                 response.formatted?.content || 
                                 response.response?.content || 
                                 'Processing...';
                  
                  aggregatedContent += `${agentIcon} **${agentName}**: ${content}\n\n`;
                });
              }
              
              // Update the placeholder message
              updatedMessages[lastAssistantIndex] = {
                ...updatedMessages[lastAssistantIndex],
                content: aggregatedContent || 'No response from agents',
                metadata: {
                  ...updatedMessages[lastAssistantIndex].metadata,
                  status: 'completed',
                  agentResponses: responses.length,
                  streaming: false
                }
              };
              
              // Hide typing indicator after agent responses
              setIsDirectorTyping(false);
              setStreamingMessageId(null);
              
              // Update burst status message if present
              if (currentBurstStatusId) {
                setTimeout(() => {
                  setMessages(curr => curr.map(m => m.id === currentBurstStatusId ? {
                    ...m,
                    content: `Agent discussion complete • ${responses.length} responses`
                  } : m));
                }, 0);
              }
              openDiscussionRail();
              return updatedMessages;
            } else {
              // No placeholder found, add as new messages (fallback)
              const newMessages = [...prev];
              
              // Add Director response
              const directorResponse = responses.find((r: any) => 
                r.agent_name === 'Director' || r.agent_id === 'director' || r.agent_id === 'Director'
              );
              
              if (directorResponse) {
                const directorMessage: DirectorMessage = {
                  id: `director-${Date.now()}`,
                  type: 'director',
                  content: directorResponse.content || 
                           directorResponse.formatted?.content || 
                           directorResponse.response?.content || 
                           directorResponse.message ||
                           directorResponse.text ||
                           'Director is processing...',
                  timestamp: new Date(),
                  metadata: {
                    priority: directorResponse.priority || 'medium'
                  }
                };
                newMessages.push(directorMessage);
              }
              
              // Add other agent responses
              responses.filter((r: any) => 
                r.agent_name !== 'Director' && r.agent_id !== 'director' && r.agent_id !== 'Director'
              ).forEach((response: any) => {
                const agentMessage: DirectorMessage = {
                  id: `agent-${Date.now()}-${Math.random()}`,
                  type: 'delegation',
                  content: `${response.agent_name || response.agent_id}: ${response.content || response.formatted?.content || response.response?.content || 'Processing...'}`,
                  timestamp: new Date(),
                  metadata: {
                    agents: [response.agent_name || response.agent_id]
                  }
                };
                newMessages.push(agentMessage);
              });
              
              return newMessages;
            }
          });
        });
        
        // Keep other listeners for backward compatibility
        const unlistenDirector = await listen('director_response', (event: any) => {
          // Skip - we're handling this through agent_responses now
          logDebug('DirectorChat', 'Skipping director_response - handled via agent_responses', event.payload);
        });
        
        // Listen for delegation updates
        const unlistenDelegation = await listen('delegation_update', (event: any) => {
          const delegation = event.payload;
          
          const delegationMessage: DirectorMessage = {
            id: `delegation-${Date.now()}`,
            type: 'delegation',
            content: `Delegating to ${delegation.agents?.join(', ') || 'agents'}: ${delegation.tasks?.join('; ') || delegation.description}`,
            timestamp: new Date(),
            metadata: {
              turn: delegation.turn,
              agents: delegation.agents,
              priority: delegation.priority
            }
          };
          
          setMessages(prev => [...prev, delegationMessage]);
        });
        
        // Listen for Director task updates
        const unlistenTasks = await listen('director_tasks_created', (event: any) => {
          const { tasks } = event.payload;
          logInfo('DirectorChat', 'Director created tasks:', tasks);
          
          const taskMessage: DirectorMessage = {
            id: `tasks-${Date.now()}`,
            type: 'tasks',
            content: `📋 Director created ${tasks.length} tasks for parallel execution`,
            timestamp: new Date(),
            metadata: {
              tasks: tasks.map((t: any) => ({
                task_id: t.task_id,
                description: t.description,
                assigned_to: t.assigned_to,
                status: t.status,
                dependencies: t.dependencies || []
              }))
            }
          };
          
          setMessages(prev => [...prev, taskMessage]);
          
          // Also update the agent store with new tasks
          useAgentStore.getState().addTasks(tasks);
        });
        
        // Note: agent-communication events are handled by useAgentCommunication hook for ThreadView
        // No need to duplicate the listener here as ThreadView displays agent conversations
        
        // Listen for director routing events
        const unlistenDirectorMessage = await listen('director-message', (event: any) => {
          logDebug('DirectorChat', 'Received director message', event.payload);
          const directorEvent = event.payload;
          
          if (directorEvent.type === 'director-routing') {
            const chatMessage: DirectorMessage = {
              id: `director-routing-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
              type: 'director-routing',
              content: directorEvent.content,
              timestamp: new Date(),
              metadata: {
                commandType: directorEvent.metadata.commandType,
                agentCount: directorEvent.metadata.agentCount
              }
            };
            
            setMessages(prev => [...prev, chatMessage]);
          }
        });
        
        setIsConnected(true);
        
        return () => {
          unlistenNewMessage();
          unlistenStreamingUpdate();
          unlistenTyping();
          unlistenAgentProcessing();
          unlistenAgentChatter();
          unlistenAgentResponses();
          unlistenDirector();
          unlistenDelegation();
          unlistenTasks();
          // Agent communication is handled by useAgentCommunication hook
          unlistenDirectorMessage();
        };
      } catch (error) {
        setIsConnected(false);
      }
    };

    setupDirectorListeners();
  }, [streamingMessageId]);

  const handleSendMessage = async () => {
    
    if (!inputValue.trim() || isLoading || !isMessagingReady) return;

    const currentInput = inputValue;
    setInputValue('');
    setIsLoading(true);

    try {
      // Double-check messaging is ready before sending
      if (!isMessagingReady) {
        throw new Error('Messaging service is not ready. Please wait for initialization to complete.');
      }

      // Send message via new messaging API (fixed to match CreateMessageRequest structure)
      logInfo('DirectorChat', 'Sending message via messaging API', { content: currentInput, conversation_id: conversationId, provider: selectedProvider });
      
      logDebug('DirectorChat', 'About to invoke send_message', {
        conversationId,
        currentInput,
        selectedProvider
      });
      
      // Create a new conversation if we don't have one
      let currentConversationId = conversationId;
      if (!currentConversationId) {
        logInfo('DirectorChat', 'Creating new conversation', { title: currentInput.substring(0, 50) });
        
        try {
          // Try wrapping in 'request' parameter as the error suggests
          const newConversation = await invoke('create_conversation', {
            request: {
              title: currentInput.substring(0, 50),
              metadata: null
            }
          });
          logDebug('DirectorChat', 'Conversation created', newConversation);
          currentConversationId = newConversation.id;
          setConversationId(currentConversationId);
        } catch (error) {
          logError('DirectorChat', 'Failed to create conversation', error);
          throw error;
        }
      }

      // Track user query for agent communication threads
      console.log('[DirectorChat] Tracking user query:', currentInput, 'with conversation ID:', currentConversationId);
      const queryId = trackUserQuery(currentInput, currentConversationId || undefined);
      console.log('[DirectorChat] Query tracked with ID:', queryId);
      
      
      // Check if message should be routed through agents
      const lowerInput = currentInput.toLowerCase();
      const shouldRouteToAgents = lowerInput.includes('delegate') ||
                                  lowerInput.includes('assign') ||
                                  lowerInput.includes('agent') ||
                                  lowerInput.includes('implement') ||
                                  lowerInput.includes('task') ||
                                  lowerInput.includes('broadcast') ||
                                  lowerInput.includes('all agents') ||
                                  lowerInput.includes('other agents') ||
                                  lowerInput.includes('say hi') ||
                                  lowerInput.includes('thread') ||
                                  lowerInput.includes('discuss');
      
      // If routing to agents via SwarmRelay, handle it here
      if (shouldRouteToAgents && routeViaSwarm) {
        // Insert a status message stub that will update as agents discuss
        const statusId = `status-${Date.now()}`;
        setCurrentBurstStatusId(statusId);
        const statusMsg: DirectorMessage = {
          id: statusId,
          type: 'status',
          content: 'Agents discussing…',
          timestamp: new Date()
        };
        setMessages(prev => [...prev, statusMsg]);
        openDiscussionRail();
        
        // Determine target agents based on selection
        const targetAgents = targetAgent === 'broadcast' 
          ? agents.filter(a => a.status === 'connected' && a.id !== 'director').map(a => a.id)
          : [targetAgent];
        
        // Generate correlation ID for this message burst
        const correlationId = `corr-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        
        // Queue message to target agent(s) via SwarmRelay with correlation ID
        targetAgents.forEach(agentId => {
          SwarmRelay.queueCommunication({
            from: 'director',
            to: agentId,
            content: currentInput,
            type: 'directive',
            priority: 0.8,
            correlationId: correlationId
          });
        });
        
        logInfo('DirectorChat', `Generated correlation_id: ${correlationId} for message to ${targetAgents.length} agents`);
        
        logInfo('DirectorChat', `Routed message to ${targetAgents.length} agents via SwarmRelay`);
        
        // Add user message locally
        const userMessageId = `user-${Date.now()}`;
        const userMessage: DirectorMessage = {
          id: userMessageId,
          type: 'user',
          content: currentInput,
          timestamp: new Date(),
          metadata: {
            conversationId: currentConversationId || undefined
          }
        };
        setMessages(prev => [...prev, userMessage]);
        
        // Show director is processing (agents will respond via engine events)
        setIsDirectorTyping(true);
        
        // Return early - don't send to backend
        setIsLoading(false);
        return;
      }
      
      // Original flow for non-agent messages or when not routing via swarm
      if (shouldRouteToAgents && !routeViaSwarm) {
        // Insert a status message stub that will update as agents discuss
        const statusId = `status-${Date.now()}`;
        setCurrentBurstStatusId(statusId);
        const statusMsg: DirectorMessage = {
          id: statusId,
          type: 'status',
          content: 'Agents discussing…',
          timestamp: new Date()
        };
        setMessages(prev => [...prev, statusMsg]);
        openDiscussionRail();
      }
      
      const response = await invoke('send_message', {
        request: {
          conversation_id: currentConversationId,
          content: currentInput,
          provider: selectedProvider === 'anthropic' ? 'Anthropic' : 'OpenAI',
          metadata: shouldRouteToAgents ? { route_to_agents: true } : undefined
        }
      });
      logDebug('DirectorChat', 'Message sent, response received', response);

      // Validate response to prevent null errors
      if (!response) {
        throw new Error('No response received from messaging service');
      }
      
      logDebug('DirectorChat', 'Message sent successfully', response);
      
      // Update conversation ID if this is a new conversation
      if (response.conversation_id && !conversationId) {
        setConversationId(response.conversation_id);
      }
      
      // Add user message locally
      const userMessageId = `user-${Date.now()}`;
      const userMessage: DirectorMessage = {
        id: userMessageId,
        type: 'user',
        content: currentInput,
        timestamp: new Date(),
        metadata: {
          conversationId: currentConversationId || undefined
        }
      };
      setMessages(prev => [...prev, userMessage]);
      
      // Show typing indicator
      setIsDirectorTyping(true);
      
      // The response IS the assistant's message - add it directly (LLM-driven)
      
      // Store the backend message ID for later updates
      setStreamingMessageId(response.id);
      
      const assistantMessage: DirectorMessage = {
        id: response.id, // Use the backend's message ID
        type: 'director',
        content: response.content,
        timestamp: new Date(response.created_at || Date.now()),
        metadata: {
          conversationId: response.conversation_id,
          streaming: false,
          messageId: response.id,
          role: response.role,
          status: shouldRouteToAgents ? 'processing' : 'completed',
          routed_to: shouldRouteToAgents ? 'agent_system' : undefined
        }
      };
      
      setMessages(prev => [...prev, assistantMessage]);
      
      // Don't hide typing indicator yet if routed to agents - wait for agent_responses
      if (!shouldRouteToAgents) {
        setIsDirectorTyping(false);
        setStreamingMessageId(null);
      }
      
      setCurrentTurn(prev => prev + 1);
    } catch (error) {
      logError('DirectorChat', 'Failed to send message', error);
      
      // Add error message
      const errorMessage: DirectorMessage = {
        id: `error-${Date.now()}`,
        type: 'system',
        content: `Failed to send message via ${selectedProvider.charAt(0).toUpperCase() + selectedProvider.slice(1)}: ${error instanceof Error ? error.message : 'Unknown error'}`,
        timestamp: new Date()
      };
      
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  // Development: Create test tasks
  const createTestTasks = async () => {
    try {
      const testTasks: DirectorTask[] = [
        {
          task_id: "comm-001",
          description: "Echo test: Agent responds with 'Communication verified'",
          dependencies: [],
          assigned_to: null,
          status: "unassigned",
          estimated_complexity: "low",
          required_context: ["test_environment"],
          deliverables: ["Agent response received", "Response time < 1s"],
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        },
        {
          task_id: "comm-002",
          description: "Status check: Agent reports its current state",
          dependencies: [],
          assigned_to: null,
          status: "unassigned",
          estimated_complexity: "low",
          required_context: ["agent_registry"],
          deliverables: ["Status report generated", "All systems operational"],
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        },
        {
          task_id: "multi-001",
          description: "Relay test: Message passes through 2 agents",
          dependencies: ["comm-001"],
          assigned_to: null,
          status: "unassigned",
          estimated_complexity: "medium",
          required_context: ["frontend_agent", "backend_agent"],
          deliverables: ["Message received by Backend Agent", "Round trip < 2s"],
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }
      ];

      // Add tasks to store
      useAgentStore.getState().addTasks(testTasks);
      
      // Create a message showing the tasks
      const taskMessage: DirectorMessage = {
        id: `test-tasks-${Date.now()}`,
        type: 'tasks',
        content: `📋 Created ${testTasks.length} test tasks for communication testing`,
        timestamp: new Date(),
        metadata: {
          tasks: testTasks.map(t => ({
            task_id: t.task_id,
            description: t.description,
            assigned_to: t.assigned_to,
            status: t.status,
            dependencies: t.dependencies
          }))
        }
      };
      
      setMessages(prev => [...prev, taskMessage]);
      logInfo('DirectorChat', 'Test tasks created');
    } catch (error) {
      logError('DirectorChat', 'Failed to create test tasks', error);
    }
  };

  const getMessageColor = (type: DirectorMessage['type']) => {
    switch (type) {
      case 'user': return 'text-text-primary';
      case 'director': return 'text-accent';
      case 'delegation': return 'text-light';
      case 'status': return 'text-success';
      case 'system': return 'text-warning';
      case 'tasks': return 'text-purple-500';
      case 'agent-chatter': return 'text-blue-400';
      case 'director-routing': return 'text-orange-400';
      default: return 'text-text-primary';
    }
  };

  const getAgentColor = (agentName: string): { bg: string; border: string; text: string } => {
    const lowerName = agentName.toLowerCase();
    if (lowerName.includes('frontend')) return { bg: 'bg-blue/5', border: 'border-blue/30', text: 'text-blue' };
    if (lowerName.includes('backend')) return { bg: 'bg-green/5', border: 'border-green/30', text: 'text-green' };
    if (lowerName.includes('qa') || lowerName.includes('test')) return { bg: 'bg-yellow/5', border: 'border-yellow/30', text: 'text-yellow' };
    if (lowerName.includes('devops')) return { bg: 'bg-purple/5', border: 'border-purple/30', text: 'text-purple' };
    if (lowerName.includes('security')) return { bg: 'bg-red/5', border: 'border-red/30', text: 'text-red' };
    if (lowerName.includes('architect')) return { bg: 'bg-indigo/5', border: 'border-indigo/30', text: 'text-indigo' };
    return { bg: 'bg-gray/5', border: 'border-gray/30', text: 'text-gray' };
  };

  const toggleGroupCollapse = (groupId: string) => {
    setCollapsedGroups(prev => {
      const newSet = new Set(prev);
      if (newSet.has(groupId)) {
        newSet.delete(groupId);
      } else {
        newSet.add(groupId);
      }
      return newSet;
    });
  };

  // Group consecutive agent messages within a 30-second window
  const groupAgentMessages = (messages: DirectorMessage[]) => {
    const groups: { id: string; messages: DirectorMessage[]; startTime: Date; endTime: Date }[] = [];
    let currentGroup: DirectorMessage[] = [];
    let groupStartTime: Date | null = null;

    messages.forEach((msg, index) => {
      if (msg.type === 'agent-chatter' || msg.type === 'director-routing') {
        if (currentGroup.length === 0) {
          groupStartTime = msg.timestamp;
        }
        
        const timeDiff = groupStartTime ? (msg.timestamp.getTime() - groupStartTime.getTime()) / 1000 : 0;
        
        if (timeDiff <= 30) {
          currentGroup.push(msg);
        } else {
          if (currentGroup.length > 3) {
            groups.push({
              id: `group-${groupStartTime ? groupStartTime.getTime() : Date.now()}`,
              messages: currentGroup,
              startTime: groupStartTime || new Date(),
              endTime: currentGroup[currentGroup.length - 1].timestamp
            });
          }
          currentGroup = [msg];
          groupStartTime = msg.timestamp;
        }
      } else {
        if (currentGroup.length > 3) {
          groups.push({
            id: `group-${groupStartTime ? groupStartTime.getTime() : Date.now()}`,
            messages: currentGroup,
            startTime: groupStartTime || new Date(),
            endTime: currentGroup[currentGroup.length - 1].timestamp
          });
        }
        currentGroup = [];
        groupStartTime = null;
      }
    });

    if (currentGroup.length > 3 && currentGroup.length > 0) {
      const finalStartTime = groupStartTime || currentGroup[0].timestamp;
      groups.push({
        id: `group-${finalStartTime.getTime()}`,
        messages: currentGroup,
        startTime: finalStartTime,
        endTime: currentGroup[currentGroup.length - 1].timestamp
      });
    }

    return groups;
  };

  // Render grouped agent messages
  const renderAgentMessageGroup = (group: { id: string; messages: DirectorMessage[]; startTime: Date; endTime: Date }) => {
    const isCollapsed = collapsedGroups.has(group.id);
    const uniqueAgents = new Set(group.messages.map(m => m.metadata?.fromAgent).filter(Boolean));
    
    return (
      <motion.div
        key={group.id}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-gray/5 rounded-lg p-3 border border-gray/20"
      >
        <button
          onClick={() => toggleGroupCollapse(group.id)}
          className="w-full flex items-center justify-between text-xs text-text-muted hover:text-text-secondary transition-colors"
        >
          <div className="flex items-center gap-2">
            <span className="font-medium">Agent Communication Burst</span>
            <span>•</span>
            <span>{group.messages.length} messages</span>
            <span>•</span>
            <span>{uniqueAgents.size} agents</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs">
              {group.startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
            <svg 
              className={`w-4 h-4 transition-transform ${isCollapsed ? '' : 'rotate-180'}`}
              fill="none" 
              viewBox="0 0 24 24" 
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        </button>
        
        {!isCollapsed && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="mt-3 space-y-2"
          >
            {group.messages.map((msg) => {
              const fromAgentColor = getAgentColor(msg.metadata?.fromAgent || '');
              return (
                <div key={msg.id} className={`${fromAgentColor.bg} rounded p-2 border-l-2 ${fromAgentColor.border}`}>
                  <div className="flex items-center gap-2 text-xs">
                    <span className={`font-medium ${fromAgentColor.text}`}>
                      {msg.metadata?.fromAgent || 'Unknown'}
                    </span>
                    <span className="text-text-muted">→</span>
                    <span className={`font-medium`}>
                      {msg.metadata?.toAgent || 'All'}
                    </span>
                    <span className="text-text-muted ml-auto">
                      {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-sm text-text-secondary mt-1">{msg.content}</p>
                </div>
              );
            })}
          </motion.div>
        )}
      </motion.div>
    );
  };

  return (
    <div className={`flex flex-col h-full relative ${className}`}>
        {/* Project Header with Controls */}
        <div className="flex-shrink-0 bg-bg-secondary/30 border-b border-border-subtle">
        <div className="px-6 py-3">
          <div className="max-w-4xl mx-auto">
            <div className="flex items-center gap-3">
              {/* Project Info */}
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <div className="w-8 h-8 bg-accent/20 rounded-lg flex items-center justify-center">
                  <span className="text-sm text-accent font-medium">P</span>
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-medium text-text-primary truncate">
                    {projectContext?.name || projectContext?.project_name || 'CAMFT Practice Management'}
                  </h3>
                  {projectContext?.description && (
                    <p className="text-xs text-text-muted truncate mt-0.5">
                      {projectContext.description}
                    </p>
                  )}
                </div>
              </div>
              
              {/* Conversation Controls (MVP minimal: keep provider dropdown only) */}
              <div className="flex items-center gap-2">
                {/* Provider Selector Dropdown */}
                <div className="relative" ref={providerDropdownRef}>
                  <button
                    onClick={() => setIsProviderDropdownOpen(!isProviderDropdownOpen)}
                    className="flex items-center gap-2 px-3 py-1.5 text-xs bg-bg-primary hover:bg-bg-tertiary text-text-secondary hover:text-text-primary rounded-lg transition-colors border border-border-subtle"
                    title="Select AI Provider"
                  >
                    <span className="font-medium">
                      {selectedProvider === 'openai' ? 'OpenAI' : 'Anthropic'}
                    </span>
                    <svg 
                      className={`w-3 h-3 transition-transform ${isProviderDropdownOpen ? 'rotate-180' : ''}`} 
                      fill="none" 
                      viewBox="0 0 24 24" 
                      stroke="currentColor"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                  {isProviderDropdownOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -5 }}
                      className="absolute top-full mt-1 left-0 bg-bg-primary border border-border-subtle rounded-lg shadow-lg z-10 overflow-hidden"
                    >
                      <button
                        onClick={() => handleProviderChange('openai')}
                        className={`w-full text-left px-4 py-2 text-xs hover:bg-bg-secondary transition-colors flex items-center justify-between gap-3 ${
                          selectedProvider === 'openai' ? 'text-accent' : 'text-text-secondary'
                        }`}
                      >
                        <span>OpenAI</span>
                        {selectedProvider === 'openai' && (
                          <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                        )}
                      </button>
                      <button
                        onClick={() => handleProviderChange('anthropic')}
                        className={`w-full text-left px-4 py-2 text-xs hover:bg-bg-secondary transition-colors flex items-center justify-between gap-3 ${
                          selectedProvider === 'anthropic' ? 'text-accent' : 'text-text-secondary'
                        }`}
                      >
                        <span>Anthropic</span>
                        {selectedProvider === 'anthropic' && (
                          <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                        )}
                      </button>
                    </motion.div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {/* Connection Error Banner */}
      {connectionError && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="bg-error/10 border-b border-error/20 px-6 py-3"
        >
          <div className="max-w-4xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-5 h-5 bg-error/20 rounded flex items-center justify-center">
                <span className="text-xs text-error">!</span>
              </div>
              <div>
                <p className="text-sm text-error font-medium">Connection Error</p>
                <p className="text-xs text-error/80 mt-0.5">{connectionError}</p>
              </div>
            </div>
            <button
              onClick={() => window.location.reload()}
              className="px-3 py-1.5 text-xs bg-error/20 hover:bg-error/30 text-error rounded-lg transition-colors"
            >
              Retry Connection
            </button>
          </div>
        </motion.div>
      )}
      
      {/* Messaging Error Banner */}
      {messagingError && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="bg-warning/10 border-b border-warning/20 px-6 py-3"
        >
          <div className="max-w-4xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-5 h-5 bg-warning/20 rounded flex items-center justify-center">
                <span className="text-xs text-warning">⚠</span>
              </div>
              <div>
                <p className="text-sm text-warning font-medium">Messaging Service Error</p>
                <p className="text-xs text-warning/80 mt-0.5">{messagingError}</p>
              </div>
            </div>
            <button
              onClick={retryMessagingInitialization}
              className="px-3 py-1.5 text-xs bg-warning/20 hover:bg-warning/30 text-warning rounded-lg transition-colors"
            >
              Retry Initialization
            </button>
          </div>
        </motion.div>
      )}
      
      {/* Agent Capabilities Panel */}
      {showAgentCapabilities && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="flex-shrink-0 bg-bg-secondary/50 border-b border-border-subtle px-6 py-4"
        >
          <div className="max-w-4xl mx-auto">
            <h3 className="text-sm font-medium text-text-primary mb-3">Available Agents & Capabilities</h3>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {agents.map((agent) => (
                <div key={agent.id} className="bg-bg-primary/50 rounded-lg p-3 border border-border-subtle">
                  <div className="flex items-center gap-2 mb-1">
                    <div className={`w-2 h-2 rounded-full ${agent.status === 'connected' ? 'bg-success' : 'bg-error'}`} />
                    <span className="text-sm font-medium text-text-primary">{agent.name}</span>
                  </div>
                  <p className="text-xs text-text-muted">
                    {agent.id === 'frontend_agent' && 'React, UI, TypeScript'}
                    {agent.id === 'backend_agent' && 'Rust, API, Database'}
                    {agent.id === 'qa_agent' && 'Testing, Quality, Automation'}
                    {agent.id === 'devops_agent' && 'Deploy, CI/CD, Infrastructure'}
                    {agent.id === 'security_agent' && 'Security, Auth, Encryption'}
                    {agent.id === 'architect_agent' && 'Design, Patterns, Architecture'}
                  </p>
                  <div className="mt-2 text-xs text-text-muted">
                    Status: <span className={agent.status === 'connected' ? 'text-success' : agent.status === 'disconnected' ? 'text-warning' : 'text-error'}>{agent.status}</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3 text-xs text-text-muted">
              💡 Tip: Mention agent names or use keywords like "delegate", "assign", or "implement" to route through the agent system
            </div>
          </div>
        </motion.div>
      )}
      
      {/* Agent Communication Panel */}
      {showAgentCommunication && activeAgentMessages.length > 0 && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          className="flex-shrink-0 bg-bg-secondary/30 border-b border-border-subtle px-6 py-3"
        >
          <div className="max-w-4xl mx-auto">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-medium text-text-muted">Agent Discussion</h4>
              <button
                onClick={() => setActiveAgentMessages([])}
                className="text-xs text-text-muted hover:text-text-secondary"
              >
                Clear
              </button>
            </div>
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {activeAgentMessages.map(msg => (
                <div key={msg.id} className="flex items-start gap-2 text-xs">
                  <span className="font-medium text-accent">{msg.metadata?.fromAgent}:</span>
                  <span className="text-text-muted flex-1">{msg.content}</span>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      )}
      
      {/* Messages */}
      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4">
        <div className="max-w-4xl mx-auto space-y-4">
          
          {/* Loading Skeleton */}
          {isInitializing && (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-start gap-3 animate-pulse">
                  <div className="w-7 h-7 bg-bg-tertiary rounded" />
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="h-3 w-16 bg-bg-tertiary rounded" />
                      <div className="h-3 w-12 bg-bg-tertiary/50 rounded" />
                    </div>
                    <div className="space-y-1">
                      <div className="h-4 w-3/4 bg-bg-tertiary rounded" />
                      <div className="h-4 w-1/2 bg-bg-tertiary rounded" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          
          {/* Empty State */}
          {!isInitializing && messages.length === 0 && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="text-center text-text-muted py-8"
            >
              <p className="text-sm">Start a conversation with the Director</p>
              <p className="text-xs mt-2 text-text-muted/60">
                Ask about the {projectContext?.name || 'CAMFT'} project
              </p>
            </motion.div>
          )}

          {messages
            .filter(message => {
              // Always show regular messages
              if (!['agent-chatter', 'director-routing'].includes(message.type)) {
                return true;
              }
              // Only show agent communication when toggle is enabled
              return showAgentCommunication;
            })
            .map((message, index) => {
            // Removed excessive logging
            return (
            <motion.div
              key={message.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ 
                duration: 0.3,
                delay: index < 10 ? index * 0.05 : 0,
                ease: "easeOut"
              }}
              className="group"
            >
              <div className="flex items-start gap-3">
                {/* Avatar/Icon */}
                <div className={`w-7 h-7 rounded flex items-center justify-center text-xs font-medium mt-0.5 ${
                  message.type === 'user' 
                    ? 'bg-accent/20 text-accent' 
                    : message.type === 'director' 
                    ? 'bg-m3/20 text-m3'
                    : message.type === 'delegation'
                    ? 'bg-light/20 text-light'
                    : message.type === 'system'
                    ? 'bg-warning/20 text-warning'
                    : message.type === 'agent-chatter'
                    ? 'bg-blue/20 text-blue'
                    : message.type === 'director-routing'
                    ? 'bg-purple/20 text-purple'
                    : 'bg-success/20 text-success'
                }`}>
                  {message.type === 'user' ? 'U' : 
                   message.type === 'director' ? 'D' : 
                   message.type === 'delegation' ? 'A' : 
                   message.type === 'system' ? 'S' : 
                   message.type === 'tasks' ? 'T' : 
                   message.type === 'agent-chatter' ? '💬' : 
                   message.type === 'director-routing' ? '🎯' : '?'}
                </div>
                
                {/* Message Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className={`text-xs font-medium ${getMessageColor(message.type)}`}>
                      {message.type === 'user' ? 'You' : 
                       message.type === 'director' ? 'Director' :
                       message.type === 'delegation' ? 'Agent' : 
                       message.type === 'system' ? 'System' : 
                       message.type === 'tasks' ? 'Tasks' : 
                       message.type === 'agent-chatter' ? `${message.metadata?.fromAgent || 'Agent'} → ${message.metadata?.toAgent || 'All'}` :
                       message.type === 'director-routing' ? 'Director Routing' : 'Status'}
                    </span>
                    <span className="text-xs text-text-muted/60">
                      {message.timestamp.toLocaleTimeString([], { 
                        hour: '2-digit', 
                        minute: '2-digit',
                        hour12: true 
                      })}
                    </span>
                    {message.metadata?.priority && (
                      <span className={`text-xs px-1.5 py-0.5 rounded ${
                        message.metadata.priority === 'high' ? 'bg-error/20 text-error' :
                        message.metadata.priority === 'medium' ? 'bg-warning/20 text-warning' :
                        'bg-bg-tertiary text-text-muted'
                      }`}>
                        {message.metadata.priority}
                      </span>
                    )}
                    {message.metadata?.streaming && (
                      <span className="text-xs text-accent animate-pulse">
                        streaming...
                      </span>
                    )}
                  </div>
                   <p className="text-sm text-text-secondary mt-1 whitespace-pre-wrap leading-relaxed">
                    {message.content || (message.metadata?.streaming ? '...' : '')}
                  </p>

                   {/* Status message controls */}
                   {message.type === 'status' && (
                     <div className="mt-1">
                       <button
                         onClick={() => openDiscussionRail()}
                         className="text-xs text-accent hover:text-accent/80"
                       >
                         Show Discussion
                       </button>
                     </div>
                   )}
                  
                  {/* Agent Activity Indicator */}
                  {message.type === 'director' && agentsProcessingCount > 0 && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mt-2 flex items-center gap-2 text-xs text-text-muted"
                    >
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                        className="w-3 h-3"
                      >
                        <svg viewBox="0 0 24 24" fill="none" className="w-full h-full">
                          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeDasharray="15 85" />
                        </svg>
                      </motion.div>
                      <span className="flex items-center gap-1">
                        <span className="font-medium text-accent">{agentsProcessingCount}</span>
                        {agentsProcessingCount === 1 ? 'agent is' : 'agents are'} discussing...
                      </span>
                      {showAgentCommunication && activeAgentMessages.length > 0 && (
                        <button
                          onClick={() => setShowAgentCommunication(!showAgentCommunication)}
                          className="ml-2 text-accent hover:text-accent/80 transition-colors"
                        >
                          {showAgentCommunication ? 'Hide' : 'Show'} discussion
                        </button>
                      )}
                    </motion.div>
                  )}
                  
                  {/* Agent Chatter Message Special Display */}
                  {message.type === 'agent-chatter' && (() => {
                    const fromAgentColor = getAgentColor(message.metadata?.fromAgent || '');
                    const toAgentColor = getAgentColor(message.metadata?.toAgent || '');
                    return (
                      <div className={`mt-2 ${fromAgentColor.bg} rounded p-2 border-l-2 ${fromAgentColor.border}`}>
                        <div className="flex items-center gap-2 text-xs">
                          <span className={`font-medium ${fromAgentColor.text}`}>
                            {message.metadata?.fromAgent || 'Unknown Agent'}
                          </span>
                          <span className="text-text-muted">→</span>
                          <span className={`font-medium ${toAgentColor.text}`}>
                            {message.metadata?.toAgent || 'All Agents'}
                          </span>
                          {message.metadata?.messageType && (
                            <span className={`px-1.5 py-0.5 ${fromAgentColor.bg} rounded ${fromAgentColor.text} text-xs border ${fromAgentColor.border}`}>
                              {message.metadata.messageType}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                  
                  {/* Director Routing Message Special Display */}
                  {message.type === 'director-routing' && (
                    <div className="mt-2 bg-purple/5 rounded p-2 border-l-2 border-purple/30">
                      <div className="flex items-center gap-2 text-xs text-purple">
                        <span className="font-medium">Command Type:</span>
                        <span className="px-1.5 py-0.5 bg-purple/20 rounded">
                          {message.metadata?.commandType || 'Unknown'}
                        </span>
                        {message.metadata?.agentCount && (
                          <>
                            <span>•</span>
                            <span>{message.metadata.agentCount} agents involved</span>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                  
                  {message.type === 'tasks' && message.metadata?.tasks && (
                    <div className="mt-3 space-y-2">
                      {message.metadata.tasks.map((task) => (
                        <div key={task.task_id} className="bg-purple-500/5 rounded p-2 border-l-2 border-purple-500/30 group">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs text-purple-400">[{task.task_id}]</span>
                            {editingTaskId === task.task_id ? (
                              <input
                                type="text"
                                value={editingTaskDescription}
                                onChange={(e) => setEditingTaskDescription(e.target.value)}
                                className="text-sm flex-1 bg-purple-500/10 rounded px-2 py-1 text-text-primary"
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveTaskEdit(task.task_id);
                                  if (e.key === 'Escape') setEditingTaskId(null);
                                }}
                                autoFocus
                              />
                            ) : (
                              <span className="text-sm flex-1">{task.description}</span>
                            )}
                            <span className={`text-xs px-2 py-0.5 rounded ${
                              task.status === 'completed' ? 'bg-green-500/10 text-green-300' :
                              task.status === 'in_progress' ? 'bg-blue-500/10 text-blue-300' :
                              'bg-purple-500/10 text-purple-300'
                            }`}>
                              {task.status}
                            </span>
                            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              {editingTaskId === task.task_id ? (
                                <>
                                  <button
                                    onClick={() => handleSaveTaskEdit(task.task_id)}
                                    className="text-xs text-green-400 hover:text-green-300 p-1"
                                    title="Save"
                                  >
                                    ✓
                                  </button>
                                  <button
                                    onClick={() => setEditingTaskId(null)}
                                    className="text-xs text-red-400 hover:text-red-300 p-1"
                                    title="Cancel"
                                  >
                                    ✗
                                  </button>
                                </>
                              ) : (
                                <>
                                  {task.status !== 'completed' && (
                                    <button
                                      onClick={() => handleCompleteTask(task.task_id)}
                                      className="text-xs text-green-400 hover:text-green-300 p-1"
                                      title="Mark Complete"
                                    >
                                      ✓
                                    </button>
                                  )}
                                  <button
                                    onClick={() => handleEditTask(task.task_id, task.description)}
                                    className="text-xs text-blue-400 hover:text-blue-300 p-1"
                                    title="Edit"
                                  >
                                    ✎
                                  </button>
                                  <button
                                    onClick={() => handleDeleteTask(task.task_id)}
                                    className="text-xs text-red-400 hover:text-red-300 p-1"
                                    title="Delete"
                                  >
                                    🗑
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                          {task.assigned_to && (
                            <div className="text-xs text-purple-300 mt-1">
                              → Assigned to: {task.assigned_to}
                            </div>
                          )}
                          {task.dependencies.length > 0 && (
                            <div className="text-xs text-gray-500 mt-1">
                              Depends on: {task.dependencies.join(', ')}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
            );
          })}
          
          {/* Agent Communication Threads */}
          {showAgentCommunication && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="mt-6"
            >
              <div className="border-t border-border-subtle pt-4">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-7 h-7 rounded bg-blue/20 text-blue flex items-center justify-center text-xs font-medium">
                    💬
                  </div>
                  <span className="text-sm font-medium text-text-primary">Live Agent Discussions</span>
                  <span className="text-xs text-text-muted">({threads.length} thread{threads.length !== 1 ? 's' : ''})</span>
                </div>
                {threads.length === 0 ? (
                  <div className="p-4 border border-gray-200 rounded-lg bg-gray-50 text-gray-600 text-sm">
                    No agent communication threads yet. Send a message to see agent discussions.
                  </div>
                ) : (
                  <ThreadView 
                    threads={threads}
                    className="max-w-none"
                    maxHeight="400px"
                  />
                )}
              </div>
            </motion.div>
          )}
          
          {/* Typing Indicator */}
          {isDirectorTyping && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="flex items-start gap-3"
            >
              <div className="w-7 h-7 rounded bg-m3/20 text-m3 flex items-center justify-center text-xs font-medium mt-0.5">
                D
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline gap-2">
                  <span className="text-xs font-medium text-accent">Director</span>
                  <span className="text-xs text-text-muted">is typing</span>
                </div>
                <div className="flex items-center gap-1 mt-2">
                  <motion.div
                    animate={{ opacity: [0.4, 1, 0.4] }}
                    transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
                    className="w-2 h-2 bg-accent rounded-full"
                  />
                  <motion.div
                    animate={{ opacity: [0.4, 1, 0.4] }}
                    transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut", delay: 0.2 }}
                    className="w-2 h-2 bg-accent rounded-full"
                  />
                  <motion.div
                    animate={{ opacity: [0.4, 1, 0.4] }}
                    transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut", delay: 0.4 }}
                    className="w-2 h-2 bg-accent rounded-full"
                  />
                </div>
              </div>
            </motion.div>
          )}
          
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input Area */}
      <div className="flex-shrink-0 px-6 pb-4 pt-3 bg-bg-secondary/50">
        <div className="max-w-4xl mx-auto">
          <div className="flex gap-3">
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && isMessagingReady && handleSendMessage()}
              placeholder={isMessagingReady ? "Type a message..." : initializationStatus}
              disabled={!isMessagingReady}
              className="flex-1 px-4 py-2.5 bg-bg-primary border border-border-subtle rounded-lg text-text-primary placeholder-text-muted focus:outline-none focus:border-focus focus:ring-1 focus:ring-focus/50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <div className="flex items-center gap-2">
              {/* Agent Selector */}
              <div className="relative" ref={agentSelectorRef}>
                <button
                  onClick={() => setIsAgentSelectorOpen(!isAgentSelectorOpen)}
                  className="px-3 py-2.5 bg-bg-secondary border border-border-subtle rounded-lg text-sm font-medium text-text-primary hover:bg-bg-tertiary transition-colors flex items-center gap-2"
                  title="Select target agent"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} 
                      d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                  <span className="hidden sm:inline">
                    {targetAgent === 'broadcast' ? 'All Agents' : agents.find(a => a.id === targetAgent)?.name || targetAgent}
                  </span>
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                
                {isAgentSelectorOpen && (
                  <div className="absolute bottom-full mb-2 right-0 w-48 bg-bg-primary border border-border-subtle rounded-lg shadow-lg py-1 z-50">
                    <button
                      onClick={() => {
                        setTargetAgent('broadcast');
                        setIsAgentSelectorOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 text-sm hover:bg-bg-secondary transition-colors ${
                        targetAgent === 'broadcast' ? 'bg-bg-secondary text-accent' : 'text-text-primary'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} 
                            d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                        </svg>
                        <span>All Agents</span>
                      </div>
                    </button>
                    <div className="border-t border-border-subtle my-1"></div>
                    {agents
                      .filter(a => a.status === 'connected' && a.id !== 'director')
                      .map(agent => (
                        <button
                          key={agent.id}
                          onClick={() => {
                            setTargetAgent(agent.id);
                            setIsAgentSelectorOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 text-sm hover:bg-bg-secondary transition-colors ${
                            targetAgent === agent.id ? 'bg-bg-secondary text-accent' : 'text-text-primary'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <div 
                              className={`w-3 h-3 rounded-full ${getAgentColor(agent.name).bg.replace('/5', '/70')}`}
                            />
                            <span>{agent.name}</span>
                          </div>
                        </button>
                      ))}
                    {agents.filter(a => a.status === 'connected' && a.id !== 'director').length === 0 && (
                      <div className="px-3 py-2 text-sm text-text-muted">
                        No agents connected
                      </div>
                    )}
                  </div>
                )}
              </div>
              
              {/* Route via Swarm toggle */}
              <button
                onClick={() => setRouteViaSwarm(!routeViaSwarm)}
                className={`px-3 py-2.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
                  routeViaSwarm 
                    ? 'bg-purple/20 text-purple border border-purple/30 hover:bg-purple/30' 
                    : 'bg-bg-tertiary text-text-muted border border-border-subtle hover:bg-bg-secondary'
                }`}
                title={routeViaSwarm ? 'Routing agent messages via Swarm Engine' : 'Routing all messages via Backend'}
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} 
                    d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                </svg>
                <span>{routeViaSwarm ? 'Swarm' : 'Backend'}</span>
              </button>
              <button
                onClick={handleSendMessage}
                disabled={!inputValue.trim() || isLoading || !isMessagingReady}
                className="px-5 py-2.5 bg-accent text-bg-primary rounded-lg font-medium hover:bg-accent/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
              >
                {!isMessagingReady ? (
                  <>
                    <span className="w-4 h-4 border-2 border-bg-primary/30 border-t-bg-primary rounded-full animate-spin" />
                    Initializing...
                  </>
                ) : isLoading ? (
                  <>
                    <span className="w-4 h-4 border-2 border-bg-primary/30 border-t-bg-primary rounded-full animate-spin" />
                    Sending...
                  </>
                ) : (
                  'Send'
                )}
              </button>
            </div>
          </div>
          
          {/* Status indicator */}
          <div className="flex items-center gap-2 mt-1.5">
            <div className={`w-1.5 h-1.5 rounded-full ${
              isMessagingReady && isConnected ? 'bg-success animate-pulse' : 
              messagingError ? 'bg-error' : 
              'bg-warning'
            }`} />
            <span className="text-xs text-text-muted">
              {!isMessagingReady ? initializationStatus :
               isConnected ? `Ready • Turn ${currentTurn}` : 'Connecting...'}
              {conversationId && (
                <span className="ml-2 text-text-muted/50">
                  • Conv: {conversationId.slice(0, 8)}...
                </span>
              )}
              <span className="ml-2 text-text-muted/50">
                • {selectedProvider === 'openai' ? 'OpenAI' : 'Anthropic'}
              </span>
              {routeViaSwarm && (
                <span className="ml-2 text-purple/70">
                  • Agent messages route via Swarm
                </span>
              )}
            </span>
          </div>
        </div>
      </div>

      {/* LiveDiscussionRail moved to App-level layout */}
    </div>
  );
}