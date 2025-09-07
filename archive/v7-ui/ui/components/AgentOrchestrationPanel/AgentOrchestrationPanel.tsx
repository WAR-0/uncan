import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { listen } from '@/utils/tauriApi';
import { useAgents } from '@/store/agents';
import { SwarmControls } from '@/components/SwarmControls';
import { AlertCircle, Clock, XCircle } from 'lucide-react';

interface AgentStatus {
  id: string;
  name: string;
  status: 'idle' | 'assigned' | 'working' | 'completed' | 'blocked';
  currentTask?: string;
  progress?: number;
  turn?: number;
  lastUpdate: Date;
  location: string; // worktree location
}

interface DelegationFlow {
  id: string;
  from: string;
  to: string;
  task: string;
  status: 'pending' | 'active' | 'completed' | 'failed';
  turn: number;
  timestamp: Date;
  estimatedTime?: string;
  priority: 'high' | 'medium' | 'low';
}

interface AgentOrchestrationPanelProps {
  className?: string;
}

export function AgentOrchestrationPanel({ className = '' }: AgentOrchestrationPanelProps) {
  // Use real agent data instead of fake hardcoded data
  const { agents: realAgents, error: agentError, isLoading, retryConnection, updateAgent } = useAgents();
  
  // Swarm visualization state - simplified config for controls
  const [swarmConfig, setSwarmConfig] = useState({
    movement: { maxSpeed: 5, maxForce: 0.5 },
    behavior: { separationWeight: 1.5, alignmentWeight: 1.0, cohesionWeight: 1.0 },
    visual: { trailLength: 20, glowIntensity: 0.5 }
  });
  const [isSwarmVisible, setIsSwarmVisible] = useState(true);
  
  // Convert real agent data to display format
  const agents = realAgents.map(agent => ({
    id: agent.id,
    name: agent.name,
    status: agent.status === 'connected' ? 'working' as const :
            agent.status === 'error' ? 'blocked' as const : 'idle' as const,
    currentTask: agent.error_message || (agent.status === 'connected' ? 'Ready for tasks' : 'Disconnected'),
    location: agent.worktree || 'Unknown location',
    lastUpdate: agent.last_seen ? new Date(agent.last_seen) : new Date(),
    error_message: agent.error_message
  }));

  const [delegations, setDelegations] = useState<DelegationFlow[]>([
    {
      id: 'turn-2-uf',
      from: 'Director',
      to: 'UI-Frontend',
      task: 'Create Director chat and orchestration interface',
      status: 'active',
      turn: 2,
      priority: 'high',
      timestamp: new Date(),
      estimatedTime: '30 min'
    }
  ]);

  const [currentTurn, setCurrentTurn] = useState(2);

  // Listen for real-time updates
  useEffect(() => {
    const setupOrchestrationListeners = async () => {
      try {
        
        // Listen for agent status updates
        const unlistenStatus = await listen('agent_status_update', (event: any) => {
          const update = event.payload;
          
          updateAgent(update.agent, {
            status: update.state === 'active' ? 'connected' : update.state === 'blocked' ? 'error' : 'disconnected',
            currentTask: update.message || update.task,
            progress: update.progress,
            turn: update.turn
          });
        });
        
        // Listen for delegation updates
        const unlistenDelegation = await listen('delegation_update', (event: any) => {
          const delegation = event.payload;
          
          const newDelegation: DelegationFlow = {
            id: `delegation-${Date.now()}`,
            from: delegation.from || 'Director',
            to: delegation.to || delegation.agents?.[0] || 'Unknown',
            task: delegation.tasks?.join('; ') || delegation.description || 'Task delegated',
            status: 'active',
            turn: delegation.turn || currentTurn,
            priority: delegation.priority || 'medium',
            timestamp: new Date(),
            estimatedTime: delegation.estimatedTime
          };
          
          setDelegations(prev => [...prev, newDelegation]);
          
          // Update agent status to assigned
          if (delegation.agents) {
            delegation.agents.forEach((agentId: string) => {
              updateAgent(agentId, {
                status: 'connected',
                currentTask: delegation.tasks?.[0] || 'New task assigned'
              });
            });
          }
        });
        
        // Listen for turn updates
        const unlistenTurn = await listen('turn_update', (event: any) => {
          setCurrentTurn(event.payload.turn || currentTurn + 1);
        });
        
        // Listen for delegation completion
        const unlistenComplete = await listen('delegation_complete', (event: any) => {
          const { delegationId, agentId } = event.payload;
          
          setDelegations(prev => {
            return prev.map(del => {
              if (del.id === delegationId || del.to === agentId) {
                return { ...del, status: 'completed' };
              }
              return del;
            });
          });
          
          // Update agent status
          updateAgent(agentId, {
            status: 'connected',
            progress: 100
          });
        });
        
        return () => {
          unlistenStatus();
          unlistenDelegation();
          unlistenTurn();
          unlistenComplete();
        };
      } catch (error) {
      }
    };

    setupOrchestrationListeners();
  }, [currentTurn]);

  const getStatusColor = (status: AgentStatus['status']) => {
    switch (status) {
      case 'idle': return 'bg-gray-500';
      case 'assigned': return 'bg-yellow-500 animate-pulse';
      case 'working': return 'bg-blue-500 animate-pulse';
      case 'completed': return 'bg-green-500';
      case 'blocked': return 'bg-red-500 animate-pulse';
      default: return 'bg-gray-500';
    }
  };

  const getStatusIcon = (status: AgentStatus['status']) => {
    switch (status) {
      case 'idle': return '⏸️';
      case 'assigned': return '📋';
      case 'working': return '⚙️';
      case 'completed': return '✅';
      case 'blocked': return '🚫';
      default: return '❓';
    }
  };

  const getAgentIcon = (agentId: string) => {
    switch (agentId) {
      case 'D': return '🎯';
      case 'AS': return '🤖';
      case 'TC': return '💻';
      case 'UF': return '🎨';
      case 'CB': return '🌉';
      case 'IN': return '🔗';
      default: return '👤';
    }
  };

  const getDelegationStatusColor = (status: DelegationFlow['status']) => {
    switch (status) {
      case 'pending': return 'border-yellow-500 bg-yellow-500/10';
      case 'active': return 'border-blue-500 bg-blue-500/10';
      case 'completed': return 'border-green-500 bg-green-500/10';
      case 'failed': return 'border-red-500 bg-red-500/10';
      default: return 'border-gray-500 bg-gray-500/10';
    }
  };

  const getPriorityColor = (priority: DelegationFlow['priority']) => {
    switch (priority) {
      case 'high': return 'text-red-400';
      case 'medium': return 'text-yellow-400';
      case 'low': return 'text-gray-400';
      default: return 'text-gray-400';
    }
  };

  return (
    <div className={`flex flex-col h-full bg-bg-secondary border border-border rounded-lg ${className}`}>
      {/* Header */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="text-2xl">🔗</div>
            <div>
              <h2 className="text-lg font-semibold text-text-primary">Agent Orchestration</h2>
              <p className="text-sm text-text-muted">Real-time development team status</p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-sm font-medium text-text-primary">Turn {currentTurn}</div>
            <div className="text-xs text-text-muted">{agents.filter(a => a.status === 'working').length} active</div>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* Swarm Controls */}
        <div className="p-4 border-b border-border">
          <SwarmControls
            config={swarmConfig}
            onConfigChange={setSwarmConfig}
            onVisibilityToggle={() => setIsSwarmVisible(!isSwarmVisible)}
            isVisible={isSwarmVisible}
          />
        </div>
        
        {/* Agent Status Grid */}
        <div className="p-4 border-b border-border">
          <h3 className="text-sm font-medium text-text-primary mb-3">Agent Status</h3>
          {agentError ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <XCircle className="w-8 h-8 text-red-400 mb-2" />
              <div className="text-sm text-red-400 mb-2">Agent Connection Failed</div>
              <div className="text-xs text-text-muted mb-4">{agentError}</div>
              <button 
                onClick={retryConnection}
                className="px-3 py-1 bg-red-500/20 text-red-400 text-xs rounded hover:bg-red-500/30 transition-colors"
              >
                Retry Connection
              </button>
            </div>
          ) : isLoading ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Clock className="w-6 h-6 text-text-muted mb-2 animate-spin" />
              <div className="text-sm text-text-muted">Loading agents...</div>
            </div>
          ) : agents.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <AlertCircle className="w-8 h-8 text-warning mb-2" />
              <div className="text-sm text-warning mb-2">No Agents Found</div>
              <div className="text-xs text-text-muted mb-4">
                No agents are currently running. Start the agent system to see agents here.
              </div>
              <button 
                onClick={retryConnection}
                className="px-3 py-1 bg-warning/20 text-warning text-xs rounded hover:bg-warning/30 transition-colors"
              >
                Check Again
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {agents.map((agent) => (
              <motion.div
                key={agent.id}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-3 bg-bg-tertiary rounded-lg border border-border"
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{getAgentIcon(agent.id)}</span>
                    <span className="font-medium text-text-primary text-sm">{agent.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs">{getStatusIcon(agent.status)}</span>
                    <div className={`w-2 h-2 rounded-full ${getStatusColor(agent.status)}`} />
                  </div>
                </div>
                
                <div className="text-xs text-text-muted mb-1">
                  📁 {agent.location}
                </div>
                
                {agent.currentTask && (
                  <div className="text-xs text-text-primary mb-2">
                    {agent.currentTask}
                  </div>
                )}
                
                {(agent as any).error_message && (
                  <div className="mb-2 p-2 bg-red-500/10 border border-red-500/20 rounded text-xs">
                    <div className="flex items-center gap-1 text-red-400 mb-1">
                      <AlertCircle className="w-3 h-3" />
                      <span>Error</span>
                    </div>
                    <div className="text-red-300">{(agent as any).error_message}</div>
                  </div>
                )}
                
                <div className="flex justify-between items-center text-xs text-text-muted">
                  <span className="capitalize">{agent.status}</span>
                </div>
              </motion.div>
              ))}
            </div>
          )}
        </div>

        {/* Active Delegations */}
        <div className="p-4">
          <h3 className="text-sm font-medium text-text-primary mb-3">Active Delegations</h3>
          <div className="space-y-3">
            <AnimatePresence>
              {delegations.map((delegation) => (
                <motion.div
                  key={delegation.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className={`p-3 rounded-lg border-l-4 ${getDelegationStatusColor(delegation.status)}`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-text-primary">
                        {delegation.from} → {delegation.to}
                      </span>
                      <span className={`text-xs font-medium ${getPriorityColor(delegation.priority)}`}>
                        {delegation.priority.toUpperCase()}
                      </span>
                    </div>
                    <div className="text-xs text-text-muted">
                      Turn {delegation.turn}
                    </div>
                  </div>
                  
                  <div className="text-sm text-text-primary mb-2">
                    {delegation.task}
                  </div>
                  
                  <div className="flex justify-between items-center text-xs text-text-muted">
                    <span className="capitalize">{delegation.status}</span>
                    <div className="flex gap-2">
                      {delegation.estimatedTime && (
                        <span>⏱️ {delegation.estimatedTime}</span>
                      )}
                      <span>{delegation.timestamp.toLocaleTimeString()}</span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}