import * as PIXI from 'pixi.js';
import { Vector2 } from '../physics/engine';

export interface TendrilPoint {
  x: number;
  y: number;
  age: number;
  opacity: number;
}

export interface JellyfishConfig {
  baseColor: number;
  glowColor: number;
  size: number;
  tendrilCount: number;
  historyLength: number;
}

export class JellyfishAgent {
  container: PIXI.Container;
  
  // Core body parts
  private body: PIXI.Graphics;
  private innerGlow: PIXI.Graphics;
  
  // Tendrils
  private trailingTendrils: PIXI.Graphics;
  private forwardTentacles: PIXI.Graphics;
  private connectionStrands: PIXI.Graphics;
  
  // Movement history for trailing effects
  private positionHistory: TendrilPoint[] = [];
  private velocityHistory: Vector2[] = [];
  
  // Configuration
  private config: JellyfishConfig;
  
  // Physics state
  private currentVelocity: Vector2 = { x: 0, y: 0 };
  private currentSpeed: number = 0;
  
  constructor(config: JellyfishConfig) {
    this.config = config;
    this.container = new PIXI.Container();
    
    // Create layers in order (back to front)
    this.connectionStrands = new PIXI.Graphics();
    this.trailingTendrils = new PIXI.Graphics();
    this.forwardTentacles = new PIXI.Graphics();
    this.innerGlow = new PIXI.Graphics();
    this.body = new PIXI.Graphics();
    
    this.container.addChild(this.connectionStrands);
    this.container.addChild(this.trailingTendrils);
    this.container.addChild(this.innerGlow);
    this.container.addChild(this.body);
    this.container.addChild(this.forwardTentacles);
    
    this.createInitialShape();
  }
  
  private createInitialShape(): void {
    // Create initial jellyfish bell shape
    this.updateBodyShape();
    
    // Add inner glow
    this.innerGlow.clear();
    this.innerGlow.circle(0, 0, this.config.size * 0.8);
    this.innerGlow.fill({ color: this.config.glowColor, alpha: 0.2 });
    
    const blurFilter = new PIXI.BlurFilter({
      strength: 8,
      quality: 3
    });
    this.innerGlow.filters = [blurFilter];
  }
  
  private updateBodyShape(): void {
    this.body.clear();
    
    const segments = 16;
    const points: number[] = [];
    
    // Calculate direction and speed-based elongation
    const velocityAngle = Math.atan2(this.currentVelocity.y, this.currentVelocity.x);
    const speedFactor = Math.min(this.currentSpeed / 50, 3); // Higher cap for more dramatic effect
    
    // Create teardrop/comet shape that points opposite to movement (tail behind)
    for (let i = 0; i < segments; i++) {
      const angle = (i / segments) * Math.PI * 2;
      const baseRadius = this.config.size;
      
      // Calculate how aligned this point is with movement direction
      const alignmentWithMovement = Math.cos(angle - velocityAngle);
      
      // Points behind movement (tail) extend more with speed
      // Points ahead (nose) contract more for sharper point
      let radius = baseRadius;
      
      if (this.currentSpeed > 2) {
        if (alignmentWithMovement < 0) {
          // Behind movement - create dramatic tail that extends with speed
          radius = baseRadius * (1 + speedFactor * Math.abs(alignmentWithMovement) * 3.0); // Increased from 1.5
        } else {
          // Ahead of movement - create sharp pointed nose
          radius = baseRadius * (1 - speedFactor * alignmentWithMovement * 0.6); // Increased from 0.3
        }
      }
      
      // Add organic variation
      const variation = 0.95 + Math.sin(Date.now() * 0.002 + i) * 0.05;
      
      const x = Math.cos(angle) * radius * variation;
      const y = Math.sin(angle) * radius * variation;
      
      points.push(x, y);
    }
    
    // Draw main body with gradient
    this.body.poly(points);
    this.body.fill({ 
      color: this.config.baseColor, 
      alpha: 0.6 + Math.sin(Date.now() * 0.003) * 0.1 
    });
    
    // Add edge highlight
    this.body.lineStyle({
      width: 2,
      color: this.lightenColor(this.config.baseColor),
      alpha: 0.4,
      cap: 'round',
      join: 'round'
    });
    this.body.poly(points);
  }
  
