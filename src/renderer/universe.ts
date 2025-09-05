import * as PIXI from 'pixi.js';
import { Vector2 } from '../physics/engine';
import { 
  OrganicAgentVisual, 
  AtmosphericBackground, 
  CelShaderFilter,
  OrganicAgentConfig 
} from './visual-style';
import { JellyfishAgent, JellyfishConfig } from './jellyfish-agent';

export interface AgentVisual {
  container: PIXI.Container;
  core: PIXI.Graphics;
  glow: PIXI.Graphics;
  trail: PIXI.Graphics;
  lastPositions: Vector2[];
  lastVelocities: Vector2[];
  organic?: OrganicAgentVisual;
  jellyfish?: JellyfishAgent;
}

export class UniverseRenderer {
  app!: PIXI.Application;
  viewport!: PIXI.Container;
  worldContainer!: PIXI.Container;
  agents: Map<string, AgentVisual> = new Map();
  grid!: PIXI.Graphics;
  atmosphericBg?: AtmosphericBackground;
  celShader?: CelShaderFilter;
  useOrganicStyle: boolean = true; // Toggle for new visual style
  useJellyfishMode: boolean = true; // Toggle for jellyfish mode
  private initialized = false;

  async initialize(container: HTMLElement): Promise<void> {
    this.app = new PIXI.Application();
    
    await this.app.init({
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: 0x0a0a0a,
      antialias: true,
      resolution: window.devicePixelRatio || 1,
      autoDensity: true
    });
    
    container.innerHTML = '';
    container.appendChild(this.app.canvas as HTMLCanvasElement);
    
    // Create viewport for camera control
    this.viewport = new PIXI.Container();
    this.app.stage.addChild(this.viewport);
    
    // Create world container that moves with camera
    this.worldContainer = new PIXI.Container();
    this.viewport.addChild(this.worldContainer);
    
    // Add atmospheric background if using organic style
    if (this.useOrganicStyle) {
      this.atmosphericBg = new AtmosphericBackground(
        this.app.screen.width * 2,
        this.app.screen.height * 2
      );
      this.atmosphericBg.container.position.set(-this.app.screen.width / 2, -this.app.screen.height / 2);
      this.worldContainer.addChild(this.atmosphericBg.container);
      
      // Apply cel shader to world container
      this.celShader = new CelShaderFilter();
      // Apply selectively to avoid performance issues
      // this.worldContainer.filters = [this.celShader];
    } else {
      this.createSubtleBackground();
    }
    
    this.createGrid();
    
    window.addEventListener('resize', () => this.handleResize());
    
    this.initialized = true;
    console.log('Universe renderer initialized');
  }

  private createSubtleBackground(): void {
    const gradient = new PIXI.Graphics();
    
    const centerX = this.app.screen.width / 2;
    const centerY = this.app.screen.height / 2;
    const radius = Math.max(this.app.screen.width, this.app.screen.height);
    
    gradient.circle(centerX, centerY, radius);
    gradient.fill({ color: 0x0a1020, alpha: 0.3 });
    
    gradient.filters = [new PIXI.BlurFilter({ strength: 50 })];
    
    this.worldContainer.addChild(gradient);
  }

  private createGrid(): void {
    this.grid = new PIXI.Graphics();
    const gridSize = 100;
    const gridExtent = 5000; // Large grid to show world boundaries
    
    this.grid.moveTo(0, 0);
    
    for (let x = -gridExtent; x <= gridExtent; x += gridSize) {
      this.grid.moveTo(x, -gridExtent);
      this.grid.lineTo(x, gridExtent);
    }
    
    for (let y = -gridExtent; y <= gridExtent; y += gridSize) {
      this.grid.moveTo(-gridExtent, y);
      this.grid.lineTo(gridExtent, y);
    }
    
    this.grid.stroke({ width: 1, color: 0x1a1a2a, alpha: 0.3 });
    
    // Add origin markers
    this.grid.circle(0, 0, 5);
    this.grid.fill({ color: 0xFF0000, alpha: 0.5 });
    
    this.worldContainer.addChild(this.grid);
  }

