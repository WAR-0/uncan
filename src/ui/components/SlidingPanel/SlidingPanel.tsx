import { useState } from 'react';

interface SlidingPanelProps {
  title: string;
  isOpen?: boolean;
  width?: number;
  side?: 'left' | 'right';
  children: React.ReactNode;
  onToggle?: (isOpen: boolean) => void;
}

export function SlidingPanel({ 
  title, 
  isOpen = false, 
  width = 320, 
  side = 'right',
  children,
  onToggle 
}: SlidingPanelProps) {
  const [internalIsOpen, setInternalIsOpen] = useState(isOpen);
  
  const isControlled = onToggle !== undefined;
  const panelIsOpen = isControlled ? isOpen : internalIsOpen;
  
  const handleToggle = () => {
    const newState = !panelIsOpen;
    if (isControlled) {
      onToggle(newState);
    } else {
      setInternalIsOpen(newState);
    }
  };

  const panelStyle: React.CSSProperties = {
    position: 'fixed',
    top: '32px', // Below menu bar
    bottom: '28px', // Above status bar
    [side]: 0,
    width: `${width}px`,
    background: 'rgba(16, 16, 26, 0.95)',
    backdropFilter: 'blur(12px)',
    border: side === 'right' ? '1px solid rgba(255, 255, 255, 0.1)' : 'none',
    borderRight: side === 'left' ? '1px solid rgba(255, 255, 255, 0.1)' : 'none',
    transform: `translateX(${panelIsOpen ? '0' : (side === 'right' ? '100%' : '-100%')})`,
    transition: 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
    zIndex: 50,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden'
  };

  const toggleButtonStyle: React.CSSProperties = {
    position: 'absolute',
    top: '20px',
    [side === 'right' ? 'left' : 'right']: '-40px',
    width: '32px',
    height: '32px',
    background: 'rgba(16, 16, 26, 0.9)',
    backdropFilter: 'blur(8px)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: side === 'right' ? '8px 0 0 8px' : '0 8px 8px 0',
    color: '#ffffff',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '14px',
    transition: 'all 0.2s ease',
    zIndex: 51
  };

  const headerStyle: React.CSSProperties = {
    padding: '16px 20px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
    background: 'rgba(0, 0, 0, 0.2)',
    color: '#ffffff',
    fontSize: '14px',
    fontWeight: '600',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between'
  };

  const contentStyle: React.CSSProperties = {
    flex: 1,
    overflow: 'auto',
    color: '#ffffff'
  };

  return (
    <>
      {/* Toggle button */}
      <button
        style={toggleButtonStyle}
        onClick={handleToggle}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = 'rgba(0, 136, 255, 0.2)';
          e.currentTarget.style.borderColor = '#0088ff';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'rgba(16, 16, 26, 0.9)';
          e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.1)';
        }}
        title={`${panelIsOpen ? 'Close' : 'Open'} ${title}`}
      >
        {side === 'right' ? (panelIsOpen ? '›' : '‹') : (panelIsOpen ? '‹' : '›')}
      </button>

      {/* Panel */}
      <div style={panelStyle}>
        {/* Header */}
        <div style={headerStyle}>
          <span>{title}</span>
          <button
            style={{
              background: 'transparent',
              border: 'none',
              color: '#888',
              cursor: 'pointer',
              padding: '4px',
              borderRadius: '4px',
              transition: 'color 0.2s ease'
            }}
            onClick={handleToggle}
            onMouseEnter={(e) => (e.currentTarget.style.color = '#ffffff')}
            onMouseLeave={(e) => (e.currentTarget.style.color = '#888')}
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div style={contentStyle}>
          {children}
        </div>
      </div>
    </>
  );
}