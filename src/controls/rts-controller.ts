import * as PIXI from 'pixi.js';
import { Viewport } from 'pixi-viewport';
import { Vector2 } from '../physics/engine';

export interface Agent {
  id: string;
  position: Vector2;
  selected: boolean;
  visual?: PIXI.Container;
  selectionIndicator?: PIXI.Graphics;
}

export interface Command {
  type: 'move' | 'attack' | 'patrol' | 'hold' | 'claim';
  target: Vector2;
  agents: string[];
  territoryPath?: string;
}

export class RTSController {
  private app: PIXI.Application;
  private viewport: Viewport;
  private worldContainer: PIXI.Container;
  
  // Selection state
  private selectedAgents: Set<string> = new Set();
  private isSelecting = false;
  private selectionStart: Vector2 = { x: 0, y: 0 };
  private selectionEnd: Vector2 = { x: 0, y: 0 };
  private selectionBox?: PIXI.Graphics;
  
  // Shift key state tracking
  private shiftKeyPressed = false;
  
  // Control groups (1-9)
  private controlGroups: Map<number, Set<string>> = new Map();
  
  // Command visualization
  private commandIndicators: PIXI.Container;
  
  // Available agents registry
  private agents: Map<string, Agent> = new Map();
  
  // Callbacks
  private onCommandIssued?: (command: Command) => void;
  private onSelectionChanged?: (selected: string[]) => void;
  
  constructor(
    app: PIXI.Application,
    viewport: Viewport,
    worldContainer: PIXI.Container
  ) {
    this.app = app;
    this.viewport = viewport;
    this.worldContainer = worldContainer;
    
    // Create command indicators layer
    this.commandIndicators = new PIXI.Container();
    this.worldContainer.addChild(this.commandIndicators);
    
    // Initialize control groups
    for (let i = 1; i <= 9; i++) {
      this.controlGroups.set(i, new Set());
    }
    
    this.setupEventListeners();
  }
  
  private setupEventListeners(): void {
    const canvas = this.app.canvas as HTMLCanvasElement;
    
    // Mouse events
    canvas.addEventListener('mousedown', this.handleMouseDown.bind(this));
    canvas.addEventListener('mousemove', this.handleMouseMove.bind(this));
    canvas.addEventListener('mouseup', this.handleMouseUp.bind(this));
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    
    // Keyboard events
    document.addEventListener('keydown', this.handleKeyDown.bind(this));
    document.addEventListener('keyup', this.handleKeyUp.bind(this));
  }
  
  private handleMouseDown(e: MouseEvent): void {
    const rect = (e.target as HTMLCanvasElement).getBoundingClientRect();
    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;
    const worldPos = this.viewport.toWorld(screenX, screenY);
    
    if (e.button === 0 && !e.shiftKey) { // Left click (not camera pan)
      this.startSelection(worldPos);
    } else if (e.button === 2) { // Right click
      this.issueCommand(worldPos);
    }
  }
  
  private handleMouseMove(e: MouseEvent): void {
    if (this.isSelecting) {
      const rect = (e.target as HTMLCanvasElement).getBoundingClientRect();
      const screenX = e.clientX - rect.left;
      const screenY = e.clientY - rect.top;
      const worldPos = this.viewport.toWorld(screenX, screenY);
      
      this.updateSelection(worldPos);
    }
  }
  
  private handleMouseUp(e: MouseEvent): void {
    if (e.button === 0 && this.isSelecting) {
      this.endSelection();
    }
  }
  
  private handleKeyDown(e: KeyboardEvent): void {
    // Track shift key state
    if (e.key === 'Shift') {
      this.shiftKeyPressed = true;
    }
    
    // Control groups
    if (e.key >= '1' && e.key <= '9') {
      const group = parseInt(e.key);
      
      if (e.ctrlKey) {
        // Create control group
        this.createControlGroup(group);
      } else if (e.shiftKey) {
        // Add to control group
        this.addToControlGroup(group);
      } else {
        // Select control group
        this.selectControlGroup(group);
      }
    }
    
    // Commands
    switch (e.key.toLowerCase()) {
      case 'a':
        if (e.ctrlKey) {
          this.selectAll();
        }
        break;
      case 'escape':
        this.clearSelection();
        break;
      case 'delete':
        // Could implement agent removal here
        break;
    }
  }
  
  private handleKeyUp(e: KeyboardEvent): void {
    // Track shift key state
    if (e.key === 'Shift') {
      this.shiftKeyPressed = false;
    }
  }
  