  createAgentVisual(id: string, color?: number): AgentVisual {
    const container = new PIXI.Container();
    
    // Use provided color or generate from ID
    if (!color) {
      const agentNumber = parseInt(id.split('_')[1] || '0');
      const hue = (agentNumber * 36) % 360;
      color = this.hslToHex(hue, 100, 50);
    }
    
    let visual: AgentVisual;
    
    if (this.useJellyfishMode) {
      // Create jellyfish visual
      const config: JellyfishConfig = {
        baseColor: color,
        glowColor: this.lightenColor(color),
        size: 20,
        tendrilCount: 8,
        historyLength: 30
      };
      
      const jellyfish = new JellyfishAgent(config);
      container.addChild(jellyfish.container);
      
      // Create minimal graphics for compatibility
      const core = new PIXI.Graphics();
      const glow = new PIXI.Graphics();
      const trail = new PIXI.Graphics();
      
      visual = {
        container,
        core,
        glow,
        trail,
        lastPositions: [],
        lastVelocities: [],
        jellyfish
      };
    } else if (this.useOrganicStyle) {
      // Create organic balloon-like visual
      const config: OrganicAgentConfig = {
        baseColor: color,
        glowColor: this.lightenColor(color),
        size: 15,
        complexity: 3 + Math.floor(Math.random() * 3)
      };
      
      const organic = new OrganicAgentVisual(config);
      container.addChild(organic.container);
      
      // Create minimal graphics for compatibility
      const core = new PIXI.Graphics();
      const glow = new PIXI.Graphics();
      const trail = new PIXI.Graphics();
      
      visual = {
        container,
        core,
        glow,
        trail,
        lastPositions: [],
        lastVelocities: [],
        organic
      };
    } else {
      // Original visual style
      const glow = new PIXI.Graphics();
      glow.circle(0, 0, 20);
      glow.fill({ color, alpha: 0.3 });
      const glowFilter = new PIXI.BlurFilter({ strength: 8 });
      glow.filters = [glowFilter];
      container.addChild(glow);
      
      const core = new PIXI.Graphics();
      const agentNumber = parseInt(id.split('_')[1] || '0');
      const hue = (agentNumber * 36) % 360;
      core.circle(0, 0, 8);
      core.fill({ color: this.hslToHex(hue, 100, 70) });
      core.circle(0, 0, 12);
      core.fill({ color, alpha: 0.5 });
      container.addChild(core);
      
      const innerCore = new PIXI.Graphics();
      innerCore.circle(0, 0, 4);
      innerCore.fill({ color: 0xFFFFFF, alpha: 0.9 });
      container.addChild(innerCore);
      
      const trail = new PIXI.Graphics();
      container.addChildAt(trail, 0);
      
      visual = {
        container,
        core,
        glow,
        trail,
        lastPositions: [],
        lastVelocities: []
      };
    }
    
    return visual;
  }
  
  private lightenColor(color: number): number {
    const r = Math.min(255, ((color >> 16) & 0xFF) + 50);
    const g = Math.min(255, ((color >> 8) & 0xFF) + 50);
    const b = Math.min(255, (color & 0xFF) + 50);
    return (r << 16) | (g << 8) | b;
  }

