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
  private bodyDeformation: { x: number; y: number } = { x: 1, y: 1 };
  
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
    
    // Create jellyfish bell shape with deformation based on speed
    for (let i = 0; i < segments; i++) {
      const angle = (i / segments) * Math.PI * 2;
      const baseRadius = this.config.size;
      
      // Apply deformation based on movement
      let radiusX = baseRadius * this.bodyDeformation.x;
      let radiusY = baseRadius * this.bodyDeformation.y;
      
      // Bell shape modulation
      const bellShape = 1 - Math.abs(Math.sin(angle)) * 0.3;
      radiusX *= bellShape;
      radiusY *= bellShape;
      
      // Add some organic variation
      const variation = 0.9 + Math.sin(Date.now() * 0.002 + i) * 0.1;
      
      const x = Math.cos(angle) * radiusX * variation;
      const y = Math.sin(angle) * radiusY * variation;
      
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
    
    if (this.positionHistory.length < 2) return;
    
    // Draw tendrils from position history
    const tendrilsPerSegment = Math.ceil(this.config.tendrilCount / 3);
    
    for (let t = 0; t < this.config.tendrilCount; t++) {
      const tendrilOffset = (t / this.config.tendrilCount) * Math.PI * 2;
      
      // Start from current position with offset
      const startX = Math.cos(tendrilOffset) * this.config.size * 0.5;
      const startY = Math.sin(tendrilOffset) * this.config.size * 0.5;
      
      this.trailingTendrils.moveTo(startX, startY);
      
      // Draw tendril through history points
      for (let i = 0; i < this.positionHistory.length - 1; i++) {
        const point = this.positionHistory[i];
        const nextPoint = this.positionHistory[i + 1];
        
        // Calculate tendril position relative to history
        const relX = point.x - this.container.x;
        const relY = point.y - this.container.y;
        
        // Add wave motion to tendril
        const wave = Math.sin(Date.now() * 0.003 + i * 0.5 + t) * 5;
        const offsetX = Math.cos(tendrilOffset) * wave;
        const offsetY = Math.sin(tendrilOffset) * wave;
        
        // Thickness decreases with age
        const thickness = Math.max(0.5, 3 * (1 - i / this.positionHistory.length));
        
        this.trailingTendrils.lineStyle({
          width: thickness,
          color: this.config.baseColor,
          alpha: point.opacity * 0.5,
          cap: 'round'
        });
        
        // Draw with bezier curve for smoothness
        const cpX = (relX + nextPoint.x - this.container.x) / 2 + offsetX;
        const cpY = (relY + nextPoint.y - this.container.y) / 2 + offsetY;
        
        this.trailingTendrils.bezierCurveTo(
          relX + offsetX,
          relY + offsetY,
          cpX,
          cpY,
          nextPoint.x - this.container.x + offsetX,
          nextPoint.y - this.container.y + offsetY
        );
      }
    }
  }
  
  private updateForwardTentacles(): void {
    this.forwardTentacles.clear();
    
    // Only show forward tentacles when moving
    if (this.currentSpeed < 5) return;
    
    const tentacleCount = 5;
    const velocityAngle = Math.atan2(this.currentVelocity.y, this.currentVelocity.x);
    
    for (let i = 0; i < tentacleCount; i++) {
      const spreadAngle = (i - tentacleCount / 2) * 0.2;
      const angle = velocityAngle + spreadAngle;
      
      // Start point on body edge
      const startX = Math.cos(angle) * this.config.size * 0.8;
      const startY = Math.sin(angle) * this.config.size * 0.8;
      
      // Tentacle extends based on speed
      const length = this.config.size + this.currentSpeed * 0.5;
      const endX = startX + Math.cos(angle) * length;
      const endY = startY + Math.sin(angle) * length;
      
      // Draw tentacle with taper
      this.forwardTentacles.moveTo(startX, startY);
      
      // Create curved tentacle
      const segments = 8;
      for (let s = 0; s <= segments; s++) {
        const t = s / segments;
        const thickness = (1 - t) * 2.5;
        
        // Add wave motion
        const wave = Math.sin(Date.now() * 0.005 + i * 0.8 + s * 0.3) * 10 * t;
        const perpX = -Math.sin(angle) * wave;
        const perpY = Math.cos(angle) * wave;
        
        const x = startX + (endX - startX) * t + perpX;
        const y = startY + (endY - startY) * t + perpY;
        
        this.forwardTentacles.lineStyle({
          width: thickness,
          color: this.config.glowColor,
          alpha: 0.6 * (1 - t * 0.5),
          cap: 'round'
        });
        
        if (s > 0) {
          this.forwardTentacles.lineTo(x, y);
        } else {
          this.forwardTentacles.moveTo(x, y);
        }
      }
    }
  }
  
  private updateConnectionStrands(): void {
    this.connectionStrands.clear();
    
    if (this.positionHistory.length < 3) return;
    
    // Draw thin connection strands between history points
    const strandCount = 3;
    
    for (let s = 0; s < strandCount; s++) {
      const angleOffset = (s / strandCount) * Math.PI * 2;
      
      // Pick random points from history to connect
      for (let i = 0; i < this.positionHistory.length - 5; i += 5) {
        const point1 = this.positionHistory[i];
        const point2 = this.positionHistory[Math.min(i + 5, this.positionHistory.length - 1)];
        
        // Only draw if points are reasonably close
        const dx = point2.x - point1.x;
        const dy = point2.y - point1.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance < this.config.size * 4) {
          this.connectionStrands.lineStyle({
            width: 0.5,
            color: this.config.baseColor,
            alpha: Math.min(point1.opacity, point2.opacity) * 0.2,
            cap: 'round'
          });
          
          this.connectionStrands.moveTo(
            point1.x - this.container.x,
            point1.y - this.container.y
          );
          
          // Add slight curve
          const cpX = (point1.x + point2.x) / 2 - this.container.x + Math.cos(angleOffset) * 10;
          const cpY = (point1.y + point2.y) / 2 - this.container.y + Math.sin(angleOffset) * 10;
          
          this.connectionStrands.quadraticCurveTo(
            cpX, cpY,
            point2.x - this.container.x,
            point2.y - this.container.y
          );
        }
      }
    }
  }
  
  public update(position: Vector2, velocity: Vector2, deltaTime: number): void {
    // Update physics state
    this.currentVelocity = velocity;
    this.currentSpeed = Math.sqrt(velocity.x * velocity.x + velocity.y * velocity.y);
    
    // Calculate body deformation based on velocity
    const maxDeformation = 0.4;
    const deformationStrength = Math.min(this.currentSpeed / 200, 1) * maxDeformation;
    
    if (this.currentSpeed > 1) {
      const angle = Math.atan2(velocity.y, velocity.x);
      // Stretch in direction of movement
      this.bodyDeformation.x = 1 - deformationStrength * Math.abs(Math.cos(angle));
      this.bodyDeformation.y = 1 + deformationStrength * 0.5;
    } else {
      // Return to normal shape
      this.bodyDeformation.x += (1 - this.bodyDeformation.x) * 0.1;
      this.bodyDeformation.y += (1 - this.bodyDeformation.y) * 0.1;
    }
    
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
    
    // Rotate body slightly based on velocity
    if (this.currentSpeed > 1) {
      const targetRotation = Math.atan2(velocity.y, velocity.x) * 0.3;
      this.body.rotation += (targetRotation - this.body.rotation) * 0.1;
    }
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