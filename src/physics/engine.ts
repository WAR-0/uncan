import RAPIER from '@dimforge/rapier2d-compat';
import { Agent, AgentRole } from '../agents/agent';
import { LeaseManager } from '../territories/lease-manager';
import { TerritoryMapper } from '../territories/mapper';

export interface Vector2 {
  x: number;
  y: number;
}

export class PhysicsEngine {
  world!: RAPIER.World;
  agents: Map<string, Agent> = new Map();
  leaseManager: LeaseManager;
  territoryMapper?: TerritoryMapper;
  private initialized = false;
  private lastFrameTime = performance.now();
  private frameCount = 0;
  private fps = 60;

  constructor() {
    this.leaseManager = new LeaseManager();
  }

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
    const roles: AgentRole[] = ['explorer', 'builder', 'reviewer', 'coordinator', 'guardian'];
    
    for (let i = 0; i < count; i++) {
      const rigidBodyDesc = RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(
          Math.random() * canvasWidth * 0.8 + canvasWidth * 0.1,
          Math.random() * canvasHeight * 0.8 + canvasHeight * 0.1
        )
        .setLinearDamping(2.0); // Add damping for better control
      
      const rigidBody = this.world.createRigidBody(rigidBodyDesc);
      
      const colliderDesc = RAPIER.ColliderDesc.ball(8.0);
      this.world.createCollider(colliderDesc, rigidBody);
      
      // Random initial velocity
      const velocity = {
        x: (Math.random() - 0.5) * 50,
        y: (Math.random() - 0.5) * 50
      };
      rigidBody.setLinvel(velocity, true);
      
      // Create agent
      const agentId = `agent_${i}`;
      const role = roles[i % roles.length];
      const agent = new Agent(agentId, `${role}-${i}`, role, rigidBody);
      
      this.agents.set(agentId, agent);
    }
  }

  update(deltaTime: number): void {
    if (!this.initialized) return;
    
    // Update agents first (for movement AI)
    this.agents.forEach(agent => {
      agent.update(deltaTime);
      
      // Handle territory claiming
      this.handleTerritoryInteraction(agent);
    });
    
    // Update lease visuals
    this.leaseManager.updateVisuals(deltaTime);
    
    // Step physics simulation
    this.world.step();
    
    this.applyBoundaryForces(deltaTime);
    
    this.updateMetrics();
  }
  
  private handleTerritoryInteraction(agent: Agent): void {
    if (!this.territoryMapper) return;
    
    // Check if agent has reached target territory
    if (agent.targetTerritory && agent.state === 'idle') {
      const territory = this.territoryMapper.territories.get(agent.targetTerritory);
      if (territory) {
        const pos = agent.getPosition();
        const inTerritory = 
          pos.x >= territory.x && 
          pos.x <= territory.x + territory.width &&
          pos.y >= territory.y && 
          pos.y <= territory.y + territory.height;
        
        if (inTerritory && !agent.currentLease) {
          // Try to claim the territory
          const lease = this.leaseManager.requestLease(agent, territory);
          if (lease) {
            agent.currentLease = lease.id;
            agent.claimTerritory();
            
            // Create visual for the lease
            this.leaseManager.createLeaseVisual(territory, lease, agent.getRoleColor());
          } else {
            // Territory is occupied, enter negotiation
            agent.enterNegotiation();
          }
        }
      }
    }
    
    // Handle lease expiration
    if (agent.currentLease) {
      const leases = this.leaseManager.getAgentLeases(agent.id);
      if (leases.length === 0) {
        agent.releaseTerritory();
      }
    }
  }
  
  setTerritoryMapper(mapper: TerritoryMapper): void {
    this.territoryMapper = mapper;
  }

  private applyBoundaryForces(deltaTime: number): void {
    const canvasWidth = window.innerWidth || 800;
    const canvasHeight = window.innerHeight || 600;
    const margin = 50;
    const repulsionStrength = 50;
    
    this.agents.forEach((agent) => {
      const body = agent.body;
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
    
    this.agents.forEach((agent, id) => {
      const pos = agent.body.translation();
      positions.set(id, { x: pos.x, y: pos.y });
    });
    
    return positions;
  }
  
  getAgents(): Map<string, Agent> {
    return this.agents;
  }
  
  commandAgent(agentId: string, target: Vector2): void {
    const agent = this.agents.get(agentId);
    if (agent) {
      agent.moveTo(target);
    }
  }
  
  commandAgents(agentIds: string[], target: Vector2): void {
    // Formation movement - arrange agents around target
    const count = agentIds.length;
    const radius = Math.min(50, count * 10);
    
    agentIds.forEach((id, index) => {
      const agent = this.agents.get(id);
      if (agent) {
        const angle = (index / count) * Math.PI * 2;
        const offsetX = Math.cos(angle) * radius;
        const offsetY = Math.sin(angle) * radius;
        
        agent.moveTo({
          x: target.x + offsetX,
          y: target.y + offsetY
        });
      }
    });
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