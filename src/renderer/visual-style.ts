import * as PIXI from 'pixi.js';

// Simple posterization effect for PixiJS v8
// We'll use ColorMatrixFilter for now as custom shaders are complex in v8
export class CelShaderFilter extends PIXI.ColorMatrixFilter {
  constructor() {
    super();
    // Apply posterization effect through color matrix
    this.contrast(1.5); // Increase contrast for cel-shaded look
    this.brightness(1.1); // Slight brightness boost
  }
}

export interface OrganicAgentConfig {
  baseColor: number;
  glowColor: number;
  size: number;
  complexity: number;
}

export class OrganicAgentVisual {
  container: PIXI.Container;
  core: PIXI.Graphics;
  glow: PIXI.Graphics;
  tentacles: PIXI.Graphics[];
  particles: PIXI.Container;
  
  constructor(config: OrganicAgentConfig) {
    this.container = new PIXI.Container();
    this.tentacles = [];
    
    // Create organic balloon-like core
    this.core = this.createOrganicCore(config);
    this.glow = this.createGlow(config);
    this.particles = this.createParticles(config);
    
    // Add stringy tentacles
    for (let i = 0; i < config.complexity; i++) {
      const tentacle = this.createTentacle(config);
      this.tentacles.push(tentacle);
      this.container.addChild(tentacle);
    }
    
    this.container.addChild(this.glow);
    this.container.addChild(this.core);
    this.container.addChild(this.particles);
  }
  
  private createOrganicCore(config: OrganicAgentConfig): PIXI.Graphics {
    const g = new PIXI.Graphics();
    const segments = 12;
    const angleStep = (Math.PI * 2) / segments;
    
    // Create irregular organic shape
    const points: number[] = [];
    for (let i = 0; i < segments; i++) {
      const angle = i * angleStep;
      const radiusVariation = 0.8 + Math.random() * 0.4;
      const r = config.size * radiusVariation;
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      points.push(x, y);
    }
    
    // Draw with gradient fill
    g.poly(points);
    g.fill({
      texture: this.createGradientTexture(config.baseColor),
      alpha: 0.9
    });
    
    // Add inner highlight
    g.circle(config.size * 0.2, -config.size * 0.2, config.size * 0.3);
    g.fill({ color: 0xFFFFFF, alpha: 0.3 });
    
    return g;
  }
  
  private createGlow(config: OrganicAgentConfig): PIXI.Graphics {
    const g = new PIXI.Graphics();
    
    // Multiple layered glows for ethereal effect
    for (let i = 3; i > 0; i--) {
      const size = config.size * (1 + i * 0.5);
      g.circle(0, 0, size);
      g.fill({ color: config.glowColor, alpha: 0.1 * i });
    }
    
    // Apply blur filter
    const blurFilter = new PIXI.BlurFilter({
      strength: 12,
      quality: 4
    });
    g.filters = [blurFilter];
    
    return g;
  }
  
  private createTentacle(config: OrganicAgentConfig): PIXI.Graphics {
    const g = new PIXI.Graphics();
    
    // Create stringy, organic tentacle
    const length = config.size * (1.5 + Math.random() * 2);
    const segments = 8;
    const points: { x: number; y: number }[] = [];
    
    const baseAngle = Math.random() * Math.PI * 2;
    
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const offset = Math.sin(t * Math.PI * 3) * 10;
      const x = Math.cos(baseAngle) * t * length + offset * Math.sin(baseAngle + t * 2);
      const y = Math.sin(baseAngle) * t * length + offset * Math.cos(baseAngle + t * 2);
      points.push({ x, y });
    }
    
    // Draw with varying thickness
    g.moveTo(points[0].x, points[0].y);
    
    for (let i = 1; i < points.length; i++) {
      const thickness = (1 - i / points.length) * 3;
      g.lineStyle({
        width: thickness,
        color: config.baseColor,
        alpha: 0.6 - (i / points.length) * 0.4,
        cap: 'round'
      });
      g.lineTo(points[i].x, points[i].y);
    }
    
