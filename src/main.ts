import { PhysicsEngine } from './physics/engine';
import { UniverseRenderer } from './renderer/universe';
import { TerritoryMapper } from './territories/mapper';
import { RTSController } from './controls/rts-controller';
import { LeaseTestScenario } from './territories/lease-test';
import { LayerType } from './renderer/layer-manager';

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
    
    // Create canvas element
    const canvas = document.createElement('canvas');
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    appElement.innerHTML = '';
    appElement.appendChild(canvas);
    
    await this.renderer.initialize(canvas);
    
    if (loadingElement) {
      loadingElement.textContent = 'Mapping Territories...';
    }
    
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
    });
    
    // Initialize lease test scenarios
    this.leaseTest = new LeaseTestScenario(this.physics, this.territories);
    
    // Add keyboard shortcuts for test scenarios and visual style toggle
    document.addEventListener('keydown', (e) => {
      if (e.key === 'l' && e.ctrlKey) {
        console.log('Triggering Lease Competition Scenario');
        this.leaseTest?.startCompetitionScenario();
      } else if (e.key === 'p' && e.ctrlKey) {
        console.log('Triggering Lease Patrol Scenario');
        this.leaseTest?.startPatrolScenario();
      } else if (e.key === 'v' && e.ctrlKey) {
        // Toggle visual style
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
        const territoriesLayer3 = this.renderer.getTerritoriesLayer();
        if (territoriesLayer3) {
          this.territories.renderTerritories(territoriesLayer3);
        }
        
        // Show notification
        this.showStyleChangeNotification(this.renderer.useOrganicStyle);
      } else if (e.key === 'j' && e.ctrlKey) {
        // Toggle jellyfish mode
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
        
        // Show notification
        this.showJellyfishModeNotification(this.renderer.useJellyfishMode);
      } else if (e.key === 'h' && e.ctrlKey) {
        // Toggle heatmap visualization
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
        
        // Show notification
        this.showHeatmapToggleNotification(this.renderer.useHeatmap);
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
          const isVisible = this.renderer.toggleLayer(layerType);
          this.showLayerToggleNotification(layerType, isVisible);
        }
      }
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
    
    // Viewport updates automatically with pixi-viewport
    
    // Update RTS controller with agent positions
    if (this.rtsController) {
      this.physics.getAgents().forEach((agent, id) => {
        const pos = agent.getPosition();
        this.rtsController!.updateAgentPosition(id, pos);
      });
      this.rtsController.update(deltaTime);
    }
    
    this.renderTime = performance.now() - this.renderStartTime;
    
    this.updateMetrics();
    
    this.animationId = requestAnimationFrame(this.gameLoop);
  };
  
  private showHeatmapToggleNotification(enabled: boolean): void {
    const notification = document.createElement('div');
    notification.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: ${enabled ? 
        'linear-gradient(135deg, rgba(255, 68, 0, 0.9), rgba(255, 255, 0, 0.9))' : 
        'rgba(0, 0, 0, 0.9)'};
      color: white;
      padding: 20px 30px;
      border-radius: 12px;
      border: 2px solid ${enabled ? '#FF4400' : '#333333'};
      font-family: 'SF Mono', Monaco, monospace;
      font-size: 18px;
      font-weight: bold;
      z-index: 10000;
      animation: styleChangeAnim 1s ease-out;
    `;
    
    notification.textContent = `🔥 V8 Heatmap ${enabled ? 'Enabled' : 'Disabled'}`;
    
    // Add animation
    const style = document.createElement('style');
    style.textContent = `
      @keyframes styleChangeAnim {
        0% { 
          opacity: 0; 
          transform: translate(-50%, -50%) scale(0.8);
        }
        50% { 
          opacity: 1; 
          transform: translate(-50%, -50%) scale(1.1);
        }
        100% { 
          opacity: 1; 
          transform: translate(-50%, -50%) scale(1);
        }
      }
    `;
    document.head.appendChild(style);
    
    document.body.appendChild(notification);
    
    // Remove after animation
    setTimeout(() => {
      notification.style.animation = 'styleChangeAnim 0.5s ease-out reverse';
      setTimeout(() => {
        notification.remove();
        style.remove();
      }, 500);
    }, 1500);
  }
  
  private showJellyfishModeNotification(isJellyfish: boolean): void {
    const notification = document.createElement('div');
    notification.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: rgba(0, 0, 0, 0.9);
      color: ${isJellyfish ? '#7DBCDA' : '#00ff00'};
      padding: 20px 30px;
      border-radius: 12px;
      border: 2px solid ${isJellyfish ? '#7DBCDA' : '#00ff00'};
      font-family: 'SF Mono', Monaco, monospace;
      font-size: 18px;
      font-weight: bold;
      z-index: 10000;
      animation: styleChangeAnim 1s ease-out;
    `;
    
    notification.textContent = `${isJellyfish ? '🪼 Jellyfish' : '⚪ Standard'} Agent Mode`;
    
    // Add animation
    const style = document.createElement('style');
    style.textContent = `
      @keyframes styleChangeAnim {
        0% { 
          opacity: 0; 
          transform: translate(-50%, -50%) scale(0.8);
        }
        50% { 
          opacity: 1; 
          transform: translate(-50%, -50%) scale(1.1);
        }
        100% { 
          opacity: 1; 
          transform: translate(-50%, -50%) scale(1);
        }
      }
    `;
    document.head.appendChild(style);
    
    document.body.appendChild(notification);
    
    // Remove after animation
    setTimeout(() => {
      notification.style.animation = 'styleChangeAnim 0.5s ease-out reverse';
      setTimeout(() => {
        notification.remove();
        style.remove();
      }, 500);
    }, 1500);
  }
  
  private showStyleChangeNotification(isOrganic: boolean): void {
    const notification = document.createElement('div');
    notification.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: rgba(0, 0, 0, 0.9);
      color: ${isOrganic ? '#E6C07B' : '#00ff00'};
      padding: 20px 30px;
      border-radius: 12px;
      border: 2px solid ${isOrganic ? '#E6C07B' : '#00ff00'};
      font-family: 'SF Mono', Monaco, monospace;
      font-size: 18px;
      font-weight: bold;
      z-index: 10000;
      animation: styleChangeAnim 1s ease-out;
    `;
    
    notification.textContent = `${isOrganic ? '🎨 Organic' : '⚡ Original'} Visual Style`;
    
    // Add animation
    const style = document.createElement('style');
    style.textContent = `
      @keyframes styleChangeAnim {
        0% { 
          opacity: 0; 
          transform: translate(-50%, -50%) scale(0.8);
        }
        50% { 
          opacity: 1; 
          transform: translate(-50%, -50%) scale(1.1);
        }
        100% { 
          opacity: 1; 
          transform: translate(-50%, -50%) scale(1);
        }
      }
    `;
    document.head.appendChild(style);
    
    document.body.appendChild(notification);
    
    // Remove after animation
    setTimeout(() => {
      notification.style.animation = 'styleChangeAnim 0.5s ease-out reverse';
      setTimeout(() => {
        notification.remove();
        style.remove();
      }, 500);
    }, 1500);
  }
  
  private showLayerToggleNotification(layer: LayerType, visible: boolean): void {
    const notification = document.createElement('div');
    notification.style.cssText = `
      position: fixed;
      top: 80px;
      right: 20px;
      background: rgba(0, 0, 0, 0.9);
      color: ${visible ? '#00ff00' : '#ff4444'};
      padding: 10px 15px;
      border-radius: 6px;
      border: 1px solid ${visible ? '#00ff00' : '#ff4444'};
      font-family: 'SF Mono', Monaco, monospace;
      font-size: 14px;
      z-index: 10000;
      animation: slideIn 0.3s ease-out;
    `;
    
    const layerNames: { [key in LayerType]: string } = {
      [LayerType.BACKGROUND]: 'Background',
      [LayerType.GRID]: 'Grid',
      [LayerType.TERRITORIES]: 'Territories',
      [LayerType.TOPOLOGY]: 'Topology',
      [LayerType.AGENTS]: 'Agents',
      [LayerType.HEATMAP]: 'Heatmap',
      [LayerType.EFFECTS]: 'Effects',
      [LayerType.UI_OVERLAY]: 'UI Overlay'
    };
    
    notification.textContent = `${layerNames[layer]} ${visible ? 'ON' : 'OFF'}`;
    
    // Add animation
    const style = document.createElement('style');
    style.textContent = `
      @keyframes slideIn {
        from { 
          opacity: 0; 
          transform: translateX(20px);
        }
        to { 
          opacity: 1; 
          transform: translateX(0);
        }
      }
    `;
    document.head.appendChild(style);
    
    document.body.appendChild(notification);
    
    // Remove after animation
    setTimeout(() => {
      notification.style.animation = 'slideIn 0.3s ease-out reverse';
      setTimeout(() => {
        notification.remove();
        style.remove();
      }, 300);
    }, 1000);
  }
  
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
      <strong>RTS:</strong> Left-click select | Right-click command | Drag box-select | Ctrl+1-9 groups<br>
      <strong>Lease:</strong> Right-click file to claim | Ctrl+L competition | Ctrl+P patrol<br>
      <strong>Visual:</strong> Ctrl+V style | Ctrl+J jellyfish | Ctrl+H heatmap<br>
      <strong>Layers:</strong> Alt+1-8 toggle layers (BG/Grid/Terr/Topo/Agent/Heat/FX/UI)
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
    
    // Update lease statistics
    const leaseStats = this.physics.leaseManager.getStats();
    let leaseElement = document.getElementById('leaseStats');
    if (!leaseElement) {
      // Create lease stats element
      const metricsElement = document.getElementById('metrics');
      if (metricsElement) {
        leaseElement = document.createElement('div');
        leaseElement.id = 'leaseStats';
        leaseElement.style.cssText = 'margin-top: 10px; padding-top: 10px; border-top: 1px solid #333;';
        metricsElement.appendChild(leaseElement);
      }
    }
    
    if (leaseElement) {
      leaseElement.innerHTML = `
        <div>Leases: ${leaseStats.activeLeases}</div>
        <div>Conflicts: ${leaseStats.conflicts}</div>
        <div>Territories: ${leaseStats.leasedTerritories}</div>
      `;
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