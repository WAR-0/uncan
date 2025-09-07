import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { invoke, listen } from '@/utils/tauriApi';

interface AgentThreadViewerProps {
  className?: string;
}

interface AgentThreadData {
  [key: string]: any;
}

interface AgentInfo {
  id: string;
  name: string;
  worktree: string;
  status: 'connected' | 'error' | 'loading';
  lastUpdate: Date;
}

export function AgentThreadViewer({ className = '' }: AgentThreadViewerProps) {
  const [selectedAgent, setSelectedAgent] = useState<string>('UF');
  const [threadData, setThreadData] = useState<{ [agentId: string]: AgentThreadData }>({});
  const [agents, setAgents] = useState<AgentInfo[]>([
    {
      id: 'UF',
      name: 'UI-Frontend',
      worktree: '/Users/aaronlax/Projects/uncan-ai/uncan-ai/worktrees/ui-frontend',
      status: 'loading',
      lastUpdate: new Date()
    },
    {
      id: 'AS',
      name: 'Agent-System',
      worktree: '/Users/aaronlax/Projects/uncan-ai/uncan-ai/worktrees/agent-system',
      status: 'loading',
      lastUpdate: new Date()
    },
    {
      id: 'TC',
      name: 'Terminal-Core',
      worktree: '/Users/aaronlax/Projects/uncan-ai/uncan-ai/worktrees/terminal-core',
      status: 'loading',
      lastUpdate: new Date()
    },
    {
      id: 'CB',
      name: 'Context-Bridge',
      worktree: '/Users/aaronlax/Projects/uncan-ai/uncan-ai/worktrees/context-bridge',
      status: 'loading',
      lastUpdate: new Date()
    },
    {
      id: 'IN',
      name: 'Integration',
      worktree: '/Users/aaronlax/Projects/uncan-ai/uncan-ai/worktrees/integration',
      status: 'loading',
      lastUpdate: new Date()
    }
  ]);

  // Load AGENT_THREAD.json data for all agents
  useEffect(() => {
    const loadThreadData = async () => {
      
      const newThreadData: { [agentId: string]: AgentThreadData } = {};
      const updatedAgents = [...agents];
      
      for (const agent of updatedAgents) {
        try {
          // Read AGENT_THREAD.json from each worktree
          
          const result = await invoke('read_file', {
            path: `${agent.worktree}/AGENT_THREAD.json`
          });
          
          if (result) {
            const threadJson = JSON.parse(result);
            
            // Extract agent-specific data
            const agentData: AgentThreadData = {};
            
            // Look for turns where this agent is involved
            Object.entries(threadJson).forEach(([key, value]) => {
              if (key === 'v' || key === 'a' || key === 's') {
                // Skip metadata
                return;
              }
              
              // Check if this turn involves the agent
              if (Array.isArray(value)) {
                const relevantDelegations = value.filter((del: any) => del.t === agent.id);
                if (relevantDelegations.length > 0) {
                  agentData[key] = relevantDelegations;
                }
              } else if (typeof value === 'object' && value !== null && 'f' in value && (value as any).f === agent.id) {
                // This is a response from this agent
                agentData[key] = value;
              }
            });
            
            newThreadData[agent.id] = agentData;
            agent.status = 'connected';
            agent.lastUpdate = new Date();
            
          } else {
            agent.status = 'error';
            newThreadData[agent.id] = { error: 'AGENT_THREAD.json not found' };
          }
        } catch (error) {
          agent.status = 'error';
          newThreadData[agent.id] = { error: error instanceof Error ? error.message : 'Failed to read file' };
        }
      }
      
      setThreadData(newThreadData);
      setAgents(updatedAgents);
    };

    // Initial load
    loadThreadData();
    
    // Set up periodic refresh
    const interval = setInterval(loadThreadData, 3000);
    
    // Also listen for agent_thread_updated events
    let unlistenPromise: Promise<() => void> | null = null;
    
    const setupListener = async () => {
      try {
        const unlisten = await listen('agent_thread_updated', () => {
          loadThreadData(); // Reload on update
        });
        return unlisten;
      } catch (error) {
      }
    };
    
    unlistenPromise = setupListener() as Promise<() => void>;
    
    return () => {
      clearInterval(interval);
      if (unlistenPromise) {
        unlistenPromise.then(unlisten => unlisten && unlisten());
      }
    };
  }, []);

  const getAgentIcon = (agentId: string) => {
    switch (agentId) {
      case 'UF': return '🎨';
      case 'AS': return '🤖';
      case 'TC': return '💻';
      case 'CB': return '🌉';
      case 'IN': return '🔗';
      default: return '👤';
    }
  };

  const getStatusColor = (status: AgentInfo['status']) => {
    switch (status) {
      case 'connected': return 'bg-green-500';
      case 'error': return 'bg-red-500';
      case 'loading': return 'bg-yellow-500 animate-pulse';
      default: return 'bg-gray-500';
    }
  };

  const formatTurnData = (turnKey: string, turnData: any) => {
    if (turnKey === 'v' || turnKey === 'a' || turnKey === 's') {
      return null; // Skip metadata
    }

    if (turnKey.endsWith('r')) {
      // Agent response
      return (
        <div className="mb-3 p-3 bg-green-500/10 border-l-4 border-green-500 rounded">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-sm font-medium text-green-400">Response {turnKey}</span>
            <span className={`px-2 py-1 rounded text-xs ${
              turnData.s === 'R' ? 'bg-green-500/20 text-green-400' :
              turnData.s === 'W' ? 'bg-blue-500/20 text-blue-400' :
              turnData.s === 'A' ? 'bg-yellow-500/20 text-yellow-400' :
              turnData.s === 'B' ? 'bg-red-500/20 text-red-400' :
              'bg-gray-500/20 text-gray-400'
            }`}>
              {turnData.s === 'R' ? 'Ready' :
               turnData.s === 'W' ? 'Working' :
               turnData.s === 'A' ? 'Assigned' :
               turnData.s === 'B' ? 'Blocked' : turnData.s}
            </span>
            {turnData.c && (
              <span className="px-2 py-1 bg-purple-500/20 text-purple-400 rounded text-xs">
                Commit: {turnData.c}
              </span>
            )}
          </div>
          
          {turnData.d && Array.isArray(turnData.d) && (
            <div className="space-y-1">
              {turnData.d.map((item: string, index: number) => (
                <div key={index} className="text-sm text-text-primary">
                  {item.startsWith('✅') ? (
                    <span className="text-green-400">{item}</span>
                  ) : item.startsWith('❌') ? (
                    <span className="text-red-400">{item}</span>
                  ) : item.startsWith('⚠️') ? (
                    <span className="text-yellow-400">{item}</span>
                  ) : (
                    <span>{item}</span>
                  )}
                </div>
              ))}
            </div>
          )}
          
          {turnData.x && Array.isArray(turnData.x) && (
            <div className="mt-2 text-xs text-text-muted">
              <div className="font-medium mb-1">Outputs:</div>
              {turnData.x.map((output: string, index: number) => (
                <div key={index}>• {output}</div>
              ))}
            </div>
          )}
        </div>
      );
    } else if (turnKey.match(/^\d+$/)) {
      // Delegation from Director
      return (
        <div className="mb-3 p-3 bg-blue-500/10 border-l-4 border-blue-500 rounded">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-sm font-medium text-blue-400">Turn {turnKey} Delegation</span>
            {Array.isArray(turnData) && turnData[0]?.priority && (
              <span className={`px-2 py-1 rounded text-xs ${
                turnData[0].priority === 'HIGH' ? 'bg-red-500/20 text-red-400' :
                turnData[0].priority === 'MEDIUM' ? 'bg-yellow-500/20 text-yellow-400' :
                'bg-gray-500/20 text-gray-400'
              }`}>
                {turnData[0].priority}
              </span>
            )}
          </div>
          
          {Array.isArray(turnData) && turnData.map((delegation: any, index: number) => (
            <div key={index} className="mb-2">
              <div className="text-sm text-text-primary mb-1">
                <span className="text-purple-400">{delegation.f || 'Director'}</span>
                <span className="text-text-muted"> → </span>
                <span className="text-cyan-400">{delegation.t}</span>
              </div>
              
              {delegation.k && Array.isArray(delegation.k) && (
                <div className="mb-2">
                  <div className="text-xs text-text-muted mb-1">Tasks:</div>
                  {delegation.k.map((task: string, taskIndex: number) => (
                    <div key={taskIndex} className="text-sm text-text-primary">• {task}</div>
                  ))}
                </div>
              )}
              
              {delegation.x && Array.isArray(delegation.x) && (
                <div className="text-xs text-text-muted">
                  <div className="font-medium mb-1">Expected Outputs:</div>
                  {delegation.x.map((output: string, outputIndex: number) => (
                    <div key={outputIndex}>• {output}</div>
                  ))}
                </div>
              )}
              
              {delegation.context && (
                <div className="mt-2 text-xs text-text-muted">
                  <div className="font-medium">Context:</div>
                  <div>{delegation.context}</div>
                </div>
              )}
            </div>
          ))}
        </div>
      );
    }

    return null;
  };

  const selectedData = threadData[selectedAgent] || {};
  const selectedAgentInfo = agents.find(a => a.id === selectedAgent);

  return (
    <div className={`flex flex-col h-full bg-bg-secondary border border-border rounded-lg ${className}`}>
      {/* Header */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center gap-3 mb-3">
          <div className="text-2xl">📋</div>
          <div>
            <h2 className="text-lg font-semibold text-text-primary">Agent Thread Viewer</h2>
            <p className="text-sm text-text-muted">Live AGENT_THREAD.json updates</p>
          </div>
        </div>
        
        {/* Agent Tabs */}
        <div className="flex gap-1 overflow-x-auto">
          {agents.map((agent) => (
            <button
              key={agent.id}
              onClick={() => setSelectedAgent(agent.id)}
              className={`flex items-center gap-2 px-3 py-2 rounded text-sm transition-colors whitespace-nowrap ${
                selectedAgent === agent.id
                  ? 'bg-accent text-bg-primary'
                  : 'bg-bg-tertiary text-text-muted hover:text-text-primary'
              }`}
            >
              <span>{getAgentIcon(agent.id)}</span>
              <span>{agent.name}</span>
              <div className={`w-2 h-2 rounded-full ${getStatusColor(agent.status)}`} />
            </button>
          ))}
        </div>
      </div>

      {/* Thread Data */}
      <div className="flex-1 overflow-y-auto p-4">
        {selectedAgentInfo?.status === 'loading' ? (
          <div className="text-center py-8">
            <div className="text-yellow-400 mb-2">⏳ Loading {selectedAgentInfo.name}...</div>
            <div className="text-sm text-text-muted">Reading AGENT_THREAD.json</div>
          </div>
        ) : selectedAgentInfo?.status === 'error' ? (
          <div className="text-center py-8">
            <div className="text-red-400 mb-2">❌ Failed to load {selectedAgentInfo.name}</div>
            <div className="text-sm text-text-muted">Could not read AGENT_THREAD.json</div>
            {selectedData.error && (
              <div className="mt-2 text-xs text-red-300 bg-red-500/10 p-2 rounded">
                {selectedData.error}
              </div>
            )}
          </div>
        ) : Object.keys(selectedData).length === 0 ? (
          <div className="text-center py-8">
            <div className="text-gray-400 mb-2">📄 No thread data</div>
            <div className="text-sm text-text-muted">AGENT_THREAD.json is empty or not found</div>
          </div>
        ) : (
          <div className="space-y-3">
            <AnimatePresence>
              {Object.entries(selectedData)
                .sort(([a], [b]) => {
                  // Sort by turn number, with responses after delegations
                  const aNum = parseInt(a.replace('r', '')) || 999;
                  const bNum = parseInt(b.replace('r', '')) || 999;
                  if (aNum === bNum) {
                    return a.includes('r') ? 1 : -1;
                  }
                  return aNum - bNum;
                })
                .map(([key, value]) => {
                  const formattedData = formatTurnData(key, value);
                  if (!formattedData) return null;
                  
                  return (
                    <motion.div
                      key={key}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -20 }}
                    >
                      {formattedData}
                    </motion.div>
                  );
                })
                .filter(Boolean)}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-border bg-bg-tertiary text-xs text-text-muted">
        <div className="flex justify-between items-center">
          <span>Auto-refresh: 3s</span>
          <span>{selectedAgentInfo?.lastUpdate.toLocaleTimeString()}</span>
        </div>
      </div>
    </div>
  );
}