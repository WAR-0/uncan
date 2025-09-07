import React from 'react';

interface ControlsProps {
  onModeChange?: (mode: 'direct' | 'hybrid' | 'gardener') => void;
  onLayerToggle?: (layer: 'topology' | 'heatmap' | 'vectors') => void;
  onCenterView?: () => void;
  onStopAgents?: () => void;
  currentMode?: 'direct' | 'hybrid' | 'gardener';
}

export function Controls({ 
  onModeChange,
  onLayerToggle,
  onCenterView,
  onStopAgents,
  currentMode = 'hybrid'
}: ControlsProps) {
  const controlsStyle: React.CSSProperties = {
    position: 'absolute',
    top: '50px',
    right: '20px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    zIndex: 50
  };

  const buttonGroupStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    background: 'rgba(16, 16, 26, 0.9)',
    backdropFilter: 'blur(8px)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: '6px',
    padding: '8px',
    gap: '4px'
  };

  const buttonStyle: React.CSSProperties = {
    background: 'transparent',
    border: '1px solid rgba(255, 255, 255, 0.2)',
    color: '#ffffff',
    padding: '6px 12px',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '11px',
    fontFamily: 'monospace',
    transition: 'all 0.2s ease',
    minWidth: '80px',
    textAlign: 'center'
  };

  const activeButtonStyle: React.CSSProperties = {
    ...buttonStyle,
    background: 'rgba(0, 136, 255, 0.3)',
    borderColor: '#0088ff',
    color: '#ffffff'
  };

  const handleKeyboardShortcuts = (event: React.KeyboardEvent) => {
    switch (event.key) {
      case '1':
        onLayerToggle?.('topology');
        break;
      case '2':
        onLayerToggle?.('heatmap');
        break;
      case '3':
        onLayerToggle?.('vectors');
        break;
      case 'F1':
        event.preventDefault();
        onModeChange?.('direct');
        break;
      case 'F2':
        event.preventDefault();
        onModeChange?.('hybrid');
        break;
      case 'F3':
        event.preventDefault();
        onModeChange?.('gardener');
        break;
      case ' ':
        event.preventDefault();
        onCenterView?.();
        break;
      case 's':
      case 'S':
        onStopAgents?.();
        break;
    }
  };

  React.useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      // Convert to React keyboard event
      const syntheticEvent = {
        key: event.key,
        preventDefault: () => event.preventDefault()
      } as React.KeyboardEvent;
      handleKeyboardShortcuts(syntheticEvent);
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [onModeChange, onLayerToggle, onCenterView, onStopAgents]);

  return (
    <div style={controlsStyle}>
      {/* Physics Mode Controls */}
      <div style={buttonGroupStyle}>
        <div style={{ fontSize: '10px', color: '#888', marginBottom: '4px' }}>PHYSICS MODE</div>
        <button
          style={currentMode === 'direct' ? activeButtonStyle : buttonStyle}
          onClick={() => onModeChange?.('direct')}
          onMouseEnter={(e) => {
            if (currentMode !== 'direct') {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)';
            }
          }}
          onMouseLeave={(e) => {
            if (currentMode !== 'direct') {
              e.currentTarget.style.background = 'transparent';
            }
          }}
        >
          DIRECT (F1)
        </button>
        <button
          style={currentMode === 'hybrid' ? activeButtonStyle : buttonStyle}
          onClick={() => onModeChange?.('hybrid')}
          onMouseEnter={(e) => {
            if (currentMode !== 'hybrid') {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)';
            }
          }}
          onMouseLeave={(e) => {
            if (currentMode !== 'hybrid') {
              e.currentTarget.style.background = 'transparent';
            }
          }}
        >
          HYBRID (F2)
        </button>
        <button
          style={currentMode === 'gardener' ? activeButtonStyle : buttonStyle}
          onClick={() => onModeChange?.('gardener')}
          onMouseEnter={(e) => {
            if (currentMode !== 'gardener') {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)';
            }
          }}
          onMouseLeave={(e) => {
            if (currentMode !== 'gardener') {
              e.currentTarget.style.background = 'transparent';
            }
          }}
        >
          GARDENER (F3)
        </button>
      </div>

      {/* Layer Controls */}
      <div style={buttonGroupStyle}>
        <div style={{ fontSize: '10px', color: '#888', marginBottom: '4px' }}>LAYERS</div>
        <button
          style={buttonStyle}
          onClick={() => onLayerToggle?.('topology')}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        >
          TOPOLOGY (1)
        </button>
        <button
          style={buttonStyle}
          onClick={() => onLayerToggle?.('heatmap')}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        >
          HEATMAP (2)
        </button>
        <button
          style={buttonStyle}
          onClick={() => onLayerToggle?.('vectors')}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        >
          VECTORS (3)
        </button>
      </div>

      {/* Action Controls */}
      <div style={buttonGroupStyle}>
        <div style={{ fontSize: '10px', color: '#888', marginBottom: '4px' }}>ACTIONS</div>
        <button
          style={buttonStyle}
          onClick={onCenterView}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        >
          CENTER (SPC)
        </button>
        <button
          style={buttonStyle}
          onClick={onStopAgents}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        >
          STOP (S)
        </button>
      </div>

      {/* Keyboard hint */}
      <div style={{
        background: 'rgba(16, 16, 26, 0.9)',
        backdropFilter: 'blur(8px)',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        borderRadius: '6px',
        padding: '8px',
        fontSize: '10px',
        color: '#888',
        maxWidth: '100px'
      }}>
        <div>Keyboard shortcuts:</div>
        <div>1,2,3 - Layers</div>
        <div>F1,F2,F3 - Modes</div>
        <div>Space - Center</div>
        <div>S - Stop</div>
      </div>
    </div>
  );
}