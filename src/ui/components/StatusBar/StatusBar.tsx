import React, { useState, useEffect } from 'react';

interface StatusBarProps {
  isInitialized: boolean;
  error?: string | null;
  gpuTiming?: number;
  fps?: number;
  agentCount?: number;
  currentMode?: 'direct' | 'hybrid' | 'gardener';
  physicsClock?: number;
}

export function StatusBar({ 
  isInitialized, 
  error,
  gpuTiming = 0,
  fps = 0,
  agentCount = 0,
  currentMode = 'hybrid',
  physicsClock = 0
}: StatusBarProps) {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const statusBarStyle: React.CSSProperties = {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '28px',
    background: 'rgba(16, 16, 26, 0.9)',
    backdropFilter: 'blur(8px)',
    borderTop: '1px solid rgba(255, 255, 255, 0.1)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: '12px',
    paddingRight: '12px',
    fontSize: '12px',
    color: '#ffffff',
    fontFamily: 'monospace',
    zIndex: 100
  };

  const sectionStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '16px'
  };

  const indicatorStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '4px'
  };

  const getModeColor = (mode: string) => {
    switch (mode) {
      case 'direct': return '#ff6b6b';
      case 'hybrid': return '#4ecdc4';
      case 'gardener': return '#95e1d3';
      default: return '#ffffff';
    }
  };

  const getGPUStatus = () => {
    if (error) return { color: '#ff6b6b', text: 'ERROR' };
    if (!isInitialized) return { color: '#ffa726', text: 'INIT' };
    if (gpuTiming > 30) return { color: '#ff6b6b', text: 'SLOW' };
    if (gpuTiming > 20) return { color: '#ffa726', text: 'OK' };
    return { color: '#4caf50', text: 'ACTIVE' };
  };

  const gpuStatus = getGPUStatus();

  return (
    <div style={statusBarStyle}>
      {/* Left section - Engine status */}
      <div style={sectionStyle}>
        <div style={indicatorStyle}>
          <span style={{ color: gpuStatus.color }}>●</span>
          <span>GPU: {gpuStatus.text}</span>
          {isInitialized && gpuTiming > 0 && (
            <span style={{ color: '#888' }}>({gpuTiming.toFixed(1)}ms)</span>
          )}
        </div>

        <div style={indicatorStyle}>
          <span style={{ color: fps > 45 ? '#4caf50' : fps > 20 ? '#ffa726' : '#ff6b6b' }}>●</span>
          <span>FPS: {fps.toFixed(0)}</span>
        </div>

        <div style={indicatorStyle}>
          <span style={{ color: agentCount > 0 ? '#4caf50' : '#888' }}>●</span>
          <span>Agents: {agentCount}</span>
        </div>

        <div style={indicatorStyle}>
          <span style={{ color: physicsClock > 0 ? '#4caf50' : '#888' }}>⚙</span>
          <span>Physics: {physicsClock.toFixed(2)}Hz</span>
        </div>
      </div>

      {/* Center section - Current mode */}
      <div style={sectionStyle}>
        <div style={indicatorStyle}>
          <span style={{ color: getModeColor(currentMode) }}>◆</span>
          <span style={{ color: getModeColor(currentMode), fontWeight: 'bold' }}>
            {currentMode.toUpperCase()} MODE
          </span>
        </div>
      </div>

      {/* Right section - Time and version */}
      <div style={sectionStyle}>
        <div style={indicatorStyle}>
          <span style={{ color: '#888' }}>V8.0.0</span>
        </div>

        <div style={indicatorStyle}>
          <span style={{ color: '#888' }}>
            {currentTime.toLocaleTimeString()}
          </span>
        </div>

        {error && (
          <div style={{ ...indicatorStyle, color: '#ff6b6b' }}>
            <span>⚠</span>
            <span>ERROR</span>
          </div>
        )}
      </div>
    </div>
  );
}