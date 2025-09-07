import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './ui/App';
import { PhysicsEngine } from './physics/engine';
import { UniverseRenderer } from './renderer/universe';
import { TerritoryMapper } from './territories/mapper';
import { RTSController } from './controls/rts-controller';
import { LeaseTestScenario } from './territories/lease-test';
import { LayerType } from './renderer/layer-manager';
import { useUIStore } from './ui/store';
import './style.css';

class UniverseApplication {
  private physics: PhysicsEngine;
  private renderer: UniverseRenderer;
  private territories: TerritoryMapper;
  private rtsController: RTSController | null = null;
  private leaseTest: LeaseTestScenario | null = null;
  private animationId: number = 0;
  private lastTime: number = 0;
  private physicsStartTime: number = 0;
  private physicsTime: number = 0;
  private renderStartTime: number = 0;
  private renderTime: number = 0;
  
  // Temporal decoupling variables
  private physicsAccumulator: number = 0;
  private cognitionAccumulator: number = 0;
  private readonly PHYSICS_TIMESTEP: number = 0.1; // 100ms = 10Hz
  private readonly COGNITION_TIMESTEP: number = 20.0; // 20s = 0.05Hz
  private previousPhysicsState: Map<number, { x: number; y: number }> = new Map();
  private currentPhysicsState: Map<number, { x: number; y: number }> = new Map();

  constructor() {
    this.physics = new PhysicsEngine();
    this.renderer = new UniverseRenderer();
    this.territories = new TerritoryMapper();
  }

  async initialize(canvas: HTMLCanvasElement): Promise<void> {
    console.log('Initializing V8 Universe with React UI...');
    
    // Validate canvas element
    if (!canvas || !(canvas instanceof HTMLCanvasElement)) {
      throw new Error('Invalid canvas element provided to UniverseApplication.initialize');
    }
    
    await this.physics.initialize();
    await this.renderer.initialize(canvas);
    
    // Pass renderer dimensions to territory mapper for proper centering
    const { width, height } = this.renderer.app.screen;
    await this.territories.initialize(width, height);
    
    // Get the territories layer and render territories there
    const territoriesLayer = this.renderer.getTerritoriesLayer();
    if (territoriesLayer) {
      this.territories.renderTerritories(territoriesLayer);
    }
    
    // Connect physics engine with territory mapper
    this.physics.setTerritoryMapper(this.territories);
    
    // Add lease manager visuals to the territories layer
    const territoriesLayer2 = this.renderer.getTerritoriesLayer();
    if (territoriesLayer2) {
      territoriesLayer2.addChild(this.physics.leaseManager.getContainer());
    }
    
    // Configure viewport boundaries and camera position
    const bounds = this.territories.getBounds();
    this.renderer.viewport.clamp({
      left: bounds.minX,
      right: bounds.maxX,
      top: bounds.minY,
      bottom: bounds.maxY
    });
    
    // Center camera on the territories
    this.renderer.viewport.fit(
      true,
      bounds.maxX - bounds.minX,
      bounds.maxY - bounds.minY
    );
    this.renderer.viewport.moveCenter(
      (bounds.minX + bounds.maxX) / 2,
      (bounds.minY + bounds.maxY) / 2
    );
    
    // Initialize RTS controller
    this.rtsController = new RTSController(
      this.renderer.app,
      this.renderer.viewport,
      this.renderer.worldContainer
    );
    
    // Register agents with RTS controller
    this.physics.getAgents().forEach((agent, id) => {
      const pos = agent.getPosition();
      this.rtsController!.registerAgent(id, pos);
    });
    
    // Handle RTS commands
    this.rtsController.onCommand((command) => {
      if (command.type === 'move') {
        // Check if target is on a territory
        const territory = this.territories.getTerritoryAt(command.target.x, command.target.y);
        if (territory && territory.type === 'file') {
          // Command agents to claim the territory
          command.agents.forEach(agentId => {
            const agent = this.physics.agents.get(agentId);
            if (agent) {
              const centerX = territory.x + territory.width / 2;
              const centerY = territory.y + territory.height / 2;
              agent.setTargetTerritory(territory.path, { x: centerX, y: centerY });
            }
          });
        } else {
          // Normal movement
          this.physics.commandAgents(command.agents, command.target);
        }
      }
    });
    
    // Handle selection changes
    this.rtsController.onSelection((selected) => {
      console.log('Selected agents:', selected);
      // Update agent selection state
      this.physics.getAgents().forEach((agent, id) => {
        agent.setSelected(selected.includes(id));
      });
      // Update UI store
      useUIStore.getState().setSelectedAgents(selected);
    });
    
    // Initialize lease test scenarios
    this.leaseTest = new LeaseTestScenario(this.physics, this.territories);
    
    // Setup keyboard shortcuts
    this.setupKeyboardControls();
    
    // Start the game loop
    this.lastTime = performance.now();
    this.gameLoop();
    
    console.log('V8 Universe initialized with React UI');
  }
  
