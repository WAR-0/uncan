import { PhysicsEngine } from './physics/engine';
import { UniverseRenderer } from './renderer/universe';
import { TerritoryMapper } from './territories/mapper';
import { CameraController } from './camera/controller';
import { RTSController } from './controls/rts-controller';

class UniverseApplication {
  private physics: PhysicsEngine;
  private renderer: UniverseRenderer;
  private territories: TerritoryMapper;
  private camera: CameraController | null = null;
  private rtsController: RTSController | null = null;
  private animationId: number = 0;
  private lastTime: number = 0;
  private physicsStartTime: number = 0;
  private physicsTime: number = 0;
  private renderStartTime: number = 0;
  private renderTime: number = 0;

  constructor() {
    this.physics = new PhysicsEngine();
    this.renderer = new UniverseRenderer();
    this.territories = new TerritoryMapper();
  }

  async initialize(): Promise<void> {
    const loadingElement = document.getElementById('loading');
    const appElement = document.getElementById('app');
    
    if (!appElement) {
      throw new Error('App element not found');
    }
    
    if (loadingElement) {
      loadingElement.textContent = 'Initializing Physics Engine...';
    }
    
    await this.physics.initialize();
    
    if (loadingElement) {
      loadingElement.textContent = 'Creating Universe...';
    }
    
    await this.renderer.initialize(appElement);
    
    if (loadingElement) {
      loadingElement.textContent = 'Mapping Territories...';
    }
    
    await this.territories.initialize();
    this.territories.renderTerritories(this.renderer.worldContainer);
    
    // Initialize camera controller
    this.camera = new CameraController(this.renderer.viewport, this.renderer.app);
    
    // Set universe boundaries based on territory bounds
    const bounds = this.territories.getBounds();
    this.camera.setBoundaries(bounds.minX, bounds.maxX, bounds.minY, bounds.maxY);
    
    // Center camera on the territories
    this.camera.fitToArea(
      bounds.minX,
      bounds.minY,
      bounds.maxX - bounds.minX,
      bounds.maxY - bounds.minY
    );
    
    // Initialize RTS controller
    this.rtsController = new RTSController(
      this.renderer.app,
      this.camera,
      this.renderer.worldContainer
    );
    
    // Register agents with RTS controller
    this.physics.getAgents().forEach((agent, id) => {
      const pos = agent.getPosition();
      this.rtsController.registerAgent(id, pos);
    });
    
    // Handle RTS commands
    this.rtsController.onCommand((command) => {
      if (command.type === 'move') {
        this.physics.commandAgents(command.agents, command.target);
      }
    });
    
    // Handle selection changes
    this.rtsController.onSelection((selected) => {
      console.log('Selected agents:', selected);
      // Update agent selection state
      this.physics.getAgents().forEach((agent, id) => {
        agent.setSelected(selected.includes(id));
      });
    });
    
    if (loadingElement) {
      loadingElement.style.display = 'none';
    }
    
    // Show controls hint
    this.showControlsHint();
    
    const metricsElement = document.getElementById('metrics');
    if (metricsElement) {
      metricsElement.style.display = 'block';
    }
    
    this.lastTime = performance.now();
    this.gameLoop();
  }

  private gameLoop = (): void => {
    const currentTime = performance.now();
    const deltaTime = Math.min((currentTime - this.lastTime) / 1000, 0.1);
    this.lastTime = currentTime;
    
    this.physicsStartTime = performance.now();
    this.physics.update(deltaTime);
    this.physicsTime = performance.now() - this.physicsStartTime;
    
    this.renderStartTime = performance.now();
    const positions = this.physics.getAgentPositions();
    const agents = this.physics.getAgents();
    this.renderer.syncWithPhysics(positions, agents);
    
    // Update camera
    if (this.camera) {
      this.camera.update(deltaTime);
    }
    
    // Update RTS controller with agent positions
    if (this.rtsController) {
      this.physics.getAgents().forEach((agent, id) => {
        const pos = agent.getPosition();
        this.rtsController.updateAgentPosition(id, pos);
      });
      this.rtsController.update(deltaTime);
    }
    
    this.renderTime = performance.now() - this.renderStartTime;
    
    this.updateMetrics();
    
    this.animationId = requestAnimationFrame(this.gameLoop);
  };
  
  private showControlsHint(): void {
    const hint = document.createElement('div');
    hint.id = 'controls-hint';
    hint.style.cssText = `
      position: fixed;
      bottom: 20px;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(0, 0, 0, 0.8);
      color: #00ff00;
      padding: 15px 20px;
      border-radius: 8px;
      border: 1px solid #00ff00;
      font-family: 'SF Mono', Monaco, monospace;
      font-size: 14px;
      z-index: 1000;
      pointer-events: none;
      animation: fadeIn 0.5s;
    `;
    
    hint.innerHTML = `
      <strong>Camera:</strong> Scroll zoom | Shift+Drag pan | WASD move<br>
      <strong>RTS:</strong> Left-click select | Right-click command | Drag box-select | Ctrl+1-9 groups
    `;
    
    document.body.appendChild(hint);
    
    // Add fade animation
    const style = document.createElement('style');
    style.textContent = `
      @keyframes fadeIn {
        from { opacity: 0; transform: translateX(-50%) translateY(20px); }
        to { opacity: 1; transform: translateX(-50%) translateY(0); }
      }
    `;
    document.head.appendChild(style);
    
    // Remove hint after 10 seconds
    setTimeout(() => {
      hint.style.animation = 'fadeIn 0.5s reverse';
      setTimeout(() => hint.remove(), 500);
    }, 10000);
  };

  private updateMetrics(): void {
    const fpsElement = document.getElementById('fps');
    const agentCountElement = document.getElementById('agentCount');
    const physicsTimeElement = document.getElementById('physicsTime');
    const renderTimeElement = document.getElementById('renderTime');
    
    if (fpsElement) {
      fpsElement.textContent = this.physics.getFPS().toString();
    }
    if (agentCountElement) {
      agentCountElement.textContent = this.physics.getAgentCount().toString();
    }
    if (physicsTimeElement) {
      physicsTimeElement.textContent = this.physicsTime.toFixed(2);
    }
    if (renderTimeElement) {
      renderTimeElement.textContent = this.renderTime.toFixed(2);
    }
  }

  dispose(): void {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
    this.physics.dispose();
    this.renderer.dispose();
  }
}

async function main() {
  console.log('Starting Uncan.AI V7 - Visual Development Universe');
  
  const app = new UniverseApplication();
  
  try {
    await app.initialize();
    console.log('Universe running at 60 FPS with PixiJS rendering');
  } catch (error) {
    console.error('Failed to initialize:', error);
    const loadingElement = document.getElementById('loading');
    if (loadingElement) {
      loadingElement.textContent = 'Failed to initialize. Check console for details.';
      loadingElement.style.color = '#ff0000';
    }
  }
}

main();