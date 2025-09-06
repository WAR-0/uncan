import React, { useState, useRef, useCallback, useMemo } from 'react';
import { ChevronDown, ChevronRight, Users, Clock, MessageSquare, Zap } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// Types matching the Rust backend structure
export interface AgentMessage {
  id?: string;
  from_agent: string;
  to_agent: string;
  message_type: 'greeting' | 'question' | 'response' | 'task' | 'delegation';
  content: string;
  conversation_id: string;
  timestamp: string | Date;
  metadata?: {
    priority?: 'high' | 'medium' | 'low';
    confidence?: number;
  };
}

export interface ThreadBranch {
  id: string;
  messages: AgentMessage[];
  participants: string[];
  type: 'parallel' | 'sequential';
}

export interface AgentThread {
  id: string;
  query: string;
  startTime: number;
  endTime?: number;
  participants: string[];
  messages: AgentMessage[];
  branches: ThreadBranch[];
  summary?: string;
  isActive?: boolean;
}

// Agent color mapping matching the design spec
const AGENT_COLORS = {
  director: '#89dceb',
  alice: '#f38ba8',
  bob: '#a6e3a1',
  charlie: '#cba6f7',
  dana: '#f9e2af',
  user: '#cdd6f4'
} as const;

// Agent details
const AGENT_INFO = {
  director: { name: 'Director', role: 'Orchestrator', icon: '🎯' },
  alice: { name: 'Alice', role: 'UX/Frontend', icon: '🎨' },
  bob: { name: 'Bob', role: 'Backend/Analytics', icon: '⚙️' },
  charlie: { name: 'Charlie', role: 'Creative/Innovation', icon: '✨' },
  dana: { name: 'Dana', role: 'DevOps/Practical', icon: '🔧' }
} as const;