  private setupKeyboardControls(): void {
    document.addEventListener('keydown', (e) => {
      const store = useUIStore.getState();
      
      if (e.key === 'l' && e.ctrlKey) {
        console.log('Triggering Lease Competition Scenario');
        this.leaseTest?.startCompetitionScenario();
      } else if (e.key === 'p' && e.ctrlKey) {
        console.log('Triggering Lease Patrol Scenario');
        this.leaseTest?.startPatrolScenario();
      } else if (e.key === 'v' && e.ctrlKey) {
        // Toggle visual style
        store.toggleVisualizationMode('organic');
        this.renderer.useOrganicStyle = !this.renderer.useOrganicStyle;
        this.territories.useOrganicStyle = this.renderer.useOrganicStyle;
        console.log(`Switched to ${this.renderer.useOrganicStyle ? 'Organic' : 'Original'} visual style`);
        
        // Recreate all visuals with new style
        this.renderer.agents.forEach((visual, _id) => {
          this.renderer.layerManager.removeFromLayer(LayerType.AGENTS, visual.container);
        });
        this.renderer.agents.clear();
        
        // Recreate territory visuals
        this.territories.container.removeChildren();
        const territoriesLayer = this.renderer.getTerritoriesLayer();
        if (territoriesLayer) {
          this.territories.renderTerritories(territoriesLayer);
        }
      } else if (e.key === 'j' && e.ctrlKey) {
        // Toggle jellyfish mode
        store.toggleVisualizationMode('jellyfish');
        this.renderer.useJellyfishMode = !this.renderer.useJellyfishMode;
        console.log(`Switched to ${this.renderer.useJellyfishMode ? 'Jellyfish' : 'Standard'} agent mode`);
        
        // Recreate all agent visuals
        this.renderer.agents.forEach((visual, _id) => {
          if (visual.jellyfish) {
            visual.jellyfish.dispose();
          }
          this.renderer.layerManager.removeFromLayer(LayerType.AGENTS, visual.container);
        });
        this.renderer.agents.clear();
      } else if (e.key === 'h' && e.ctrlKey) {
        // Toggle heatmap visualization
        store.toggleVisualizationMode('heatmap');
        this.renderer.useHeatmap = !this.renderer.useHeatmap;
        console.log(`[V8] Heatmap ${this.renderer.useHeatmap ? 'enabled' : 'disabled'}`);
        
        if (this.renderer.useHeatmap) {
          // Re-initialize heatmap if turning on
          if (!this.renderer.filesystemHeatmap) {
            this.renderer.initializeHeatmap();
          }
          this.renderer.setLayerVisibility(LayerType.HEATMAP, true);
          this.renderer.setLayerVisibility(LayerType.TOPOLOGY, true);
        } else {
          // Hide heatmap and topology layers
          this.renderer.setLayerVisibility(LayerType.HEATMAP, false);
          this.renderer.setLayerVisibility(LayerType.TOPOLOGY, false);
        }
      } else if (e.key >= '1' && e.key <= '8' && e.altKey) {
        // Alt+1-8 to toggle layers
        const layerMap: { [key: string]: LayerType } = {
          '1': LayerType.BACKGROUND,
          '2': LayerType.GRID,
          '3': LayerType.TERRITORIES,
          '4': LayerType.TOPOLOGY,
          '5': LayerType.AGENTS,
          '6': LayerType.HEATMAP,
          '7': LayerType.EFFECTS,
          '8': LayerType.UI_OVERLAY
        };
        
        const layerType = layerMap[e.key];
        if (layerType) {
          this.renderer.toggleLayer(layerType);
          store.toggleLayer(layerType);
        }
      }
    });
  }

  private gameLoop = (): void => {
    const currentTime = performance.now();
    const deltaTime = Math.min((currentTime - this.lastTime) / 1000, 0.1);
    this.lastTime = currentTime;
    
    // Accumulate time for fixed timestep updates
    this.physicsAccumulator += deltaTime;
    this.cognitionAccumulator += deltaTime;
    
    // Fixed timestep physics update (10Hz)
    while (this.physicsAccumulator >= this.PHYSICS_TIMESTEP) {
      this.updatePhysics();
      this.physicsAccumulator -= this.PHYSICS_TIMESTEP;
    }
    
    // Fixed timestep cognition update (0.05Hz)
    while (this.cognitionAccumulator >= this.COGNITION_TIMESTEP) {
      this.updateCognition();
      this.cognitionAccumulator -= this.COGNITION_TIMESTEP;
    }
    
    // Calculate interpolation factor for smooth visualization
    const interpolationFactor = this.physicsAccumulator / this.PHYSICS_TIMESTEP;
    
    // Variable timestep visualization update (60Hz)
    this.updateVisualization(interpolationFactor);
    
    this.updateMetrics();
    
    this.animationId = requestAnimationFrame(this.gameLoop);
  };
  
