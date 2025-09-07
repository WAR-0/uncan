import React, { useEffect, useRef } from 'react';
import * as PIXI from 'pixi.js';
import { FilesystemMonitor, FileActivityEvent } from './core/heatmap';

function App() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    // 1. Initialize a clean PixiJS Application
    const app = new PIXI.Application();
    app.init({
      width: window.innerWidth,
      height: window.innerHeight,
      background: 0x10101a, // A dark blue-ish background
      antialias: true,
      resizeTo: window,
    }).then(() => {
        if (containerRef.current) {
            containerRef.current.appendChild(app.view as HTMLCanvasElement);
        }
    });

    // 2. Add a simple status text
    const statusText = new PIXI.Text('Uncan V8 - Awaiting Components', {
      fill: 0x445577,
      fontSize: 18,
      fontFamily: 'monospace',
    });
    statusText.anchor.set(0.5);
    statusText.position.set(app.screen.width / 2, app.screen.height / 2);
    app.stage.addChild(statusText);

    // 3. Initialize the simplified FilesystemMonitor
    const fsMonitor = new FilesystemMonitor();

    // 4. Log file activity to the console (for now)
    fsMonitor.on('activity', (event: FileActivityEvent) => {
      console.log(`File Activity: ${event.type} - ${event.path}`);
      // In the future, this will feed our simulation components
    });

    // Cleanup function
    return () => {
      fsMonitor.stop();
      app.destroy(true, { children: true, texture: true, baseTexture: true });
    };
  }, []);

  return <div ref={containerRef} style={{ width: '100vw', height: '100vh', overflow: 'hidden' }} />;
}

export default App;