  private startSelection(worldPos: Vector2): void {
    this.isSelecting = true;
    this.selectionStart = worldPos;
    this.selectionEnd = worldPos;
    
    // Create selection box visual
    if (!this.selectionBox) {
      this.selectionBox = new PIXI.Graphics();
      this.worldContainer.addChild(this.selectionBox);
    }
  }
  
  private updateSelection(worldPos: Vector2): void {
    this.selectionEnd = worldPos;
    
    if (this.selectionBox) {
      this.selectionBox.clear();
      
      const minX = Math.min(this.selectionStart.x, this.selectionEnd.x);
      const minY = Math.min(this.selectionStart.y, this.selectionEnd.y);
      const width = Math.abs(this.selectionEnd.x - this.selectionStart.x);
      const height = Math.abs(this.selectionEnd.y - this.selectionStart.y);
      
      // Draw selection rectangle
      this.selectionBox.rect(minX, minY, width, height);
      this.selectionBox.stroke({ width: 2, color: 0x00FF00, alpha: 0.8 });
      this.selectionBox.rect(minX, minY, width, height);
      this.selectionBox.fill({ color: 0x00FF00, alpha: 0.1 });
    }
  }
  
  private endSelection(): void {
    this.isSelecting = false;
    
    // Calculate selection bounds
    const minX = Math.min(this.selectionStart.x, this.selectionEnd.x);
    const minY = Math.min(this.selectionStart.y, this.selectionEnd.y);
    const maxX = Math.max(this.selectionStart.x, this.selectionEnd.x);
    const maxY = Math.max(this.selectionStart.y, this.selectionEnd.y);
    
    // Clear previous selection unless shift is held
    if (!this.isShiftHeld()) {
      this.clearSelection();
    }
    
    // Select agents in box
    const threshold = 5; // Min selection size
    if (Math.abs(maxX - minX) > threshold || Math.abs(maxY - minY) > threshold) {
      // Box selection
      this.agents.forEach(agent => {
        if (agent.position.x >= minX && agent.position.x <= maxX &&
            agent.position.y >= minY && agent.position.y <= maxY) {
          this.selectAgent(agent.id);
        }
      });
    } else {
      // Click selection - find nearest agent
      const clickPos = this.selectionStart;
      let nearestAgent: Agent | undefined;
      let nearestDist = 50; // Max click distance
      
      this.agents.forEach(agent => {
        const dist = Math.sqrt(
          Math.pow(agent.position.x - clickPos.x, 2) +
          Math.pow(agent.position.y - clickPos.y, 2)
        );
        
        if (dist < nearestDist) {
          nearestDist = dist;
          nearestAgent = agent;
        }
      });
      
      if (nearestAgent) {
        const agentId = nearestAgent.id;
        if (this.isShiftHeld()) {
          // Toggle selection
          if (this.selectedAgents.has(agentId)) {
            this.deselectAgent(agentId);
          } else {
            this.selectAgent(agentId);
          }
        } else {
          this.clearSelection();
          this.selectAgent(agentId);
        }
      }
    }
    
    // Clear selection box
    if (this.selectionBox) {
      this.selectionBox.clear();
    }
    
    // Notify selection change
    if (this.onSelectionChanged) {
      this.onSelectionChanged(Array.from(this.selectedAgents));
    }
  }
  
  private selectAgent(agentId: string): void {
    const agent = this.agents.get(agentId);
    if (!agent) return;
    
    this.selectedAgents.add(agentId);
    agent.selected = true;
    
    // Add selection indicator
    if (agent.visual && !agent.selectionIndicator) {
      agent.selectionIndicator = new PIXI.Graphics();
      agent.selectionIndicator.circle(0, 0, 20);
      agent.selectionIndicator.stroke({ width: 2, color: 0x00FF00 });
      
      // Add pulsing animation
      agent.visual.addChildAt(agent.selectionIndicator, 0);
    }
    
    this.updateAgentVisual(agent);
  }
  
  private deselectAgent(agentId: string): void {
    const agent = this.agents.get(agentId);
    if (!agent) return;
    
    this.selectedAgents.delete(agentId);
    agent.selected = false;
    
    // Remove selection indicator
    if (agent.selectionIndicator && agent.visual) {
      agent.visual.removeChild(agent.selectionIndicator);
      agent.selectionIndicator = undefined;
    }
    
    this.updateAgentVisual(agent);
  }
  