  private updatePhysics(): void {
    console.log("Physics tick.");
    this.physicsStartTime = performance.now();
    
    // Store previous physics state for interpolation
    this.previousPhysicsState.clear();
    this.currentPhysicsState.forEach((pos, id) => {
      this.previousPhysicsState.set(id, { x: pos.x, y: pos.y });
    });
    
    // Update physics with fixed timestep
    this.physics.update(this.PHYSICS_TIMESTEP);
    
    // Store current physics state
    this.currentPhysicsState.clear();
    const positions = this.physics.getAgentPositions();
    positions.forEach((pos, id) => {
      this.currentPhysicsState.set(id, { x: pos.x, y: pos.y });
    });
    
    // Sync renderer with physics (at physics rate, not render rate)
    const agents = this.physics.getAgents();
    this.renderer.syncWithPhysics(positions, agents);
    
    this.physicsTime = performance.now() - this.physicsStartTime;
  }
  
  private updateCognition(): void {
    // This will eventually trigger agent AI and decision-making
    // For now, it's a placeholder for the 0.05Hz cognition loop
    console.log('[V8] Cognition update triggered (every 20s)');
    
    // Future: Trigger LLM calls, planning, intention updates
    // this.physics.updateAgentIntentions();
    // this.leaseTest?.evaluateStrategies();
  }
  
  private updateVisualization(interpolationFactor: number): void {
    this.renderStartTime = performance.now();
    
    // Interpolate agent positions for smooth motion
    const interpolatedPositions = new Map<number, { x: number; y: number }>();
    
    this.currentPhysicsState.forEach((currentPos, id) => {
      const prevPos = this.previousPhysicsState.get(id);
      if (prevPos) {
        // Linear interpolation between previous and current physics state
        interpolatedPositions.set(id, {
          x: prevPos.x + (currentPos.x - prevPos.x) * interpolationFactor,
          y: prevPos.y + (currentPos.y - prevPos.y) * interpolationFactor
        });
      } else {
        // No previous position, use current
        interpolatedPositions.set(id, currentPos);
      }
    });
    
    // Update renderer with interpolated positions for smooth visualization
    // Note: We pass interpolated positions for rendering, but don't call syncWithPhysics here
    // syncWithPhysics is called in updatePhysics() at the physics rate
    if (this.renderer.agents.size > 0) {
      this.renderer.agents.forEach((visual, id) => {
        const pos = interpolatedPositions.get(id);
        if (pos) {
          visual.container.position.set(pos.x, pos.y);
        }
      });
    }
    
    // Update UI store with camera position
    const store = useUIStore.getState();
    const viewportPos = this.renderer.viewport.position;
    store.setCameraPosition(viewportPos.x, viewportPos.y);
    store.setCameraZoom(this.renderer.viewport.scale.x);
    
    // Update RTS controller with interpolated positions
    if (this.rtsController) {
      interpolatedPositions.forEach((pos, id) => {
        this.rtsController!.updateAgentPosition(id, pos);
      });
      this.rtsController.update(interpolationFactor * this.PHYSICS_TIMESTEP);
    }
    
    this.renderTime = performance.now() - this.renderStartTime;
  }

  private updateMetrics(): void {
    const leaseStats = this.physics.leaseManager.getStats();
    
    // Update global metrics object for React components
    (window as any).__uncanMetrics = {
      fps: this.physics.getFPS(),
      agentCount: this.physics.getAgentCount(),
      physicsTime: this.physicsTime,
      renderTime: this.renderTime,
      activeLeases: leaseStats.activeLeases,
      conflicts: leaseStats.conflicts,
      territories: leaseStats.leasedTerritories
    };
  }

  dispose(): void {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
    this.physics.dispose();
    this.renderer.dispose();
  }
}

// Initialize React App
async function main() {
  console.log('Starting Uncan.AI V8 - Unified Visualization');
  
  // Create root element for React
  const rootElement = document.getElementById('root');
  if (!rootElement) {
    console.error('Root element not found');
    return;
  }
  
  // Create React root and render
  const root = ReactDOM.createRoot(rootElement);
  
  // Universe application will be created after canvas is ready
  let universe: UniverseApplication | null = null;
  
  root.render(
    <React.StrictMode>
      <App 
        onCanvasMount={async (container) => {
          try {
            // Create a canvas element within the container
            const canvas = document.createElement('canvas');
            canvas.style.width = '100%';
            canvas.style.height = '100%';
            canvas.style.display = 'block';
            container.appendChild(canvas);
            
            // Now create and initialize the universe application with the canvas
            universe = new UniverseApplication();
            await universe.initialize(canvas);
            console.log('V8 Universe running with React UI overlay');
          } catch (error) {
            console.error('Failed to initialize:', error);
          }
        }}
      />
    </React.StrictMode>
  );
}

main();