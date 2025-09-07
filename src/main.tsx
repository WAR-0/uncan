import React from 'react';
import ReactDOM from 'react-dom/client';
import * as PIXI from 'pixi.js';
import { App } from './ui/App';
import { MinimalGraphManager } from './simulation/minimal-graph-manager';

// V8 engine initialization function
const initializeV8Engine = async (canvasContainer: HTMLElement): Promise<void> => {
  try {
    // Initialize PIXI Application directly in the container
    const app = new PIXI.Application();
    await app.init({ 
      resizeTo: canvasContainer,
      background: 0x10101a,
      antialias: true,
      resolution: window.devicePixelRatio || 1
    });
    
    canvasContainer.appendChild(app.view as HTMLCanvasElement);

    // Create the Minimal Graph Manager, which handles the V8 simulation
    const graphManager = new MinimalGraphManager(app);

    // Add the graph view to the stage
    app.stage.addChild(graphManager.view);

    console.log('V8 Engine initialized successfully');
    
    // Store references globally for debugging
    (window as any).__UNCAN_V8__ = {
      app,
      graphManager
    };

    return Promise.resolve();
  } catch (error) {
    console.error('V8 Engine initialization failed:', error);
    throw error;
  }
};

// Create root and render the V8 application
const root = ReactDOM.createRoot(document.getElementById('root') as HTMLElement);

root.render(
  <React.StrictMode>
    <App onCanvasMount={initializeV8Engine} />
  </React.StrictMode>
);