  private clearSelection(): void {
    this.selectedAgents.forEach(agentId => {
      this.deselectAgent(agentId);
    });
    this.selectedAgents.clear();
  }
  
  private selectAll(): void {
    this.agents.forEach(agent => {
      this.selectAgent(agent.id);
    });
    
    if (this.onSelectionChanged) {
      this.onSelectionChanged(Array.from(this.selectedAgents));
    }
  }
  
  private issueCommand(worldPos: Vector2): void {
    if (this.selectedAgents.size === 0) return;
    
    // Create command
    const command: Command = {
      type: 'move',
      target: worldPos,
      agents: Array.from(this.selectedAgents)
    };
    
    // Show command feedback
    this.showCommandFeedback(worldPos);
    
    // Issue command
    if (this.onCommandIssued) {
      this.onCommandIssued(command);
    }
  }
  
  private showCommandFeedback(worldPos: Vector2): void {
    // Create move indicator
    const indicator = new PIXI.Graphics();
    
    // Draw target marker
    indicator.circle(worldPos.x, worldPos.y, 5);
    indicator.fill({ color: 0x00FF00 });
    
    // Draw expanding ring animation
    const ring = new PIXI.Graphics();
    ring.circle(worldPos.x, worldPos.y, 10);
    ring.stroke({ width: 2, color: 0x00FF00, alpha: 0.8 });
    
    this.commandIndicators.addChild(indicator);
    this.commandIndicators.addChild(ring);
    
    // Animate and remove
    let scale = 1;
    let alpha = 0.8;
    const animate = () => {
      scale += 0.1;
      alpha -= 0.02;
      
      ring.scale.set(scale);
      ring.alpha = alpha;
      
      if (alpha > 0) {
        requestAnimationFrame(animate);
      } else {
        this.commandIndicators.removeChild(indicator);
        this.commandIndicators.removeChild(ring);
      }
    };
    
    animate();
  }
  
  private createControlGroup(group: number): void {
    this.controlGroups.set(group, new Set(this.selectedAgents));
    console.log(`Control group ${group} created with ${this.selectedAgents.size} agents`);
  }
  
  private addToControlGroup(group: number): void {
    const existingGroup = this.controlGroups.get(group) || new Set();
    this.selectedAgents.forEach(id => existingGroup.add(id));
    this.controlGroups.set(group, existingGroup);
  }
  
  private selectControlGroup(group: number): void {
    const groupAgents = this.controlGroups.get(group);
    if (!groupAgents || groupAgents.size === 0) return;
    
    this.clearSelection();
    groupAgents.forEach(agentId => {
      if (this.agents.has(agentId)) {
        this.selectAgent(agentId);
      }
    });
    
    if (this.onSelectionChanged) {
      this.onSelectionChanged(Array.from(this.selectedAgents));
    }
  }
  
  private isShiftHeld(): boolean {
    return this.shiftKeyPressed;
  }
  
  // Public API
  
  public registerAgent(id: string, position: Vector2, visual?: PIXI.Container): void {
    const agent: Agent = {
      id,
      position,
      selected: false,
      visual
    };
    
    this.agents.set(id, agent);
  }
  
  public updateAgentPosition(id: string, position: Vector2): void {
    const agent = this.agents.get(id);
    if (agent) {
      agent.position = position;
    }
  }
  
  public removeAgent(id: string): void {
    this.deselectAgent(id);
    this.agents.delete(id);
  }
  
  private updateAgentVisual(agent: Agent): void {
    if (agent.selectionIndicator) {
      // Pulse animation for selection
      const time = Date.now() / 1000;
      const pulse = Math.sin(time * 3) * 0.2 + 1;
      agent.selectionIndicator.scale.set(pulse);
    }
  }
  
  public update(_deltaTime: number): void {
    // Update selection indicators
    this.selectedAgents.forEach(agentId => {
      const agent = this.agents.get(agentId);
      if (agent) {
        this.updateAgentVisual(agent);
      }
    });
  }
  
  public onCommand(callback: (command: Command) => void): void {
    this.onCommandIssued = callback;
  }
  
  public onSelection(callback: (selected: string[]) => void): void {
    this.onSelectionChanged = callback;
  }
  
  public getSelectedAgents(): string[] {
    return Array.from(this.selectedAgents);
  }
  
  public getControlGroup(group: number): string[] {
    return Array.from(this.controlGroups.get(group) || []);
  }
}