  private updateTrailingTendrils(): void {
    this.trailingTendrils.clear();
    
    if (this.positionHistory.length < 2 || this.currentSpeed < 1) return; // Lowered from 5
    
    // Draw streamlines/energy trails from the tail
    const velocityAngle = Math.atan2(this.currentVelocity.y, this.currentVelocity.x);
    const tailAngle = velocityAngle + Math.PI; // Opposite of movement
    
    // Create 3-5 streamlines emanating from the tail
    const streamlineCount = Math.min(5, 3 + Math.floor(this.currentSpeed / 30)); // More streamlines at lower speeds
    
    for (let s = 0; s < streamlineCount; s++) {
      const spreadAngle = (s - streamlineCount / 2) * 0.3;
      const angle = tailAngle + spreadAngle;
      
      // Start from tail point of body
      const startX = Math.cos(angle) * this.config.size * 0.8;
      const startY = Math.sin(angle) * this.config.size * 0.8;
      
      this.trailingTendrils.moveTo(startX, startY);
      
      // Draw streamline through recent history
      let prevX = startX;
      let prevY = startY;
      
      for (let i = 0; i < Math.min(10, this.positionHistory.length); i++) {
        const point = this.positionHistory[i];
        
        // Calculate position relative to current position (in local container space)
        // Since the container is at the agent's position, we need the offset from current position
        const relX = (point.x - this.container.x) * (1 - i * 0.08); // Gradually converge to center
        const relY = (point.y - this.container.y) * (1 - i * 0.08);
        
        // Add slight wave for organic feel
        const wave = Math.sin(Date.now() * 0.005 + s + i * 0.5) * 3;
        const offsetX = Math.cos(angle + Math.PI/2) * wave;
        const offsetY = Math.sin(angle + Math.PI/2) * wave;
        
        // Thickness and opacity decrease with distance
        const thickness = Math.max(1, (3 - i * 0.3) * (1 + this.currentSpeed / 100)); // Thicker lines
        const opacity = point.opacity * (1 - i / 10) * 0.8; // More opaque
        
        this.trailingTendrils.lineStyle({
          width: thickness,
          color: this.config.glowColor,
          alpha: opacity,
          cap: 'round'
        });
        
        // Draw smooth curve
        const cpX = (prevX + relX + offsetX) / 2;
        const cpY = (prevY + relY + offsetY) / 2;
        
        this.trailingTendrils.quadraticCurveTo(
          cpX, cpY,
          relX + offsetX,
          relY + offsetY
        );
        
        prevX = relX + offsetX;
        prevY = relY + offsetY;
      }
    }
  }
  
  private updateForwardTentacles(): void {
    this.forwardTentacles.clear();
    
    // Show direction indicator at lower speeds
    if (this.currentSpeed < 3) return; // Lowered from 10
    
    const velocityAngle = Math.atan2(this.currentVelocity.y, this.currentVelocity.x);
    
    // Draw subtle direction lines pointing forward
    const lineCount = 2;
    
    for (let i = 0; i < lineCount; i++) {
      const spreadAngle = (i - lineCount / 2 + 0.5) * 0.3;
      const angle = velocityAngle + spreadAngle;
      
      // Start from front of body
      const startX = Math.cos(angle) * this.config.size * 0.7;
      const startY = Math.sin(angle) * this.config.size * 0.7;
      
      // Extend based on speed
      const length = 10 + this.currentSpeed * 0.3;
      const endX = startX + Math.cos(angle) * length;
      const endY = startY + Math.sin(angle) * length;
      
      // Draw thin line
      this.forwardTentacles.lineStyle({
        width: 1.5,
        color: this.config.glowColor,
        alpha: 0.4,
        cap: 'round'
      });
      
      this.forwardTentacles.moveTo(startX, startY);
      this.forwardTentacles.lineTo(endX, endY);
    }
  }
  
  private updateConnectionStrands(): void {
    this.connectionStrands.clear();
    
    if (this.positionHistory.length < 3 || this.currentSpeed < 5) return; // Lowered from 20
    
    // Draw very subtle connection line through recent positions
    this.connectionStrands.lineStyle({
      width: 0.5,
      color: this.config.baseColor,
      alpha: 0.1,
      cap: 'round'
    });
    
    // Draw a simple line through last few positions
    this.connectionStrands.moveTo(0, 0); // Start from current position
    
    for (let i = 1; i < Math.min(5, this.positionHistory.length); i++) {
      const point = this.positionHistory[i];
      // Calculate relative position with decay to prevent extreme offsets
      const relX = (point.x - this.container.x) * Math.pow(0.8, i);
      const relY = (point.y - this.container.y) * Math.pow(0.8, i);
      
      this.connectionStrands.lineTo(relX, relY);
    }
  }
  
  public update(position: Vector2, velocity: Vector2, deltaTime: number): void {
    // Update physics state
    this.currentVelocity = velocity;
    this.currentSpeed = Math.sqrt(velocity.x * velocity.x + velocity.y * velocity.y);
    
    // Update position history
    this.positionHistory.unshift({
      x: position.x,
      y: position.y,
      age: 0,
      opacity: 1
    });
    
    // Age and fade history points
    for (let i = 0; i < this.positionHistory.length; i++) {
      const point = this.positionHistory[i];
      point.age += deltaTime;
      point.opacity = Math.max(0, 1 - (point.age / 2)); // Fade over 2 seconds
    }
    
    // Limit history length
    while (this.positionHistory.length > this.config.historyLength) {
      this.positionHistory.pop();
    }
    
    // Remove very faded points
    this.positionHistory = this.positionHistory.filter(p => p.opacity > 0.01);
    
    // Update velocity history
    this.velocityHistory.unshift({ ...velocity });
    if (this.velocityHistory.length > 10) {
      this.velocityHistory.pop();
    }
    
    // Update all visual components
    this.updateBodyShape();
    this.updateTrailingTendrils();
    this.updateForwardTentacles();
    this.updateConnectionStrands();
  }
  
  private lightenColor(color: number): number {
    const r = Math.min(255, ((color >> 16) & 0xFF) + 60);
    const g = Math.min(255, ((color >> 8) & 0xFF) + 60);
    const b = Math.min(255, (color & 0xFF) + 60);
    return (r << 16) | (g << 8) | b;
  }
  
  public dispose(): void {
    this.container.destroy({ children: true });
  }
}