  syncWithPhysics(physicsState: Map<string, Vector2>, agentData?: Map<string, any>): void {
    if (!this.initialized) return;
    
    // Update atmospheric background if present
    if (this.atmosphericBg) {
      this.atmosphericBg.update(0.016); // Assuming 60fps
    }
    
    physicsState.forEach((pos, id) => {
      let visual = this.agents.get(id);
      
      if (!visual) {
        // Get agent color from role if available
        let color: number | undefined;
        if (agentData && agentData.has(id)) {
          const agent = agentData.get(id);
          color = agent.getRoleColor();
        }
        visual = this.createAgentVisual(id, color);
        this.agents.set(id, visual);
        this.worldContainer.addChild(visual.container);
      }
      
      if (visual.lastPositions.length > 0) {
        const lastPos = visual.lastPositions[visual.lastPositions.length - 1];
        const dx = pos.x - lastPos.x;
        const dy = pos.y - lastPos.y;
        const speed = Math.sqrt(dx * dx + dy * dy);
        
        if (speed > 0.1) {
          this.updateTrail(visual, pos);
        }
      }
      
      visual.lastPositions.push({ ...pos });
      if (visual.lastPositions.length > 20) {
        visual.lastPositions.shift();
      }
      
      // Calculate velocity for visuals
      let velocity = { x: 0, y: 0 };
      if (visual.lastPositions.length > 0) {
        const lastPos = visual.lastPositions[visual.lastPositions.length - 1];
        velocity = {
          x: pos.x - lastPos.x,
          y: pos.y - lastPos.y
        };
      }
      
      visual.container.position.set(pos.x, pos.y);
      
      // Update jellyfish visual if present
      if (visual.jellyfish) {
        visual.jellyfish.update(pos, velocity, 0.016); // Assuming 60fps
      } 
      // Update organic visual if present
      else if (visual.organic) {
        visual.organic.update(0.016, velocity);
      } else if (!this.useOrganicStyle && !this.useJellyfishMode) {
        // Original pulse animation
        const time = Date.now() / 1000;
        const pulse = Math.sin(time * 2 + parseInt(id.split('_')[1] || '0')) * 0.1 + 1;
        visual.core.scale.set(pulse);
      }
    });
    
    const toRemove: string[] = [];
    this.agents.forEach((visual, id) => {
      if (!physicsState.has(id)) {
        this.worldContainer.removeChild(visual.container);
        toRemove.push(id);
      }
    });
    
    toRemove.forEach(id => this.agents.delete(id));
  }

  private updateTrail(visual: AgentVisual, currentPos: Vector2): void {
    visual.trail.clear();
    
    if (visual.lastPositions.length < 2) return;
    
    const agentNumber = Array.from(this.agents.keys()).indexOf(
      Array.from(this.agents.entries()).find(([_, v]) => v === visual)?.[0] || ''
    );
    const hue = (agentNumber * 36) % 360;
    const color = this.hslToHex(hue, 100, 50);
    
    for (let i = 1; i < visual.lastPositions.length; i++) {
      const alpha = (i / visual.lastPositions.length) * 0.5;
      const width = (i / visual.lastPositions.length) * 3;
      
      const prev = visual.lastPositions[i - 1];
      const curr = visual.lastPositions[i];
      
      const localPrevX = prev.x - currentPos.x;
      const localPrevY = prev.y - currentPos.y;
      const localCurrX = curr.x - currentPos.x;
      const localCurrY = curr.y - currentPos.y;
      
      visual.trail.moveTo(localPrevX, localPrevY);
      visual.trail.lineTo(localCurrX, localCurrY);
      visual.trail.stroke({ width, color, alpha });
    }
  }

  private hslToHex(h: number, s: number, l: number): number {
    h = h / 360;
    s = s / 100;
    l = l / 100;
    
    let r, g, b;
    
    if (s === 0) {
      r = g = b = l;
    } else {
      const hue2rgb = (p: number, q: number, t: number): number => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1/6) return p + (q - p) * 6 * t;
        if (t < 1/2) return q;
        if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
        return p;
      };
      
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      r = hue2rgb(p, q, h + 1/3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1/3);
    }
    
    return (Math.round(r * 255) << 16) + (Math.round(g * 255) << 8) + Math.round(b * 255);
  }

  private handleResize(): void {
    this.app.renderer.resize(window.innerWidth, window.innerHeight);
    
    // Don't recreate everything on resize, just update the renderer size
    // The camera controller will handle viewport adjustments
  }

  render(): void {
    
  }

  dispose(): void {
    this.agents.forEach(visual => {
      visual.container.destroy(true);
    });
    this.agents.clear();
    
    if (this.app) {
      this.app.destroy(true, { children: true });
    }
    
    this.initialized = false;
  }
}