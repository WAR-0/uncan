import { useEffect, useState, useRef, useMemo } from 'react';
import { SwarmVisualizationR3F } from '@/components/SwarmVisualization/SwarmVisualizationR3F';
import { AgentThreadViewer } from '@/components/AgentThreadViewer';
import { AgentOrchestrationPanel } from '@/components/AgentOrchestrationPanel';
import { ErrorDisplay } from '@/components/ErrorDisplay';
import { SystemStatus } from '@/components/SystemStatus';
import { LLMStatusChip } from '@/components/LLMStatusChip';
import { TimelineControls } from '@/components/TimelineControls';
import { ApprovalsDiffOverlay } from '@/components/ApprovalsDiffPanel';
import { SessionManager } from '@/components/SessionManager';
import { TestRunner } from '@/components/TestRunner';
import { SwarmTuningPanel, type ChaseConfig } from '@/components/SwarmVisualization/SwarmTuningPanel';
import { useAgentResponses, useAgentMetrics, useKeyboardShortcuts } from '@/hooks';
import { useSwarmBridge } from '@/hooks/useSwarmBridge';
import { useAgentReplyIntents } from '@/hooks/useAgentReplyIntents';
import { getPerformanceMonitor } from '@/utils/performance';
import { useProject } from '@/store/project';
import { useAgents } from '@/store/agents';
import { AlertCircle, FolderX, Wifi, WifiOff, RefreshCw, Target, Settings } from 'lucide-react';
import { RightPanel } from '@/components/RightPanel';
import { useLayout } from '@/store/layout';

