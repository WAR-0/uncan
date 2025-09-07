import React, { useState } from 'react';

interface MenuBarProps {
  onModeChange?: (mode: 'direct' | 'hybrid' | 'gardener') => void;
  onLayerToggle?: (layer: 'topology' | 'heatmap' | 'vectors', visible: boolean) => void;
  currentMode?: 'direct' | 'hybrid' | 'gardener';
  layerStates?: {
    topology: boolean;
    heatmap: boolean;
    vectors: boolean;
  };
}

export function MenuBar({ 
  onModeChange, 
  onLayerToggle, 
  currentMode = 'hybrid',
  layerStates = { topology: true, heatmap: true, vectors: false }
}: MenuBarProps) {
  const [activeMenu, setActiveMenu] = useState<string | null>(null);

  const handleModeChange = (mode: 'direct' | 'hybrid' | 'gardener') => {
    onModeChange?.(mode);
    setActiveMenu(null);
  };

  const handleLayerToggle = (layer: 'topology' | 'heatmap' | 'vectors') => {
    onLayerToggle?.(layer, !layerStates[layer]);
    setActiveMenu(null);
  };

  const menuStyle: React.CSSProperties = {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '32px',
    background: 'rgba(16, 16, 26, 0.9)',
    backdropFilter: 'blur(8px)',
    borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
    display: 'flex',
    alignItems: 'center',
    paddingLeft: '10px',
    gap: '20px',
    fontSize: '14px',
    color: '#ffffff',
    zIndex: 100
  };

  const menuItemStyle: React.CSSProperties = {
    padding: '4px 12px',
    cursor: 'pointer',
    borderRadius: '4px',
    transition: 'background 0.2s ease'
  };

  const dropdownStyle: React.CSSProperties = {
    position: 'absolute',
    top: '100%',
    left: 0,
    background: 'rgba(16, 16, 26, 0.95)',
    backdropFilter: 'blur(12px)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: '4px',
    padding: '8px 0',
    minWidth: '150px',
    boxShadow: '0 4px 20px rgba(0, 0, 0, 0.3)'
  };

  const dropdownItemStyle: React.CSSProperties = {
    padding: '8px 16px',
    cursor: 'pointer',
    fontSize: '13px',
    transition: 'background 0.2s ease'
  };

  return (
    <div style={menuStyle}>
      {/* File Menu */}
      <div style={{ position: 'relative' }}>
        <div
          style={{
            ...menuItemStyle,
            background: activeMenu === 'file' ? 'rgba(255, 255, 255, 0.1)' : 'transparent'
          }}
          onClick={() => setActiveMenu(activeMenu === 'file' ? null : 'file')}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = activeMenu === 'file' ? 'rgba(255, 255, 255, 0.1)' : 'transparent')}
        >
          File
        </div>
        {activeMenu === 'file' && (
          <div style={dropdownStyle}>
            <div
              style={dropdownItemStyle}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              Open Project...
            </div>
            <div
              style={dropdownItemStyle}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              Settings
            </div>
          </div>
        )}
      </div>

      {/* View Menu */}
      <div style={{ position: 'relative' }}>
        <div
          style={{
            ...menuItemStyle,
            background: activeMenu === 'view' ? 'rgba(255, 255, 255, 0.1)' : 'transparent'
          }}
          onClick={() => setActiveMenu(activeMenu === 'view' ? null : 'view')}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = activeMenu === 'view' ? 'rgba(255, 255, 255, 0.1)' : 'transparent')}
        >
          View
        </div>
        {activeMenu === 'view' && (
          <div style={dropdownStyle}>
            <div
              style={dropdownItemStyle}
              onClick={() => handleLayerToggle('topology')}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              {layerStates.topology ? '✓' : '○'} Topology (1)
            </div>
            <div
              style={dropdownItemStyle}
              onClick={() => handleLayerToggle('heatmap')}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              {layerStates.heatmap ? '✓' : '○'} Heatmap (2)
            </div>
            <div
              style={dropdownItemStyle}
              onClick={() => handleLayerToggle('vectors')}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              {layerStates.vectors ? '✓' : '○'} Vectors (3)
            </div>
          </div>
        )}
      </div>

      {/* Physics Menu */}
      <div style={{ position: 'relative' }}>
        <div
          style={{
            ...menuItemStyle,
            background: activeMenu === 'physics' ? 'rgba(255, 255, 255, 0.1)' : 'transparent'
          }}
          onClick={() => setActiveMenu(activeMenu === 'physics' ? null : 'physics')}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = activeMenu === 'physics' ? 'rgba(255, 255, 255, 0.1)' : 'transparent')}
        >
          Physics
        </div>
        {activeMenu === 'physics' && (
          <div style={dropdownStyle}>
            <div
              style={{
                ...dropdownItemStyle,
                background: currentMode === 'direct' ? 'rgba(0, 136, 255, 0.2)' : 'transparent'
              }}
              onClick={() => handleModeChange('direct')}
              onMouseEnter={(e) => (e.currentTarget.style.background = currentMode === 'direct' ? 'rgba(0, 136, 255, 0.3)' : 'rgba(255, 255, 255, 0.1)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = currentMode === 'direct' ? 'rgba(0, 136, 255, 0.2)' : 'transparent')}
            >
              Direct Mode (F1)
            </div>
            <div
              style={{
                ...dropdownItemStyle,
                background: currentMode === 'hybrid' ? 'rgba(0, 136, 255, 0.2)' : 'transparent'
              }}
              onClick={() => handleModeChange('hybrid')}
              onMouseEnter={(e) => (e.currentTarget.style.background = currentMode === 'hybrid' ? 'rgba(0, 136, 255, 0.3)' : 'rgba(255, 255, 255, 0.1)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = currentMode === 'hybrid' ? 'rgba(0, 136, 255, 0.2)' : 'transparent')}
            >
              Hybrid Mode (F2)
            </div>
            <div
              style={{
                ...dropdownItemStyle,
                background: currentMode === 'gardener' ? 'rgba(0, 136, 255, 0.2)' : 'transparent'
              }}
              onClick={() => handleModeChange('gardener')}
              onMouseEnter={(e) => (e.currentTarget.style.background = currentMode === 'gardener' ? 'rgba(0, 136, 255, 0.3)' : 'rgba(255, 255, 255, 0.1)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = currentMode === 'gardener' ? 'rgba(0, 136, 255, 0.2)' : 'transparent')}
            >
              Gardener Mode (F3)
            </div>
          </div>
        )}
      </div>

      {/* Help Menu */}
      <div style={{ position: 'relative' }}>
        <div
          style={{
            ...menuItemStyle,
            background: activeMenu === 'help' ? 'rgba(255, 255, 255, 0.1)' : 'transparent'
          }}
          onClick={() => setActiveMenu(activeMenu === 'help' ? null : 'help')}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = activeMenu === 'help' ? 'rgba(255, 255, 255, 0.1)' : 'transparent')}
        >
          Help
        </div>
        {activeMenu === 'help' && (
          <div style={dropdownStyle}>
            <div
              style={dropdownItemStyle}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              Keyboard Shortcuts
            </div>
            <div
              style={dropdownItemStyle}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              GPU Information
            </div>
            <div
              style={dropdownItemStyle}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              About V8
            </div>
          </div>
        )}
      </div>

      {/* Click outside handler */}
      {activeMenu && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: -1
          }}
          onClick={() => setActiveMenu(null)}
        />
      )}
    </div>
  );
}