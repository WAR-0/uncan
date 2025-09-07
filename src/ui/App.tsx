import { useEffect, useState, useRef } from 'react';
import { RightPanel } from './components/RightPanel/RightPanel';
import { ErrorDisplay } from './components/ErrorDisplay/ErrorDisplay';
import { useLayout } from './store/layout';
import { useAgents } from './store/agents';
import { useProject } from './store/project';

interface AppProps {
  onCanvasMount?: (element: HTMLElement) => Promise<void>;
}

export function App({ onCanvasMount }: AppProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const layout = useLayout();
  
  // Get store data
  const { config: projectConfig, error: projectError } = useProject();
  const { agents, connectionStatus, error: agentError, retryConnection } = useAgents();
  
  // Initialize panels on mount
  useEffect(() => {
    if (!layout.panels['live-discussion']) {
      layout.registerPanel({ 
        id: 'live-discussion', 
        anchor: 'right', 
        isOpen: false, 
        width: 320, 
        persistKey: 'live-discussion' 
      });
    }
    if (!layout.panels['director-chat']) {
      layout.registerPanel({ 
        id: 'director-chat', 
        anchor: 'right', 
        isOpen: true, 
        width: 520, 
        persistKey: 'director-chat' 
      });
    }
  }, []);
  
  // Initialize canvas when component mounts
  useEffect(() => {
    if (canvasRef.current && onCanvasMount && !isInitialized) {
      onCanvasMount(canvasRef.current).then(() => {
        setIsInitialized(true);
      }).catch(error => {
        console.error('Failed to initialize canvas:', error);
      });
    }
  }, [onCanvasMount, isInitialized]);
  
  // Combine all errors
  const errors: Array<{ message: string; timestamp: number; severity: 'error' | 'warning' | 'info' }> = [];
  if (projectError) errors.push({ 
    message: typeof projectError === 'string' ? projectError : projectError.message || 'Project error',
    timestamp: Date.now(),
    severity: 'error'
  });
  if (agentError) errors.push({ 
    message: typeof agentError === 'string' ? agentError : agentError.message || 'Agent error',
    timestamp: Date.now() + 1,
    severity: 'error'
  });
  
  return (
    <div className="app-container">
      {/* Canvas container for the V8 simulation */}
      <div 
        ref={canvasRef} 
        className="canvas-container"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 0
        }}
      />
      
      {/* UI overlay */}
      <div className="ui-overlay" style={{ position: 'relative', zIndex: 10, pointerEvents: 'none' }}>
        {/* Error display */}
        {errors.length > 0 && (
          <div style={{ pointerEvents: 'auto' }}>
            <ErrorDisplay 
              errors={errors}
              onRetry={retryConnection}
            />
          </div>
        )}
        
        {/* Right panel with Director Chat and Live Discussion */}
        <div style={{ pointerEvents: 'auto' }}>
          <RightPanel />
        </div>
        
        {/* Status indicators */}
        <div className="status-bar" style={{
          position: 'absolute',
          top: 10,
          left: 10,
          display: 'flex',
          gap: '10px',
          alignItems: 'center',
          pointerEvents: 'auto'
        }}>
          <div className="connection-status">
            {connectionStatus === 'connected' ? '🟢' : connectionStatus === 'connecting' ? '🟡' : '🔴'}
            {' '}
            {connectionStatus}
          </div>
          <div className="agent-count">
            Agents: {agents.length}
          </div>
          {projectConfig && (
            <div className="project-name">
              Project: {projectConfig.name}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}