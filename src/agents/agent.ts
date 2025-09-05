import RAPIER from '@dimforge/rapier2d-compat';
import { Vector2 } from '../physics/engine';

export type AgentRole = 'explorer' | 'builder' | 'reviewer' | 'coordinator' | 'guardian';

export interface AgentState {
  id: string;
  name: string;
  role: AgentRole;
  position: Vector2;
  velocity: Vector2;
  target?: Vector2;
  targetTerritory?: string; // Path of target territory
  health: number;
  energy: number;
  selected: boolean;
  state: 'idle' | 'moving' | 'working' | 'communicating' | 'claiming' | 'negotiating';
  currentLease?: string; // Current lease ID
}

export class Agent {
  public id: string;
  public name: string;
  public role: AgentRole;
  public body: RAPIER.RigidBody;
  public selected = false;
  public target?: Vector2;
  public targetTerritory?: string;
  public currentLease?: string;
  public state: 'idle' | 'moving' | 'working' | 'communicating' | 'claiming' | 'negotiating' = 'idle';
  
  // Agent properties
  private speed = 150;
  private stoppingDistance = 10;
  private health = 100;
  private energy = 100;
  
  constructor(id: string, name: string, role: AgentRole, body: RAPIER.RigidBody) {
    this.id = id;
    this.name = name;
    this.role = role;
    this.body = body;
  }
  
  public update(deltaTime: number): void {
    // Update movement towards target
    if (this.target) {
      const position = this.body.translation();
      const dx = this.target.x - position.x;
      const dy = this.target.y - position.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      
      if (distance > this.stoppingDistance) {
        // Move towards target
        const dirX = dx / distance;
        const dirY = dy / distance;
        
        // Apply velocity
        this.body.setLinvel({
          x: dirX * this.speed,
          y: dirY * this.speed
        }, true);
        
        this.state = 'moving';
      } else {
        // Reached target
        this.stop();
        this.target = undefined;
        this.state = 'idle';
      }
    } else if (this.state === 'idle') {
      // Gentle drift when idle
      const vel = this.body.linvel();
      this.body.setLinvel({
        x: vel.x * 0.95,
        y: vel.y * 0.95
      }, true);
    }
    
    // Update energy
    if (this.state === 'moving') {
      this.energy = Math.max(0, this.energy - deltaTime * 5);
    } else if (this.state === 'idle') {
      this.energy = Math.min(100, this.energy + deltaTime * 2);
    }
  }
  
  public moveTo(target: Vector2): void {
    this.target = target;
    this.state = 'moving';
  }
  
  public stop(): void {
    this.body.setLinvel({ x: 0, y: 0 }, true);
    this.target = undefined;
    this.state = 'idle';
  }
  
  public getPosition(): Vector2 {
    const pos = this.body.translation();
    return { x: pos.x, y: pos.y };
  }
  
  public getVelocity(): Vector2 {
    const vel = this.body.linvel();
    return { x: vel.x, y: vel.y };
  }
  
  public setSelected(selected: boolean): void {
    this.selected = selected;
  }
  
  public getState(): AgentState {
    const pos = this.body.translation();
    const vel = this.body.linvel();
    
    return {
      id: this.id,
      name: this.name,
      role: this.role,
      position: { x: pos.x, y: pos.y },
      velocity: { x: vel.x, y: vel.y },
      target: this.target,
      targetTerritory: this.targetTerritory,
      health: this.health,
      energy: this.energy,
      selected: this.selected,
      state: this.state,
      currentLease: this.currentLease
    };
  }
  
  public setTargetTerritory(territoryPath: string, position: Vector2): void {
    this.targetTerritory = territoryPath;
    this.target = position;
    this.state = 'moving';
  }
  
  public claimTerritory(): void {
    this.state = 'claiming';
  }
  
  public releaseTerritory(): void {
    this.targetTerritory = undefined;
    this.currentLease = undefined;
    this.state = 'idle';
  }
  
  public enterNegotiation(): void {
    this.state = 'negotiating';
  }
  
  public getHealth(): number {
    return this.health;
  }
  
  public getEnergy(): number {
    return this.energy;
  }
  
  public takeDamage(amount: number): void {
    this.health = Math.max(0, this.health - amount);
  }
  
  public heal(amount: number): void {
    this.health = Math.min(100, this.health + amount);
  }
  
  public getRoleColor(): number {
    switch (this.role) {
      case 'explorer': return 0x00FFFF; // Cyan
      case 'builder': return 0x00FF00;  // Green
      case 'reviewer': return 0xFFFF00; // Yellow
      case 'coordinator': return 0xFF00FF; // Magenta
      case 'guardian': return 0xFF0000; // Red
      default: return 0xFFFFFF; // White
    }
  }
}