function App() {
  // Minimal state - panels are minimized by default
  const [showAgentThread, setShowAgentThread] = useState(false);
  const [showAgentStatus, setShowAgentStatus] = useState(false);
  // Left CommandCenter removed for MVP; content moved to right panels
  const commandCenterWidth = 0;
  
  // Swarm state that will be controlled by SwarmControls
  // Pass null to use DEFAULT_SWARM_CONFIG in the component
  const [swarmConfig] = useState(null);
  const [isSwarmVisible] = useState(true);
  const [zoomLevel, setZoomLevel] = useState<'tactical' | 'operational' | 'strategic'>('tactical');
  
  // Director engagement state (follows interaction flow)
  const [directorEngaged, setDirectorEngaged] = useState(false);
  const [deployedAgents] = useState<string[]>([]);
  const [activeRemoras, setActiveRemoras] = useState<Record<string, string[]>>({});
  
  // Memory system panels
  const [showSessionManager, setShowSessionManager] = useState(false);
  const [showTestRunner, setShowTestRunner] = useState(false);
  const [showSwarmTuning, setShowSwarmTuning] = useState(false);
  // Agent management is now exclusively in the right dock panel
  const [swarmTuningConfig, setSwarmTuningConfig] = useState<ChaseConfig | null>(null);
  const swarmEngineRef = useRef<any>(null);
  const layout = useLayout();

  // Ensure Live Discussion default state only once (no feedback loop)
  useEffect(() => {
    if (!layout.panels['live-discussion']) {
      layout.registerPanel({ id: 'live-discussion', anchor: 'right', isOpen: false, width: 320, persistKey: 'live-discussion' });
    }
    if (!layout.panels['director-chat']) {
      layout.registerPanel({ id: 'director-chat', anchor: 'right', isOpen: true, width: 520, persistKey: 'director-chat' });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  
  // Get real project information
  const { config: projectConfig, isLoading: projectLoading, error: projectError } = useProject();
  
  // Get real agent connection status
  const { agents, connectionStatus, error: agentError, retryConnection, isLoading: agentsLoading } = useAgents();
  
  // Debug agent loading - only log when count changes
  useEffect(() => {
    if (agents.length > 0) {
      console.log('[App] Agents loaded:', agents.length);
    }
  }, [agents.length]);
  
  // Convert agents to events for swarm visualization with engagement state - memoized
  const agentEvents = useMemo(() => {
    return agents.map(agent => {
      const isDirector = agent.id === 'director' || agent.name.toLowerCase().includes('director');
      const isDeployed = deployedAgents.includes(agent.id);
      const agentRemoras = activeRemoras[agent.id] || [];
      
      // Map agent names to proper SwarmAgent roles
      const roleMapping: Record<string, string> = {
        'director': 'director',
        'terminal': 'terminal-core',
        'ui': 'ui-frontend', 
        'agent': 'agent-system',
        'context': 'context-bridge',
        'integration': 'integration'
      };
      
      const agentRole = Object.keys(roleMapping).find(key => 
        agent.name.toLowerCase().includes(key) || agent.id.toLowerCase().includes(key)
      ) || 'integration';
      
      return {
        id: `${agent.id}-${Date.now()}`, // Unique event ID
        agent: agent.id,  // Agent identifier - this is what SwarmEngine uses
        agentRole: roleMapping[agentRole],
        type: 'state_change',
        state: agent.status === 'connected' ? 
               (isDeployed ? 'working' : (isDirector && directorEngaged ? 'thinking' : 'idle')) : 
               agent.status === 'error' ? 'blocked' : 'idle',
        timestamp: Date.now(),
        // Engagement-specific properties
        isDirector,
        isDeployed,
        remoras: agentRemoras,
        engaged: isDirector ? directorEngaged : isDeployed
      };
    });
  }, [agents, deployedAgents, activeRemoras, directorEngaged]);
  
  // Set up agent response listeners
  useAgentResponses();
  useAgentMetrics();
  
  // Set up keyboard shortcuts
  useKeyboardShortcuts();
  
  // Bridge backend agent messages to SwarmBehaviorEngine
  useSwarmBridge();
  
  // Director engagement detection (follows interaction flow)
  useEffect(() => {
    // Listen for DirectorChat activity
    const handleDirectorActivity = () => {
      console.log('🎯 Director engagement detected - activating remoras');
      setDirectorEngaged(true);
      
      // Auto-deploy standard remora set when director engages
      const standardRemoras = ['code-critic', 'test-writer', 'researcher', 'fact-checker'];
      setActiveRemoras(prev => ({
        ...prev,
        'director': standardRemoras
      }));
      
      // Auto-zoom to tactical view for engagement
      if (zoomLevel !== 'tactical') {
        setZoomLevel('tactical');
      }
    };
    
    // Future: Listen for DirectorChat message events
    
    // Simulate director engagement when there are active agents
    if (agents.length > 0 && !directorEngaged) {
      // Set engaged state after a brief delay to simulate analysis
      const timer = setTimeout(() => {
        handleDirectorActivity();
      }, 2000);
      
      return () => clearTimeout(timer);
    }
  }, [agents.length, directorEngaged, zoomLevel]);
  
  // Initialize performance monitoring
  useEffect(() => {
    const monitor = getPerformanceMonitor();
    return () => monitor.destroy();
  }, []);

  // Initialize agent reply intent listener and get LLM status
  const { llmReady } = useAgentReplyIntents();

  return (
    <div className="flex flex-col h-screen bg-bg-primary text-text-primary overflow-hidden">
      {/* Minimal Header Bar - Offset by command center width */}
      <div 
        className="fixed top-0 right-0 h-12 bg-bg-secondary border-b border-border-subtle z-30 flex items-center justify-between px-4"
        style={{ left: `0px` }}
      >
        <div className="flex items-center gap-4">
          {/* Real Project Information */}
          <div className="flex items-center gap-2">
            {projectLoading ? (
              <div className="flex items-center gap-2 text-text-muted">
                <div className="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin"></div>
                <span className="text-sm">Loading project...</span>
              </div>
            ) : projectError ? (
              <div className="flex items-center gap-2 text-error">
                <AlertCircle className="w-4 h-4" />
                <span className="text-sm font-medium">Configuration Error</span>
              </div>
            ) : projectConfig ? (
              <div className="flex items-center gap-2">
                {!projectConfig.hasUncanConfig && <FolderX className="w-4 h-4 text-warning" />}
                <h1 className="text-sm font-medium text-text-secondary">
                  {projectConfig.name}
                </h1>
                {!projectConfig.hasUncanConfig && (
                  <span className="text-xs text-warning bg-warning/10 px-2 py-0.5 rounded">
                    No .uncan config
                  </span>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-text-muted">
                <FolderX className="w-4 h-4" />
                <span className="text-sm">No project detected</span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-1">
            {/* Camera View Controls */}
            <div className="flex items-center gap-0.5 mr-2 px-1 py-0.5 bg-bg-tertiary rounded">
              <button
                onClick={() => setZoomLevel('tactical')}
                className={`px-2 py-1 text-xs rounded transition-all ${
                  zoomLevel === 'tactical'
                    ? 'bg-accent text-white font-medium'
                    : 'text-text-muted hover:text-text-secondary hover:bg-hover'
                }`}
                title="Close View - Follow individual agents"
              >
                C
              </button>
              <button
                onClick={() => setZoomLevel('operational')}
                className={`px-2 py-1 text-xs rounded transition-all ${
                  zoomLevel === 'operational'
                    ? 'bg-accent text-white font-medium'
                    : 'text-text-muted hover:text-text-secondary hover:bg-hover'
                }`}
                title="Field View - See entire playing field"
              >
                F
              </button>
              <button
                onClick={() => setZoomLevel('strategic')}
                className={`px-2 py-1 text-xs rounded transition-all ${
                  zoomLevel === 'strategic'
                    ? 'bg-accent text-white font-medium'
                    : 'text-text-muted hover:text-text-secondary hover:bg-hover'
                }`}
                title="Overview - Birds-eye perspective"
              >
                O
              </button>
            </div>
            
            <button
              onClick={() => setShowSessionManager(!showSessionManager)}
              className={`p-1.5 rounded text-xs transition-all ${
                showSessionManager 
                  ? 'bg-bg-tertiary text-accent' 
                  : 'text-text-muted hover:text-text-secondary hover:bg-hover'
              }`}
              title="Session Manager"
            >
              <Target className="w-4 h-4" />
            </button>
            
            {/* Swarm Tuning (Dev Mode) */}
            {process.env.NODE_ENV === 'development' && (
              <div className="relative">
                <button
                  onClick={() => setShowSwarmTuning(!showSwarmTuning)}
                  className={`p-1.5 rounded text-xs transition-all ${
                    showSwarmTuning 
                      ? 'bg-bg-tertiary text-accent' 
                      : 'text-text-muted hover:text-text-secondary hover:bg-hover'
                  }`}
                  title="Swarm Tuning"
                >
                  <Settings className="w-4 h-4" />
                </button>
                
                {/* Dropdown Panel */}
                {showSwarmTuning && (
                  <div className="absolute top-full mt-2 right-0 z-[100]">
                    <SwarmTuningPanel 
                      onConfigChange={(config) => {
                        setSwarmTuningConfig(config as ChaseConfig);
                        // Apply to engine if available
                        if (swarmEngineRef.current) {
                          swarmEngineRef.current.setChaseConfig(config);
                        }
                      }}
                      currentConfig={swarmEngineRef.current?.getChaseConfig() || swarmTuningConfig}
                      onClose={() => setShowSwarmTuning(false)}
                    />
                  </div>
                )}
              </div>
            )}
            
            {/* Agent Management moved to RightPanel → Agents tab */}
            
            <button
              onClick={() => setShowAgentThread(!showAgentThread)}
              className={`p-1.5 rounded text-xs transition-all ${
                showAgentThread 
                  ? 'bg-bg-tertiary text-accent' 
                  : 'text-text-muted hover:text-text-secondary hover:bg-hover'
              }`}
              title="Agent Thread"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
            </button>
            <button
              onClick={() => setShowAgentStatus(!showAgentStatus)}
              className={`p-1.5 rounded text-xs transition-all ${
                showAgentStatus 
                  ? 'bg-bg-tertiary text-accent' 
                  : 'text-text-muted hover:text-text-secondary hover:bg-hover'
              }`}
              title="Agent Status"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </button>
          </div>
        </div>
        
        {/* Engagement Status & Connection Status */}
        <div className="flex items-center gap-4 text-xs">
          {/* Director Engagement Indicator */}
          {directorEngaged && (
            <div className="flex items-center gap-1 px-2 py-1 rounded bg-accent/20 border border-accent/30">
              <div className="w-2 h-2 rounded-full bg-accent animate-pulse"></div>
              <span className="text-accent font-medium">Director Active</span>
              <span className="text-accent/70">({Object.keys(activeRemoras).length} remoras)</span>
            </div>
          )}
          
          {/* Agent Deployment Indicator */}
          {deployedAgents.length > 0 && (
            <div className="flex items-center gap-1 px-2 py-1 rounded bg-success/20 border border-success/30">
              <div className="w-2 h-2 rounded-full bg-success"></div>
              <span className="text-success font-medium">{deployedAgents.length} Deployed</span>
            </div>
          )}
          
          {/* LLM Status handled by LLMStatusChip overlay */}
          
          {/* Agent Connection Status */}
          {agentsLoading ? (
            <div className="flex items-center gap-1 text-text-muted">
              <RefreshCw className="w-3 h-3 animate-spin" />
              <span>Checking agents...</span>
            </div>
          ) : connectionStatus === 'connected' ? (
            <div className="flex items-center gap-1 text-success">
              <Wifi className="w-3 h-3" />
              <span>{agents.filter(a => a.status === 'connected').length} agents</span>
            </div>
          ) : connectionStatus === 'error' ? (
            <button 
              onClick={retryConnection}
              className="flex items-center gap-1 text-error hover:text-error-hover transition-colors"
              title={agentError || 'Connection failed - click to retry'}
            >
              <WifiOff className="w-3 h-3" />
              <span>Connection Error</span>
            </button>
          ) : (
            <button 
              onClick={retryConnection}
              className="flex items-center gap-1 text-warning hover:text-warning-hover transition-colors"
              title="No agents connected - click to retry"
            >
              <WifiOff className="w-3 h-3" />
              <span>No Agents</span>
            </button>
          )}
        </div>
      </div>

      {/* Swarm Visualization - Full viewport background with left offset and top offset for header */}
      <div className="fixed inset-0" style={{ zIndex: 0, left: `0px`, top: '48px' }}>
        <SwarmVisualizationR3F
          isVisible={isSwarmVisible}
          agentEvents={agentEvents}
          config={swarmConfig || undefined}
          enableControls={true}
          zoomLevel={zoomLevel}
          showResourceMeters={true}
          showRemoraConnections={true}
          directorEngaged={directorEngaged}
          deployedAgents={deployedAgents}
          activeRemoras={activeRemoras}
          onEngineReady={(engine) => {
            swarmEngineRef.current = engine;
          }}
          onAgentClick={(agentId) => {
            console.log('🎯 Agent clicked:', agentId);
            // Opening the right panel is now handled internally by RightPanel component
            // Could emit an event here if needed for panel switching
          }}
          onRemoraClick={(agentId, remoraType) => {
            console.log('🔍 Remora clicked:', agentId, remoraType);
            // Implement RemoraAlert → RemoraChat flow
          }}
        />
      </div>

      {/* Side Panels - Direct positioning without wrapper containers */}
      {/* Agent Thread Panel */}
      {showAgentThread && (
        <div className="fixed right-0 w-96 bg-bg-secondary/80 backdrop-blur-md border-l border-border-subtle shadow-2xl" style={{ top: '48px', bottom: 0 }}>
          <div className="h-full overflow-hidden">
            <AgentThreadViewer />
          </div>
        </div>
      )}

      {/* Agent Status Panel */}
      {showAgentStatus && (
        <div className="fixed left-0 w-80 bg-bg-secondary/80 backdrop-blur-md border-r border-border-subtle shadow-2xl" style={{ top: '48px', bottom: 0 }}>
          <div className="h-full overflow-hidden">
            <AgentOrchestrationPanel />
          </div>
        </div>
      )}
      
      {/* Session Manager Panel */}
      {showSessionManager && (
        <div className="fixed right-0 w-[480px] bg-bg-secondary/95 backdrop-blur-md border-l border-border-subtle shadow-2xl" style={{ top: '48px', bottom: 0 }}>
          <div className="h-full overflow-hidden">
            <SessionManager />
          </div>
        </div>
      )}
      
      {/* Test Runner Panel */}
      {showTestRunner && (
        <div className="fixed bottom-0 left-0 right-0 h-96 bg-bg-secondary/95 backdrop-blur-md border-t border-border-subtle shadow-2xl overflow-y-auto">
          <div className="p-4">
            <button 
              onClick={() => setShowTestRunner(false)}
              className="absolute top-2 right-2 text-text-secondary hover:text-text-primary"
            >
              ✕
            </button>
            <TestRunner />
          </div>
        </div>
      )}
      
      {/* Agent Management left panel removed; use RightPanel → Agents tab */}
      
      {/* Right Panel with tabs */}
      <RightPanel />

      {/* Left CommandCenter removed for MVP */}

      {/* Error and System Status - Minimal overlays */}
      <ErrorDisplay />
      <SystemStatus />
      <LLMStatusChip />
      <TimelineControls />
      <ApprovalsDiffOverlay />
    </div>
  );
}

export default App;