import React, { useRef, useEffect, useState } from 'react';
import * as PIXI from 'pixi.js';
import { Viewport } from 'pixi-viewport';

interface ViewportProps {
  width?: number;
  height?: number;
  worldWidth?: number;
  worldHeight?: number;
  onViewportMount?: (viewport: Viewport) => void;
  onPixiMount?: (app: PIXI.Application) => void;
  children?: React.ReactNode;
}

export function PixiViewport({
  width,
  height,
  worldWidth = 2048,
  worldHeight = 2048,
  onViewportMount,
  onPixiMount,
  children
}: ViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<PIXI.Application | null>(null);
  const viewportRef = useRef<Viewport | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const initializePixi = async () => {
      if (!containerRef.current) return;

      try {
        // Create PIXI application
        const app = new PIXI.Application();
        await app.init({
          width: width || window.innerWidth,
          height: height || window.innerHeight,
          background: 0x10101a,
          antialias: true,
          resolution: window.devicePixelRatio || 1,
          autoDensity: true,
          resizeTo: containerRef.current
        });

        // Create viewport
        const viewport = new Viewport({
          screenWidth: app.screen.width,
          screenHeight: app.screen.height,
          worldWidth,
          worldHeight,
          events: app.renderer.events
        });

        // Configure viewport plugins
        viewport
          .drag()
          .pinch()
          .wheel()
          .decelerate()
          .clamp({
            left: -worldWidth / 4,
            right: worldWidth + worldWidth / 4,
            top: -worldHeight / 4,
            bottom: worldHeight + worldHeight / 4
          })
          .clampZoom({
            minScale: 0.1,
            maxScale: 10
          });

        // Set initial position and zoom
        viewport.moveCenter(worldWidth / 2, worldHeight / 2);
        viewport.setZoom(0.5);

        // Add viewport to stage
        app.stage.addChild(viewport);

        // Store references
        appRef.current = app;
        viewportRef.current = viewport;

        // Mount to DOM
        containerRef.current.appendChild(app.view as HTMLCanvasElement);

        // Notify parent components
        onPixiMount?.(app);
        onViewportMount?.(viewport);

        setIsInitialized(true);
        setError(null);

      } catch (err) {
        console.error('Failed to initialize PIXI:', err);
        setError(err instanceof Error ? err.message : 'Failed to initialize graphics engine');
      }
    };

    initializePixi();

    // Cleanup
    return () => {
      if (appRef.current) {
        appRef.current.destroy(true, { children: true, texture: true });
        appRef.current = null;
      }
      if (viewportRef.current) {
        viewportRef.current = null;
      }
    };
  }, [width, height, worldWidth, worldHeight, onViewportMount, onPixiMount]);

  // Handle window resize
  useEffect(() => {
    const handleResize = () => {
      if (appRef.current && viewportRef.current && containerRef.current) {
        const newWidth = width || containerRef.current.clientWidth;
        const newHeight = height || containerRef.current.clientHeight;
        
        appRef.current.renderer.resize(newWidth, newHeight);
        viewportRef.current.resize(newWidth, newHeight);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [width, height]);

  const containerStyle: React.CSSProperties = {
    width: width ? `${width}px` : '100%',
    height: height ? `${height}px` : '100%',
    position: 'relative',
    overflow: 'hidden',
    background: '#10101a'
  };

  if (error) {
    return (
      <div style={containerStyle}>
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          color: '#ff6b6b',
          textAlign: 'center',
          padding: '20px',
          background: 'rgba(0, 0, 0, 0.8)',
          borderRadius: '8px',
          border: '1px solid #ff6b6b'
        }}>
          <h3>Graphics Engine Error</h3>
          <p>{error}</p>
          <p style={{ fontSize: '14px', marginTop: '10px', color: '#888' }}>
            Check browser console for details
          </p>
        </div>
        {children}
      </div>
    );
  }

  if (!isInitialized) {
    return (
      <div style={containerStyle}>
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          color: '#ffffff',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '18px', marginBottom: '10px' }}>Initializing V8 Engine...</div>
          <div style={{ 
            width: '40px', 
            height: '40px', 
            border: '3px solid rgba(255, 255, 255, 0.1)', 
            borderTop: '3px solid #0088ff',
            borderRadius: '50%',
            margin: '0 auto',
            animation: 'spin 1s linear infinite'
          }} />
        </div>
        {children}
        <style>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  return (
    <div style={containerStyle}>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
      {children}
    </div>
  );
}

// Export viewport utilities
export const ViewportUtils = {
  centerOn: (viewport: Viewport, x: number, y: number) => {
    viewport.moveCenter(x, y);
  },
  
  zoomTo: (viewport: Viewport, scale: number) => {
    viewport.setZoom(scale, true);
  },
  
  fitWorld: (viewport: Viewport) => {
    viewport.fitWorld();
  },
  
  getVisibleBounds: (viewport: Viewport) => {
    return viewport.getVisibleBounds();
  }
};