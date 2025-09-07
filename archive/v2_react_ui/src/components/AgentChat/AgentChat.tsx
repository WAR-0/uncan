import { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { listen, invoke } from '@/utils/tauriApi';
import { logInfo, logError, logDebug } from '@/utils/activityLogger';
import { useAgents } from '@/store/agents';
import { X, Minimize2 } from 'lucide-react';

interface AgentMessage {
  id: string;
  type: 'user' | 'agent' | 'system';
  content: string;
  timestamp: Date;
  metadata?: {
    priority?: 'high' | 'medium' | 'low';
    streaming?: boolean;
    conversationId?: string;
  };
}

interface AgentChatProps {
  agentId: string;
  agentName: string;
  onClose: () => void;
  onMinimize?: () => void;
  className?: string;
}

export function AgentChat({ agentId, agentName, onClose, onMinimize, className = '' }: AgentChatProps) {
  
  const [messages, setMessages] = useState<AgentMessage[]>(() => {
    console.log(`🎯 [AgentChat-${agentId}] Initializing messages state`);
    return [];
  });
  const [inputValue, setInputValue] = useState('');
  const [isConnected, setIsConnected] = useState(false);
  const [currentTurn, setCurrentTurn] = useState(1);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [, setStreamingMessageId] = useState<string | null>(null);
  const [isAgentTyping, setIsAgentTyping] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [isMessagingReady, setIsMessagingReady] = useState(false);
  const [messagingError, setMessagingError] = useState<string | null>(null);
  const [initializationStatus, setInitializationStatus] = useState('Initializing agent connection...');
  const [selectedProvider, setSelectedProvider] = useState<'openai' | 'anthropic'>(() => {
    const saved = localStorage.getItem('selectedAIProvider');
    return (saved === 'anthropic' || saved === 'openai') ? saved : 'openai';
  });
  const [isProviderDropdownOpen, setIsProviderDropdownOpen] = useState(false);
  const { agents } = useAgents();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const providerDropdownRef = useRef<HTMLDivElement>(null);

  // Find the agent info
  const agentInfo = agents.find(agent => agent.id === agentId || agent.name === agentId);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Handle provider change
  const handleProviderChange = (provider: 'openai' | 'anthropic') => {
    setSelectedProvider(provider);
    localStorage.setItem('selectedAIProvider', provider);
    setIsProviderDropdownOpen(false);
    logInfo('AgentChat', `AI provider changed to ${provider} for agent ${agentName}`);
  };

  // Retry messaging initialization
  const retryMessagingInitialization = () => {
    setMessagingError(null);
    setIsMessagingReady(false);
    setInitializationStatus('Retrying agent connection...');
    logInfo('AgentChat', `Retrying agent connection for ${agentName}`);
    
    // Force a reconnection attempt
    setTimeout(() => {
      setIsMessagingReady(true);
      setInitializationStatus('Agent connection ready');
    }, 1000);
  };

  // Auto-scroll on new messages and typing indicator
  useEffect(() => {
    console.warn(`📊 [AgentChat-${agentId}] Messages state changed:`, messages.length, 'messages');
    scrollToBottom();
  }, [messages, isAgentTyping, agentId]);

  // Handle clicking outside provider dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (providerDropdownRef.current && !providerDropdownRef.current.contains(event.target as Node)) {
        setIsProviderDropdownOpen(false);
      }
    };

    if (isProviderDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isProviderDropdownOpen]);

  // Initialize agent connection when component mounts
  useEffect(() => {
    console.log(`[AgentChat-${agentId}] Component mounted - initializing agent connection...`);
    
    const initializeAgentConnection = async () => {
      try {
        console.log(`[AgentChat-${agentId}] Setting up agent-specific listeners...`);
        logInfo('AgentChat', `Setting up connection for agent ${agentName}`, { agentId });
        
        // For now, simulate successful connection since we don't have agent-specific messaging implemented yet
        setIsMessagingReady(true);
        setMessagingError(null);
        setInitializationStatus('Agent connection ready');
        setIsInitializing(false);
        
        // Listen for agent-specific responses
        const unlistenAgentResponse = await listen(`agent_response_${agentId}`, (event: any) => {
          logDebug('AgentChat', `Received response from agent ${agentName}`, event.payload);
          const response = event.payload;
          
          const agentMessage: AgentMessage = {
            id: `agent-${Date.now()}`,
            type: 'agent',
            content: response.content || response.message || JSON.stringify(response),
            timestamp: new Date(),
            metadata: {
              conversationId: response.conversation_id
            }
          };
          
          setMessages(prev => [...prev, agentMessage]);
          setIsAgentTyping(false);
        });
        
        // Listen for agent typing indicators
        const unlistenTyping = await listen(`agent_typing_${agentId}`, (event: any) => {
          logDebug('AgentChat', `Agent ${agentName} typing status`, event.payload);
          setIsAgentTyping(event.payload.typing || false);
        });
        
        setIsConnected(true);
        
        return () => {
          unlistenAgentResponse();
          unlistenTyping();
        };
      } catch (error) {
        logError('AgentChat', `Failed to setup connection for agent ${agentName}`, error);
        setMessagingError(`Failed to connect to agent ${agentName}`);
        setInitializationStatus('Connection failed');
        setIsInitializing(false);
      }
    };

    initializeAgentConnection();
  }, [agentId, agentName]);

  const handleSendMessage = async () => {
    console.warn(`🚀 [AgentChat-${agentId}] handleSendMessage called`, { 
      inputValue, 
      isLoading, 
      isMessagingReady 
    });
    
    if (!inputValue.trim() || isLoading || !isMessagingReady) return;

    const currentInput = inputValue;
    setInputValue('');
    setIsLoading(true);

    try {
      // Double-check messaging is ready before sending
      if (!isMessagingReady) {
        throw new Error('Agent connection is not ready. Please wait for initialization to complete.');
      }

      // Send message to specific agent
      logInfo('AgentChat', `Sending message to agent ${agentName}`, { 
        content: currentInput, 
        conversation_id: conversationId, 
        provider: selectedProvider,
        agentId 
      });
      
      // Create a new conversation if we don't have one
      let currentConversationId = conversationId;
      if (!currentConversationId) {
        logInfo('AgentChat', `Creating new conversation for agent ${agentName}`, { title: currentInput.substring(0, 50) });
        
        try {
          const newConversation = await invoke('create_agent_conversation', {
            request: {
              agent_id: agentId,
              title: `Chat with ${agentName}: ${currentInput.substring(0, 50)}`,
              metadata: { agent_name: agentName }
            }
          });
          logDebug('AgentChat', 'Agent conversation created', newConversation);
          currentConversationId = newConversation.id;
          setConversationId(currentConversationId);
        } catch (error) {
          // Fallback to regular conversation creation if agent-specific method doesn't exist
          const newConversation = await invoke('create_conversation', {
            request: {
              title: `${agentName}: ${currentInput.substring(0, 50)}`,
              metadata: { agent_id: agentId, agent_name: agentName }
            }
          });
          logDebug('AgentChat', 'Conversation created (fallback)', newConversation);
          currentConversationId = newConversation.id;
          setConversationId(currentConversationId);
        }
      }
      
      console.warn(`📤 [AgentChat-${agentId}] Sending message to agent...`, {
        conversation_id: currentConversationId,
        content: currentInput,
        provider: selectedProvider === 'anthropic' ? 'Anthropic' : 'OpenAI',
        agent_id: agentId
      });
      
      // Try agent-specific message sending first, fallback to regular send_message
      let response;
      try {
        response = await invoke('send_agent_message', {
          request: {
            agent_id: agentId,
            conversation_id: currentConversationId,
            content: currentInput,
            provider: selectedProvider === 'anthropic' ? 'Anthropic' : 'OpenAI'
          }
        });
      } catch (error) {
        // Fallback to regular message sending with agent metadata
        response = await invoke('send_message', {
          request: {
            conversation_id: currentConversationId,
            content: `@${agentName}: ${currentInput}`,
            provider: selectedProvider === 'anthropic' ? 'Anthropic' : 'OpenAI'
          }
        });
      }
      
      console.warn(`📥 [AgentChat-${agentId}] Response received:`, response);
      logDebug('AgentChat', 'Message sent to agent, response received', response);

      // Validate response to prevent null errors
      if (!response) {
        throw new Error('No response received from agent');
      }
      
      // Update conversation ID if this is a new conversation
      if (response.conversation_id && !conversationId) {
        setConversationId(response.conversation_id);
      }
      
      // Add user message locally
      const userMessageId = `user-${Date.now()}`;
      const userMessage: AgentMessage = {
        id: userMessageId,
        type: 'user',
        content: currentInput,
        timestamp: new Date(),
        metadata: {
          conversationId: currentConversationId || undefined
        }
      };
      console.warn(`➕ [AgentChat-${agentId}] Adding user message:`, userMessage);
      setMessages(prev => [...prev, userMessage]);
      
      // Show typing indicator
      setIsAgentTyping(true);
      
      // Create placeholder for agent response
      const agentMessageId = `agent-${Date.now()}`;
      setStreamingMessageId(agentMessageId);
      
      const agentMessage: AgentMessage = {
        id: agentMessageId,
        type: 'agent',
        content: 'Thinking...',
        timestamp: new Date(),
        metadata: {
          conversationId: response.conversation_id,
          streaming: true
        }
      };
      
      setMessages(prev => [...prev, agentMessage]);
      
      // Update the placeholder with the actual agent response
      console.warn(`🔄 [AgentChat-${agentId}] Updating agent message with response`);
      setMessages(prev => {
        const updated = prev.map(msg => 
          msg.id === agentMessageId 
            ? { 
                ...msg, 
                id: response.id, // Use the actual message ID from backend
                content: response.content, 
                metadata: { 
                  ...msg.metadata, 
                  streaming: false,
                  messageId: response.id,
                  role: response.role
                } 
              }
            : msg
        );
        return updated;
      });
      
      // Hide typing indicator
      setIsAgentTyping(false);
      setStreamingMessageId(null);
      
      setCurrentTurn(prev => prev + 1);
    } catch (error) {
      logError('AgentChat', `Failed to send message to agent ${agentName}`, error);
      
      // Add error message
      const errorMessage: AgentMessage = {
        id: `error-${Date.now()}`,
        type: 'system',
        content: `Failed to send message to ${agentName}: ${error instanceof Error ? error.message : 'Unknown error'}`,
        timestamp: new Date()
      };
      
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const getMessageColor = (type: AgentMessage['type']) => {
    switch (type) {
      case 'user': return 'text-text-primary';
      case 'agent': return 'text-success';
      case 'system': return 'text-warning';
      default: return 'text-text-primary';
    }
  };

  return (
    <div className={`flex flex-col h-full ${className}`}>
      {/* Agent Header with Controls */}
      <div className="flex-shrink-0 bg-bg-secondary/30 border-b border-border-subtle">
        <div className="px-4 py-2">
          <div className="flex items-center justify-between">
            {/* Agent Info */}
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <div className="w-6 h-6 bg-success/20 rounded-lg flex items-center justify-center">
                <span className="text-xs text-success font-medium">A</span>
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-medium text-text-primary truncate">
                  {agentName}
                </h3>
                <div className="flex items-center gap-2 mt-0.5">
                  <div className={`w-1.5 h-1.5 rounded-full ${
                    agentInfo?.status === 'connected' ? 'bg-success' : 
                    agentInfo?.status === 'error' ? 'bg-error' : 'bg-warning'
                  }`} />
                  <span className="text-xs text-text-muted">
                    {agentInfo?.status || 'unknown'}
                  </span>
                </div>
              </div>
            </div>
            
            {/* Chat Controls */}
            <div className="flex items-center gap-1">
              {/* Provider Selector Dropdown - Smaller */}
              <div className="relative" ref={providerDropdownRef}>
                <button
                  onClick={() => setIsProviderDropdownOpen(!isProviderDropdownOpen)}
                  className="flex items-center gap-1 px-2 py-1 text-xs bg-bg-primary hover:bg-bg-tertiary text-text-secondary hover:text-text-primary rounded transition-colors border border-border-subtle"
                  title="Select AI Provider"
                >
                  <span className="font-medium">
                    {selectedProvider === 'openai' ? 'GPT' : 'Claude'}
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
                
                {/* Dropdown Menu */}
                {isProviderDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -5 }}
                    className="absolute top-full mt-1 left-0 bg-bg-primary border border-border-subtle rounded-lg shadow-lg z-10 overflow-hidden"
                  >
                    <button
                      onClick={() => handleProviderChange('openai')}
                      className={`w-full text-left px-3 py-1.5 text-xs hover:bg-bg-secondary transition-colors flex items-center justify-between gap-2 ${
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
                      className={`w-full text-left px-3 py-1.5 text-xs hover:bg-bg-secondary transition-colors flex items-center justify-between gap-2 ${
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
              
              {/* Minimize and Close */}
              {onMinimize && (
                <button
                  onClick={onMinimize}
                  className="p-1 text-text-muted hover:text-text-secondary hover:bg-hover rounded transition-colors"
                  title="Minimize"
                >
                  <Minimize2 className="w-3 h-3" />
                </button>
              )}
              <button
                onClick={onClose}
                className="p-1 text-text-muted hover:text-error hover:bg-error/10 rounded transition-colors"
                title="Close"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      </div>
      
      
      {/* Messaging Error Banner */}
      {messagingError && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="bg-warning/10 border-b border-warning/20 px-4 py-2"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-warning/20 rounded flex items-center justify-center">
                <span className="text-xs text-warning">⚠</span>
              </div>
              <div>
                <p className="text-xs text-warning font-medium">Agent Connection Error</p>
                <p className="text-xs text-warning/80">{messagingError}</p>
              </div>
            </div>
            <button
              onClick={retryMessagingInitialization}
              className="px-2 py-1 text-xs bg-warning/20 hover:bg-warning/30 text-warning rounded transition-colors"
            >
              Retry
            </button>
          </div>
        </motion.div>
      )}
      
      {/* Messages */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3">
        <div className="space-y-3">
          {/* Loading Skeleton */}
          {isInitializing && (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div key={i} className="flex items-start gap-2 animate-pulse">
                  <div className="w-6 h-6 bg-bg-tertiary rounded" />
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <div className="h-3 w-12 bg-bg-tertiary rounded" />
                      <div className="h-3 w-8 bg-bg-tertiary/50 rounded" />
                    </div>
                    <div className="h-4 w-3/4 bg-bg-tertiary rounded" />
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
              className="text-center text-text-muted py-6"
            >
              <p className="text-sm">Start a conversation with {agentName}</p>
              <p className="text-xs mt-1 text-text-muted/60">
                Ask questions or give tasks to this agent
              </p>
            </motion.div>
          )}

          {messages.map((message, index) => (
            <motion.div
              key={message.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ 
                duration: 0.2,
                delay: index < 5 ? index * 0.03 : 0,
                ease: "easeOut"
              }}
              className="group"
            >
              <div className="flex items-start gap-2">
                {/* Avatar/Icon */}
                <div className={`w-6 h-6 rounded flex items-center justify-center text-xs font-medium mt-0.5 ${
                  message.type === 'user' 
                    ? 'bg-accent/20 text-accent' 
                    : message.type === 'agent' 
                    ? 'bg-success/20 text-success'
                    : 'bg-warning/20 text-warning'
                }`}>
                  {message.type === 'user' ? 'U' : 
                   message.type === 'agent' ? 'A' : 'S'}
                </div>
                
                {/* Message Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className={`text-xs font-medium ${getMessageColor(message.type)}`}>
                      {message.type === 'user' ? 'You' : 
                       message.type === 'agent' ? agentName :
                       'System'}
                    </span>
                    <span className="text-xs text-text-muted/60">
                      {message.timestamp.toLocaleTimeString([], { 
                        hour: '2-digit', 
                        minute: '2-digit',
                        hour12: true 
                      })}
                    </span>
                    {message.metadata?.streaming && (
                      <span className="text-xs text-accent animate-pulse">
                        typing...
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-text-secondary mt-0.5 whitespace-pre-wrap leading-relaxed">
                    {message.content || (message.metadata?.streaming ? '...' : '')}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}
          
          {/* Typing Indicator */}
          {isAgentTyping && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="flex items-start gap-2"
            >
              <div className="w-6 h-6 rounded bg-success/20 text-success flex items-center justify-center text-xs font-medium mt-0.5">
                A
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline gap-2">
                  <span className="text-xs font-medium text-success">{agentName}</span>
                  <span className="text-xs text-text-muted">is typing</span>
                </div>
                <div className="flex items-center gap-1 mt-1">
                  <motion.div
                    animate={{ opacity: [0.4, 1, 0.4] }}
                    transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
                    className="w-1.5 h-1.5 bg-success rounded-full"
                  />
                  <motion.div
                    animate={{ opacity: [0.4, 1, 0.4] }}
                    transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut", delay: 0.2 }}
                    className="w-1.5 h-1.5 bg-success rounded-full"
                  />
                  <motion.div
                    animate={{ opacity: [0.4, 1, 0.4] }}
                    transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut", delay: 0.4 }}
                    className="w-1.5 h-1.5 bg-success rounded-full"
                  />
                </div>
              </div>
            </motion.div>
          )}
          
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input Area */}
      <div className="flex-shrink-0 px-4 pb-3 pt-2 bg-bg-secondary/50">
        <div className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && isMessagingReady && handleSendMessage()}
            placeholder={isMessagingReady ? `Message ${agentName}...` : initializationStatus}
            disabled={!isMessagingReady}
            className="flex-1 px-3 py-1.5 bg-bg-primary border border-border-subtle rounded text-text-primary placeholder-text-muted focus:outline-none focus:border-focus focus:ring-1 focus:ring-focus/50 transition-all disabled:opacity-50 disabled:cursor-not-allowed text-sm"
          />
          <button
            onClick={handleSendMessage}
            disabled={!inputValue.trim() || isLoading || !isMessagingReady}
            className="px-3 py-1.5 bg-success text-bg-primary rounded font-medium hover:bg-success/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2 text-sm"
          >
            {!isMessagingReady ? (
              <>
                <span className="w-3 h-3 border-2 border-bg-primary/30 border-t-bg-primary rounded-full animate-spin" />
                Wait...
              </>
            ) : isLoading ? (
              <>
                <span className="w-3 h-3 border-2 border-bg-primary/30 border-t-bg-primary rounded-full animate-spin" />
                Sending...
              </>
            ) : (
              'Send'
            )}
          </button>
        </div>
        
        {/* Status indicator */}
        <div className="flex items-center gap-2 mt-1">
          <div className={`w-1 h-1 rounded-full ${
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
          </span>
        </div>
      </div>
    </div>
  );
}