    return g;
  }
  
  private createParticles(config: OrganicAgentConfig): PIXI.Container {
    const container = new PIXI.Container();
    
    // Add floating particles for ethereal effect
    for (let i = 0; i < 5; i++) {
      const particle = new PIXI.Graphics();
      particle.circle(0, 0, 2);
      particle.fill({ color: config.glowColor, alpha: 0.5 });
      
      const angle = Math.random() * Math.PI * 2;
      const distance = config.size + Math.random() * 20;
      particle.x = Math.cos(angle) * distance;
      particle.y = Math.sin(angle) * distance;
      
      container.addChild(particle);
    }
    
    return container;
  }
  
  private createGradientTexture(color: number): PIXI.Texture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    
    // Convert hex color to RGB
    const r = (color >> 16) & 0xFF;
    const g = (color >> 8) & 0xFF;
    const b = color & 0xFF;
    
    // Create radial gradient
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, `rgba(${r + 50}, ${g + 50}, ${b + 50}, 1)`);
    gradient.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, 1)`);
    gradient.addColorStop(1, `rgba(${r - 30}, ${g - 30}, ${b - 30}, 1)`);
    
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    
    return PIXI.Texture.from(canvas);
  }
  
  update(deltaTime: number, velocity: { x: number; y: number }): void {
    // Animate tentacles based on movement
    this.tentacles.forEach((tentacle, i) => {
      const phase = Date.now() * 0.001 + i * 0.5;
      tentacle.rotation = Math.sin(phase) * 0.1;
      
      // Stretch based on velocity
      const speed = Math.sqrt(velocity.x * velocity.x + velocity.y * velocity.y);
      tentacle.scale.x = 1 + speed * 0.001;
    });
    
    // Animate particles
    this.particles.children.forEach((particle, i) => {
      const phase = Date.now() * 0.002 + i;
      particle.alpha = 0.3 + Math.sin(phase) * 0.2;
      particle.y += Math.sin(phase) * 0.5;
    });
    
    // Pulse glow
    const pulse = Math.sin(Date.now() * 0.003) * 0.1 + 0.9;
    this.glow.scale.set(pulse);
  }
}

export class TerritoryGradientStyle {
  static createGradientFill(
    graphics: PIXI.Graphics,
    bounds: { x: number; y: number; width: number; height: number },
    color1: number,
    color2: number,
    alpha: number = 0.3
  ): void {
    // Create gradient texture
    const canvas = document.createElement('canvas');
    canvas.width = bounds.width;
    canvas.height = bounds.height;
    const ctx = canvas.getContext('2d')!;
    
    const gradient = ctx.createLinearGradient(0, 0, bounds.width, bounds.height);
    
    // Convert colors to RGB
    const r1 = (color1 >> 16) & 0xFF;
    const g1 = (color1 >> 8) & 0xFF;
    const b1 = color1 & 0xFF;
    
    const r2 = (color2 >> 16) & 0xFF;
    const g2 = (color2 >> 8) & 0xFF;
    const b2 = color2 & 0xFF;
    
    gradient.addColorStop(0, `rgba(${r1}, ${g1}, ${b1}, ${alpha})`);
    gradient.addColorStop(1, `rgba(${r2}, ${g2}, ${b2}, ${alpha * 0.5})`);
    
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, bounds.width, bounds.height);
    
    const texture = PIXI.Texture.from(canvas);
    
    graphics.rect(0, 0, bounds.width, bounds.height);
    graphics.fill({ texture, alpha: 1 });
  }
  
  static createSketchyBorder(
    graphics: PIXI.Graphics,
    bounds: { x: number; y: number; width: number; height: number },
    color: number,
    thickness: number = 2
  ): void {
    const jitter = 2;
    const segments = 20;
    
    graphics.lineStyle({
      width: thickness,
      color,
      alpha: 0.8,
      cap: 'round',
      join: 'round'
    });
    
    // Top edge with jitter
    graphics.moveTo(0, 0);
    for (let i = 0; i <= segments; i++) {
      const x = (bounds.width / segments) * i;
      const y = Math.random() * jitter - jitter / 2;
      graphics.lineTo(x, y);
    }
    
    // Right edge
    for (let i = 0; i <= segments; i++) {
      const x = bounds.width + Math.random() * jitter - jitter / 2;
      const y = (bounds.height / segments) * i;
      graphics.lineTo(x, y);
    }
    
    // Bottom edge
    for (let i = segments; i >= 0; i--) {
      const x = (bounds.width / segments) * i;
      const y = bounds.height + Math.random() * jitter - jitter / 2;
      graphics.lineTo(x, y);
    }
    
    // Left edge
    for (let i = segments; i >= 0; i--) {
      const x = Math.random() * jitter - jitter / 2;
      const y = (bounds.height / segments) * i;
      graphics.lineTo(x, y);
    }
  }
}

export class AtmosphericBackground {
  container: PIXI.Container;
  private nebulas: PIXI.Graphics[];
  
  constructor(width: number, height: number) {
    this.container = new PIXI.Container();
    this.nebulas = [];
    
    // Create multiple nebula layers
    for (let i = 0; i < 3; i++) {
      const nebula = this.createNebula(width, height, i);
      this.nebulas.push(nebula);
      this.container.addChild(nebula);
    }
  }
  
  private createNebula(width: number, height: number, layer: number): PIXI.Graphics {
    const g = new PIXI.Graphics();
    
    // Create organic nebula shapes
    const numShapes = 5 + layer * 2;
    
    for (let i = 0; i < numShapes; i++) {
      const x = Math.random() * width;
      const y = Math.random() * height;
      const radius = 100 + Math.random() * 200;
      
      // Use posterized colors
      const hue = 200 + layer * 30 + Math.random() * 60;
      const color = this.hslToHex(hue, 30, 20);
      
      // Create irregular shape
      const points: number[] = [];
      const segments = 8;
      for (let j = 0; j < segments; j++) {
        const angle = (j / segments) * Math.PI * 2;
        const r = radius * (0.7 + Math.random() * 0.6);
        points.push(
          x + Math.cos(angle) * r,
          y + Math.sin(angle) * r
        );
      }
      
      g.poly(points);
      g.fill({ color, alpha: 0.1 });
    }
    
    // Apply blur for atmosphere
    const blurFilter = new PIXI.BlurFilter({
      strength: 20 + layer * 10,
      quality: 3
    });
    g.filters = [blurFilter];
    
    return g;
  }
  
  private hslToHex(h: number, s: number, l: number): number {
    s /= 100;
    l /= 100;
    
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs((h / 60) % 2 - 1));
    const m = l - c / 2;
    
    let r = 0, g = 0, b = 0;
    
    if (h < 60) {
      r = c; g = x; b = 0;
    } else if (h < 120) {
      r = x; g = c; b = 0;
    } else if (h < 180) {
      r = 0; g = c; b = x;
    } else if (h < 240) {
      r = 0; g = x; b = c;
    } else if (h < 300) {
      r = x; g = 0; b = c;
    } else {
      r = c; g = 0; b = x;
    }
    
    r = Math.round((r + m) * 255);
    g = Math.round((g + m) * 255);
    b = Math.round((b + m) * 255);
    
    return (r << 16) | (g << 8) | b;
  }
  
  update(deltaTime: number): void {
    // Slowly animate nebula layers
    this.nebulas.forEach((nebula, i) => {
      nebula.alpha = 0.1 + Math.sin(Date.now() * 0.0001 * (i + 1)) * 0.05;
      nebula.rotation += deltaTime * 0.01 * (i + 1);
    });
  }
}