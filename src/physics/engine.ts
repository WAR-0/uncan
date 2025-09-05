import RAPIER from '@dimforge/rapier2d-compat';

export interface Vector2 {
  x: number;
  y: number;
}

export class PhysicsEngine {
  world!: RAPIER.World;
  agents: Map<string, RAPIER.RigidBody> = new Map();
  private initialized = false;
  private lastFrameTime = performance.now();
  private frameCount = 0;
  private fps = 60;

  async initialize(): Promise<void> {
    await RAPIER.init();
    
    const gravity = { x: 0.0, y: 0.0 };
    this.world = new RAPIER.World(gravity);
    
    this.spawnTestAgents(10);
    this.initialized = true;
    
    console.log('Physics engine initialized with', this.agents.size, 'agents');
  }

  private spawnTestAgents(count: number): void {
    const canvasWidth = window.innerWidth || 800;
    const canvasHeight = window.innerHeight || 600;
    
    for (let i = 0; i < count; i++) {
      const rigidBodyDesc = RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(
          Math.random() * canvasWidth * 0.8 + canvasWidth * 0.1,
          Math.random() * canvasHeight * 0.8 + canvasHeight * 0.1
        );
      
      const rigidBody = this.world.createRigidBody(rigidBodyDesc);
      
      const colliderDesc = RAPIER.ColliderDesc.ball(8.0);
      this.world.createCollider(colliderDesc, rigidBody);
      
      const velocity = {
        x: (Math.random() - 0.5) * 100,
        y: (Math.random() - 0.5) * 100
      };
      rigidBody.setLinvel(velocity, true);
      
      const agentId = `agent_${i}`;
      this.agents.set(agentId, rigidBody);
    }
  }

  update(deltaTime: number): void {
    if (!this.initialized) return;
    
    this.world.step();
    
    this.applyBoundaryForces(deltaTime);
    
    this.updateMetrics();
  }

  private applyBoundaryForces(deltaTime: number): void {
    const canvasWidth = window.innerWidth || 800;
    const canvasHeight = window.innerHeight || 600;
    const margin = 50;
    const repulsionStrength = 50;
    
    this.agents.forEach((body) => {
      const position = body.translation();
      const velocity = body.linvel();
      
      let forceX = 0;
      let forceY = 0;
      
      if (position.x < margin) {
        forceX = repulsionStrength * (1 - position.x / margin);
      } else if (position.x > canvasWidth - margin) {
        forceX = -repulsionStrength * (1 - (canvasWidth - position.x) / margin);
      }
      
      if (position.y < margin) {
        forceY = repulsionStrength * (1 - position.y / margin);
      } else if (position.y > canvasHeight - margin) {
        forceY = -repulsionStrength * (1 - (canvasHeight - position.y) / margin);
      }
      
      if (forceX !== 0 || forceY !== 0) {
        body.applyImpulse({ x: forceX * deltaTime, y: forceY * deltaTime }, true);
      }
      
      const maxSpeed = 200;
      const speed = Math.sqrt(velocity.x * velocity.x + velocity.y * velocity.y);
      if (speed > maxSpeed) {
        const scale = maxSpeed / speed;
        body.setLinvel({ x: velocity.x * scale, y: velocity.y * scale }, true);
      }
    });
  }

  private updateMetrics(): void {
    this.frameCount++;
    const now = performance.now();
    const elapsed = now - this.lastFrameTime;
    
    if (elapsed >= 1000) {
      this.fps = Math.round((this.frameCount * 1000) / elapsed);
      this.frameCount = 0;
      this.lastFrameTime = now;
    }
  }

  getAgentPositions(): Map<string, Vector2> {
    const positions = new Map<string, Vector2>();
    
    this.agents.forEach((body, id) => {
      const pos = body.translation();
      positions.set(id, { x: pos.x, y: pos.y });
    });
    
    return positions;
  }

  getFPS(): number {
    return this.fps;
  }

  getAgentCount(): number {
    return this.agents.size;
  }

  dispose(): void {
    this.agents.clear();
    if (this.world) {
      this.world.free();
    }
    this.initialized = false;
  }
}