// Memoized message component for performance
const MessageBubble = React.memo<{ 
  message: AgentMessage; 
  isExpanded: boolean;
  isVirtualized?: boolean;
}>(({ message, isExpanded, isVirtualized = false }) => {
  const agentInfo = AGENT_INFO[message.from_agent as keyof typeof AGENT_INFO] || { 
    name: message.from_agent, 
    role: 'Unknown', 
    icon: '?' 
  };
  const color = AGENT_COLORS[message.from_agent as keyof typeof AGENT_COLORS] || '#888';
  
  const timestamp = typeof message.timestamp === 'string' 
    ? new Date(message.timestamp) 
    : message.timestamp;
  
  return (
    <motion.div 
      className={`flex items-start gap-3 mb-3 transition-opacity duration-300`}
      initial={!isVirtualized ? { opacity: 0, y: 10 } : false}
      animate={!isVirtualized ? { opacity: isExpanded ? 1 : 0, y: 0 } : false}
      transition={{ duration: 0.2 }}
    >
      <div 
        className="w-8 h-8 rounded-md flex items-center justify-center text-sm font-bold shadow-sm flex-shrink-0"
        style={{ backgroundColor: color + '33', color }}
      >
        {agentInfo.icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2 mb-1 flex-wrap">
          <span className="font-medium text-sm" style={{ color }}>
            {agentInfo.name}
          </span>
          <span className="text-xs text-gray-500">
            {message.to_agent === 'all' ? 'to everyone' : `to ${AGENT_INFO[message.to_agent as keyof typeof AGENT_INFO]?.name || message.to_agent}`}
          </span>
          <span className="text-xs text-gray-400">
            {timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </span>
          {message.metadata?.priority && (
            <span className={`text-xs px-2 py-0.5 rounded ${
              message.metadata.priority === 'high' ? 'bg-red-100 text-red-700' :
              message.metadata.priority === 'medium' ? 'bg-yellow-100 text-yellow-700' :
              'bg-gray-100 text-gray-700'
            }`}>
              {message.metadata.priority}
            </span>
          )}
        </div>
        <p className="text-sm text-gray-700 leading-relaxed break-words">{message.content}</p>
      </div>
    </motion.div>
  );
}, (prevProps, nextProps) => {
  return prevProps.message.content === nextProps.message.content &&
         prevProps.message.id === nextProps.message.id &&
         prevProps.isExpanded === nextProps.isExpanded;
});

MessageBubble.displayName = 'MessageBubble';

// Virtual scrolling hook for performance
const useVirtualScroll = <T,>(
  items: T[],
  itemHeight: number,
  containerHeight: number,
  overscan = 3
) => {
  const [scrollTop, setScrollTop] = useState(0);
  
  const startIndex = Math.floor(scrollTop / itemHeight);
  const endIndex = Math.ceil((scrollTop + containerHeight) / itemHeight);
  
  const visibleStart = Math.max(0, startIndex - overscan);
  const visibleEnd = Math.min(items.length, endIndex + overscan);
  
  const visibleItems = items.slice(visibleStart, visibleEnd);
  const totalHeight = items.length * itemHeight;
  const offsetY = visibleStart * itemHeight;
  
  return {
    visibleItems,
    totalHeight,
    offsetY,
    handleScroll: (e: React.UIEvent<HTMLDivElement>) => setScrollTop(e.currentTarget.scrollTop),
    startIndex: visibleStart,
  };
};

// Individual thread component
const ThreadItem: React.FC<{ 
  thread: AgentThread;
  onToggle: (threadId: string) => void;
  isExpanded: boolean;
}> = ({ thread, onToggle, isExpanded }) => {
  const duration = thread.endTime 
    ? ((thread.endTime - thread.startTime) / 1000).toFixed(1)
    : 'active';
  
  // Virtual scrolling for messages
  const messageContainerHeight = 400;
  const messageItemHeight = 80;
  const {
    visibleItems: visibleMessages,
    totalHeight,
    offsetY,
    handleScroll,
    startIndex
  } = useVirtualScroll(
    thread.messages,
    messageItemHeight,
    messageContainerHeight,
    5
  );
  
  const shouldUseVirtualScroll = thread.messages.length > 20;
  
  return (
    <motion.div 
      className="bg-white rounded-lg border border-gray-200 shadow-sm hover:shadow-md transition-all duration-200"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
    >
      <button
        onClick={() => onToggle(thread.id)}
        className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-gray-50 transition-colors"
        aria-expanded={isExpanded}
        aria-controls={`thread-content-${thread.id}`}
      >
        <div className="flex items-center gap-3">
          {isExpanded ? <ChevronDown className="w-4 h-4 text-gray-500" /> : <ChevronRight className="w-4 h-4 text-gray-500" />}
          {thread.isActive ? (
            <motion.div
              animate={{ scale: [1, 1.2, 1] }}
              transition={{ repeat: Infinity, duration: 2 }}
            >
              <Zap className="w-4 h-4 text-yellow-500" />
            </motion.div>
          ) : (
            <Zap className="w-4 h-4 text-gray-400" />
          )}
          <span className="font-medium text-gray-900">Agent Discussion</span>
        </div>
        <div className="flex items-center gap-4 text-xs text-gray-500">
          <span className="flex items-center gap-1">
            <Users className="w-3 h-3" />
            {thread.participants.length} agents
          </span>
          <span className="flex items-center gap-1">
            <MessageSquare className="w-3 h-3" />
            {thread.messages.length} messages
          </span>
          <span className="flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {duration}{thread.isActive ? '' : 's'}
          </span>
        </div>
      </button>
      
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            id={`thread-content-${thread.id}`}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            className="overflow-hidden"
          >
            <div className="px-4 py-3 border-t border-gray-100">
              <div className="mb-3">
                <div className="flex gap-2 flex-wrap">
                  {thread.participants.map(participant => {
                    const info = AGENT_INFO[participant as keyof typeof AGENT_INFO];
                    const color = AGENT_COLORS[participant as keyof typeof AGENT_COLORS];
                    if (!info || !color) return null;
                    
                    return (
                      <motion.div 
                        key={participant}
                        className="px-2 py-1 rounded-md text-xs font-medium"
                        style={{ backgroundColor: color + '20', color }}
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ delay: 0.1 }}
                      >
                        {info.icon} {info.name}
                      </motion.div>
                    );
                  })}
                </div>
              </div>
              
              {shouldUseVirtualScroll ? (
                <div 
                  className="space-y-1 overflow-y-auto"
                  style={{ height: messageContainerHeight }}
                  onScroll={handleScroll}
                >
                  <div style={{ height: totalHeight, position: 'relative' }}>
                    <div style={{ transform: `translateY(${offsetY}px)` }}>
                      {visibleMessages.map((message, index) => (
                        <MessageBubble 
                          key={message.id || `${message.conversation_id}-${startIndex + index}`}
                          message={message} 
                          isExpanded={true}
                          isVirtualized={true}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-1 max-h-96 overflow-y-auto">
                  {thread.messages.map((message, index) => (
                    <MessageBubble 
                      key={message.id || `${message.conversation_id}-${index}`}
                      message={message} 
                      isExpanded={isExpanded}
                    />
                  ))}
                </div>
              )}
              
              {thread.summary && (
                <motion.div 
                  className="mt-4 p-3 bg-blue-50 rounded-md border border-blue-200"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.3 }}
                >
                  <p className="text-sm text-blue-800">
                    <strong>Summary:</strong> {thread.summary}
                  </p>
                </motion.div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

// Main ThreadView component
export const ThreadView: React.FC<{
  threads: AgentThread[];
  className?: string;
  maxHeight?: string;
  onThreadExpand?: (threadId: string) => void;
}> = ({ threads, className = '', maxHeight = '600px', onThreadExpand }) => {
  const [expandedThreads, setExpandedThreads] = useState<Set<string>>(new Set());
  
  const handleToggle = useCallback((threadId: string) => {
    setExpandedThreads(prev => {
      const next = new Set(prev);
      if (next.has(threadId)) {
        next.delete(threadId);
      } else {
        next.add(threadId);
      }
      onThreadExpand?.(threadId);
      return next;
    });
  }, [onThreadExpand]);
  
  // Memoize sorted threads
  const sortedThreads = useMemo(() => {
    return [...threads].sort((a, b) => {
      // Active threads first
      if (a.isActive && !b.isActive) return -1;
      if (!a.isActive && b.isActive) return 1;
      // Then by start time (newest first)
      return b.startTime - a.startTime;
    });
  }, [threads]);
  
  if (threads.length === 0) {
    return null;
  }
  
  return (
    <div 
      className={`thread-view space-y-4 ${className}`}
      style={{ maxHeight, overflowY: 'auto' }}
    >
      <AnimatePresence>
        {sortedThreads.map(thread => (
          <ThreadItem
            key={thread.id}
            thread={thread}
            onToggle={handleToggle}
            isExpanded={expandedThreads.has(thread.id)}
          />
        ))}
      </AnimatePresence>
    </div>
  );
};

export default ThreadView;