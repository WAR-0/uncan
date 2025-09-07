import { useEffect, useRef, useState } from 'react';
import { StatusBar } from './components/StatusBar/StatusBar';
import { MenuBar } from './components/MenuBar/MenuBar';
import { Controls } from './components/Controls/Controls';
import { SlidingPanel } from './components/SlidingPanel/SlidingPanel';
import { SimpleChat } from './components/Chat/SimpleChat';

interface AppProps {
  onCanvasMount?: (element: HTMLElement) => Promise<void>;
}

export function App({ onCanvasMount }: AppProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentMode, setCurrentMode] = useState<'direct' | 'hybrid' | 'gardener'>('hybrid');
  const [chatPanelOpen, setChatPanelOpen] = useState(false);
  const [layerStates, setLayerStates] = useState({
    topology: true,
    heatmap: true,
    vectors: false
  });
  
  // Initialize canvas when component mounts
  useEffect(() => {
    if (canvasRef.current && onCanvasMount && !isInitialized) {
      onCanvasMount(canvasRef.current)
        .then(() => {
          setIsInitialized(true);
          setError(null);
        })
        .catch(error => {
          console.error('Failed to initialize canvas:', error);
          setError(error.message || 'Failed to initialize V8 engine');
        });
    }
  }, [onCanvasMount, isInitialized]);

  const handleModeChange = (mode: 'direct' | 'hybrid' | 'gardener') => {
    setCurrentMode(mode);
    console.log(`Mode changed to: ${mode}`);
  };

  const handleLayerToggle = (layer: 'topology' | 'heatmap' | 'vectors', visible?: boolean) => {
    setLayerStates(prev => ({
      ...prev,
      [layer]: visible !== undefined ? visible : !prev[layer]
    }));
    console.log(`Layer ${layer} toggled:`, visible !== undefined ? visible : !layerStates[layer]);
  };

  const handleChatMessage = (message: string) => {
    console.log('Chat message:', message);
    // TODO: Integrate with V8 engine communication
  };
  
  return (
    <div className="app-container" style={{ width: '100vw', height: '100vh', position: 'relative' }}>
      {/* Canvas container for V8 simulation */}
      <div 
        ref={canvasRef} 
        className="canvas-container"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 0,
          background: '#10101a'
        }}
      />
      
      {/* UI overlay */}
      <div className="ui-overlay" style={{ 
        position: 'relative', 
        zIndex: 10, 
        pointerEvents: 'none',
        width: '100%',
        height: '100%'
      }}>
        {/* Menu bar */}
        <div style={{ pointerEvents: 'auto' }}>
          <MenuBar 
            onModeChange={handleModeChange}
            onLayerToggle={handleLayerToggle}
            currentMode={currentMode}
            layerStates={layerStates}
          />
        </div>
        
        {/* Controls panel */}
        <div style={{ pointerEvents: 'auto' }}>
          <Controls
            onModeChange={handleModeChange}
            onLayerToggle={() => {}} // Handled by individual layer functions
            onCenterView={() => console.log('Center view')}
            onStopAgents={() => console.log('Stop agents')}
            currentMode={currentMode}
          />
        </div>
        
        {/* Status bar */}
        <div style={{ pointerEvents: 'auto' }}>
          <StatusBar 
            isInitialized={isInitialized}
            error={error}
            currentMode={currentMode}
          />
        </div>

        {/* Sliding Chat Panel */}
        <SlidingPanel
          title="V8 Director"
          isOpen={chatPanelOpen}
          onToggle={setChatPanelOpen}
          width={400}
          side="right"
        >
          <SimpleChat
            onSendMessage={handleChatMessage}
            placeholder="Command the V8 engine..."
          />
        </SlidingPanel>
        
        {/* Error display */}
        {error && (
          <div style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            background: 'rgba(220, 38, 38, 0.9)',
            color: 'white',
            padding: '20px',
            borderRadius: '8px',
            pointerEvents: 'auto',
            maxWidth: '400px',
            textAlign: 'center'
          }}>
            <h3>V8 Engine Error</h3>
            <p>{error}</p>
            <button 
              onClick={() => setError(null)}
              style={{
                background: 'rgba(255,255,255,0.2)',
                border: '1px solid rgba(255,255,255,0.3)',
                color: 'white',
                padding: '8px 16px',
                borderRadius: '4px',
                cursor: 'pointer',
                marginTop: '10px'
              }}
            >
              Dismiss
            </button>
          </div>
        )}
      </div>
    </div>
  );
}