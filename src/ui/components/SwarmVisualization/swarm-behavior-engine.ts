// swarm-behavior-engine.ts
// Core swarm intelligence engine with Boids-based behaviors

import { 
  SwarmAgent, 
  Vector3D, 
  CommunicationEvent,
  TaskDelegation,
  AgentState
} from './swarm-behavior-types'
import { SwarmEventBus } from './swarm-events'
import { invoke } from '@/utils/tauriApi'

// Vector math utilities
export class Vec3 {
  static add(a: Vector3D, b: Vector3D): Vector3D {
    return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z }
  }
  
  static sub(a: Vector3D, b: Vector3D): Vector3D {
    return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }
  }
  
  static mult(v: Vector3D, scalar: number): Vector3D {
    return { x: v.x * scalar, y: v.y * scalar, z: v.z * scalar }
  }
  
  static div(v: Vector3D, scalar: number): Vector3D {
    if (scalar === 0) return { x: 0, y: 0, z: 0 }
    return { x: v.x / scalar, y: v.y / scalar, z: v.z / scalar }
  }
  
  static mag(v: Vector3D): number {
    return Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z)
  }
  
  static normalize(v: Vector3D): Vector3D {
    const m = Vec3.mag(v)
    return m > 0.0001 ? Vec3.div(v, m) : { x: 0, y: 0, z: 0 }  // Small epsilon to avoid near-zero division
  }
  
  static limit(v: Vector3D, max: number): Vector3D {
    const m = Vec3.mag(v)
    return m > max ? Vec3.mult(Vec3.normalize(v), max) : v
  }
  
  static dist(a: Vector3D, b: Vector3D): number {
    return Vec3.mag(Vec3.sub(a, b))
  }
  
  static lerp(a: Vector3D, b: Vector3D, t: number): Vector3D {
    return Vec3.add(a, Vec3.mult(Vec3.sub(b, a), t))
  }
}

// Spatial hash for efficient neighbor queries
export class SpatialHash {
  private cellSize: number
  private cells: Map<string, string[]> = new Map()
  
  constructor(cellSize: number = 100) {
    this.cellSize = cellSize
  }
  
  private getKey(pos: Vector3D): string {
    if (!pos) return '0,0,0'
    const x = Math.floor(pos.x / this.cellSize)
    const y = Math.floor(pos.y / this.cellSize)
    const z = Math.floor(pos.z / this.cellSize)
    return `${x},${y},${z}`
  }
  
  clear() {
    this.cells.clear()
  }
  
  insert(id: string, pos: Vector3D) {
    if (!pos) return
    const key = this.getKey(pos)
    if (!this.cells.has(key)) {
      this.cells.set(key, [])
    }
    this.cells.get(key)!.push(id)
  }
  
  getNeighborCells(pos: Vector3D): string[] {
    const neighbors: string[] = []
    const baseKey = this.getKey(pos)
    const [bx, by, bz] = baseKey.split(',').map(Number)
    
    // Check 3x3x3 grid around position
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dz = -1; dz <= 1; dz++) {
          const key = `${bx + dx},${by + dy},${bz + dz}`
          const cell = this.cells.get(key)
          if (cell) neighbors.push(...cell)
        }
      }
    }
    
    return neighbors
  }
}

// Delivery states for state machine
export type DeliveryState = 'queued' | 'chasing' | 'prox_tx' | 'delivering' | 'delivered' | 'failed' | 'retry_wait'

// Message queue for proximity-based delivery
export interface QueuedMessage {
  id: string
  from: string
  to: string
  message: any
  priority: number
  timestamp: number
  timeout: number
  delivered: boolean
  retryAttempt?: number  // Track retry attempts
  originalTimeout?: number  // Store original timeout for retry
  state?: DeliveryState  // Current delivery state
  queuedAt?: number  // When message was queued
  chaseStartedAt?: number  // When chase started
  deliveredAt?: number  // When message was delivered
  nextRetryAt?: number  // When to retry (for jittered backoff)
  maxRetries?: number  // Max retry attempts (default 5)
}

// Chase state for agent pursuit
export interface ChaseState {
  targetId: string
  startTime: number
  message?: QueuedMessage
  urgency: number // 0-1, affects chase speed
  // Adaptive timeout bookkeeping
  deadlineTime: number
  lastDistance?: number
  messageId?: string
}

// Main swarm behavior engine
export class SwarmBehaviorEngine {
  private agents: Map<string, SwarmAgent> = new Map()
  private spatialHash: SpatialHash
  private communications: Map<string, CommunicationEvent> = new Map()
  private delegations: Map<string, TaskDelegation> = new Map()
  private time: number = 0
  private deltaTime: number = 16 // ms
  private attentionBehaviors: Map<string, {type: string, startTime: number}> = new Map()
  private deliveredMessageIds: Set<string> = new Set()
  
  // Chase and communication mechanics
  private chaseStates: Map<string, ChaseState> = new Map()
  private messageQueue: QueuedMessage[] = []
  private activeExchanges: Map<string, {partnerId: string, startTime: number}> = new Map()
  
  // Scheduler state for fair round-robin
  private lastScheduledSender: string | null = null
  private senderQueue: Set<string> = new Set()  // Senders with queued messages
  private pairActiveChases: Map<string, Set<string>> = new Map()  // Active chases per sender->receivers
  
  // Metrics tracking
  private metricsInterval: number = 1000  // Emit metrics every second
  private lastMetricsEmit: number = 0
  private messageMetrics: Map<string, {
    queueWaitMs: number
    chaseMs: number
    deliveryMs: number
    retries: number
  }> = new Map()
  
  // Configuration for chase behavior (mutable for live tuning)
  private chaseConfig = {
    chaseSpeed: 150,               // Fast but readable
    communicationRadius: 25,       // Very tight proximity
    messageExchangeDuration: 4000, // Long relay/exchange time
    chaseTimeout: 10000,           // Give up after 10 seconds to reduce premature timeouts
    proximitySlowdownFactor: 0.3, // Slow down when close
    orbitDuration: 1000,           // Orbit time during exchange
    approachRadius: 80,            // Slow down closer to the target
    // Pair influence (boids) weights and helpers
    pairCohesionSender: 1.2,
    pairCohesionReceiver: 0.6,
    pairAlignmentBase: 0.3,
    pairAlignmentNear: 1.2,
    pairSeparationWeight: 0.2,
    chaseWanderFactor: 0.1,
    receiverMaxSpeedFactor: 0.8,
    adaptiveTimeoutGraceMs: 3000,
    alignmentThreshold: 0.8,        // cosine similarity
    alignmentProximityBonus: 4,     // tiny bonus when aligned
    // Backpressure limits
    perSenderChaseLimit: 2,         // Max active chases per sender
    perPairChaseLimit: 1,           // Max active chases per sender-receiver pair
    globalChaseLimit: 6,            // Max total active chases
    // Retry configuration
    maxRetries: 5,                  // Max retry attempts
    retryBaseDelayMs: 200,          // Base retry delay
    retryMaxDelayMs: 5000,          // Max retry delay
    retryJitterPercent: 0.3         // ±30% jitter
  }
  
  // Feature flags
  private features = {
    backpressure: true,            // Enable backpressure caps
    retry: true,                   // Enable retry logic
    deliveryStates: true,          // Track delivery states
    metrics: true                  // Emit metrics
  }
  
  constructor(cellSize: number = 150) {
    this.spatialHash = new SpatialHash(cellSize)
  }
  
  // Add or update agent
  addAgent(agent: SwarmAgent) {
    // Ensure agent has initial velocity for movement
    if (Vec3.mag(agent.velocity) < 1.0) {
      const angle = Math.random() * Math.PI * 2
      const speed = agent.parameters.maxSpeed * 0.7 // Start at 70% max speed
      agent.velocity = {
        x: Math.cos(angle) * speed,
        y: Math.sin(angle) * speed,
        z: (Math.random() - 0.5) * speed * 0.05 // Very small Z component to keep agents in view
      }
    }
    this.agents.set(agent.id, agent)
  }
  
  removeAgent(id: string) {
    this.agents.delete(id)
  }
  
  getAgent(id: string): SwarmAgent | undefined {
    return this.agents.get(id)
  }
  
  // Update all agents
  update(deltaMs: number) {
    // Guard against invalid deltaTime
    if (!deltaMs || deltaMs <= 0 || isNaN(deltaMs)) {
      deltaMs = 16 // Default to 60fps
    }
    this.deltaTime = deltaMs
    this.time += deltaMs
    
    // Process message queue with scheduler
    this.processMessageQueue()
    
    // Emit metrics periodically
    if (this.features.metrics && this.time - this.lastMetricsEmit > this.metricsInterval) {
      this.emitMetrics()
      this.lastMetricsEmit = this.time
    }
    
    // Update spatial hash
    this.updateSpatialHash()
    
    // Update each agent
    for (const agent of this.agents.values()) {
      this.updateAgent(agent)
    }
    
    // Apply velocities and constraints
    for (const agent of this.agents.values()) {
      this.applyVelocity(agent)
    }
    
    // Clean up expired communications
    this.cleanupCommunications()
  }
  
  private updateSpatialHash() {
    this.spatialHash.clear()
    for (const [id, agent] of this.agents) {
      if (agent && agent.position) {
        this.spatialHash.insert(id, agent.position)
      }
    }
  }
  
  private updateAgent(agent: SwarmAgent) {
    // Reset acceleration
    agent.acceleration = { x: 0, y: 0, z: 0 }
    
    // Skip if no parameters
    if (!agent.parameters) return
    
    // Safety check for NaN in current position
    if (isNaN(agent.position.x) || isNaN(agent.position.y) || isNaN(agent.position.z)) {
      agent.position = { x: Math.random() * 200 - 100, y: Math.random() * 200 - 100, z: 0 }
    }
    
    // Safety check for NaN in velocity
    if (isNaN(agent.velocity.x) || isNaN(agent.velocity.y) || isNaN(agent.velocity.z)) {
      // Give it a random initial velocity
      const angle = Math.random() * Math.PI * 2
      const speed = agent.parameters.maxSpeed * 0.5
      agent.velocity = {
        x: Math.cos(angle) * speed,
        y: Math.sin(angle) * speed,
        z: 0
      }
    }
    
    // Get neighbors efficiently
    const neighbors = this.getNeighbors(agent)
    agent.neighborCache = neighbors.map(n => n.id)
    agent.lastNeighborUpdate = this.time
    
    // Handle chase behavior if agent is chasing
    const chaseState = this.chaseStates.get(agent.id)
    if (chaseState) {
      this.updateChaseAgent(agent, chaseState)
      return
    }
    
    // Handle message exchange if agent is in exchange
    const exchange = this.activeExchanges.get(agent.id)
    if (exchange) {
      this.updateExchangingAgent(agent, exchange)
      return
    }
    
    // Special behavior for remoras and oracles - strong attraction to parent
    if (agent.role === 'remora' || agent.role === 'oracle') {
      this.updateMiniAgent(agent, neighbors)
      return
    }
    
    // Apply core boids behaviors with proper weighting
    const separation = this.separation(agent, neighbors)
    const alignment = this.alignment(agent, neighbors)
    const cohesion = this.cohesion(agent, neighbors)
    
    // Classic boids weights - simplified and balanced
    agent.acceleration = Vec3.add(agent.acceleration, Vec3.mult(separation, 1.5))
    agent.acceleration = Vec3.add(agent.acceleration, Vec3.mult(alignment, 1.0))
    agent.acceleration = Vec3.add(agent.acceleration, Vec3.mult(cohesion, 1.0))
    
    // Add strong random wander to keep things moving
    const wanderForce = this.wander(agent)
    agent.acceleration = Vec3.add(agent.acceleration, Vec3.mult(wanderForce, 0.3))
    
    // Add small random force to prevent stagnation
    const randomForce = {
      x: (Math.random() - 0.5) * 2.0,
      y: (Math.random() - 0.5) * 2.0,
      z: (Math.random() - 0.5) * 0.1  // Minimal Z randomness
    }
    agent.acceleration = Vec3.add(agent.acceleration, randomForce)
    
    // Only apply attention behaviors if active
    this.applyAttentionBehavior(agent)
    
    // Limit acceleration
    agent.acceleration = Vec3.limit(agent.acceleration, agent.parameters.maxForce)
    
    // Ensure minimum velocity to keep agents moving
    const currentSpeed = Vec3.mag(agent.velocity)
    if (currentSpeed < agent.parameters.maxSpeed * 0.3) {
      const randomDirection = {
        x: Math.random() - 0.5,
        y: Math.random() - 0.5,
        z: 0
      }
      const normalized = Vec3.normalize(randomDirection)
      const boost = Vec3.mult(normalized, agent.parameters.maxSpeed * 0.5)
      agent.acceleration = Vec3.add(agent.acceleration, boost)
    }
  }

  // Receiver assistance removed per design: only chaser pursues
  
  private getNeighbors(agent: SwarmAgent): SwarmAgent[] {
    if (!agent.parameters) return []
    
    const candidates = this.spatialHash.getNeighborCells(agent.position)
    const neighbors: SwarmAgent[] = []
    
    for (const id of candidates) {
      if (id === agent.id) continue
      const other = this.agents.get(id)
      if (!other) continue
      
      const dist = Vec3.dist(agent.position, other.position)
      if (dist < agent.parameters.perceptionRadius) {
        neighbors.push(other)
      }
    }
    
    return neighbors
  }
  
  // Boids behaviors - simplified and high-performance
  private separation(agent: SwarmAgent, neighbors: SwarmAgent[]): Vector3D {
    const steer = { x: 0, y: 0, z: 0 }
    let count = 0
    const separationRadius = 50 // Smaller separation for tighter flocks
    
    for (const other of neighbors) {
      const d = Vec3.dist(agent.position, other.position)
      if (d > 0 && d < separationRadius) {
        const diff = Vec3.sub(agent.position, other.position)
        const normalized = Vec3.normalize(diff)
        // Inverse distance weighting - closer = stronger repulsion
        const weight = separationRadius / Math.max(d, 1.0)
        steer.x += normalized.x * weight
        steer.y += normalized.y * weight
        steer.z += normalized.z * weight * 0.2 // Less Z movement
        count++
      }
    }
    
    if (count > 0) {
      const averaged = Vec3.div(steer, count)
      const normalized = Vec3.normalize(averaged)
      const desired = Vec3.mult(normalized, agent.parameters.maxSpeed)
      const steerForce = Vec3.sub(desired, agent.velocity)
      return Vec3.limit(steerForce, agent.parameters.maxForce)
    }
    
    return steer
  }
  
  private alignment(agent: SwarmAgent, neighbors: SwarmAgent[]): Vector3D {
    const sum = { x: 0, y: 0, z: 0 }
    let count = 0
    
    for (const other of neighbors) {
      // Simple alignment with all neighbors
      sum.x += other.velocity.x
      sum.y += other.velocity.y
      sum.z += other.velocity.z * 0.2 // Less Z alignment for 2D-like movement
      count++
    }
    
    if (count > 0) {
      const averaged = Vec3.div(sum, count)
      const normalized = Vec3.normalize(averaged)
      const desired = Vec3.mult(normalized, agent.parameters.maxSpeed)
      const steerForce = Vec3.sub(desired, agent.velocity)
      return Vec3.limit(steerForce, agent.parameters.maxForce)
    }
    
    return { x: 0, y: 0, z: 0 }
  }
  
  private cohesion(agent: SwarmAgent, neighbors: SwarmAgent[]): Vector3D {
    const sum = { x: 0, y: 0, z: 0 }
    let count = 0
    
    for (const other of neighbors) {
      sum.x += other.position.x
      sum.y += other.position.y
      sum.z += other.position.z * 0.2 // Less Z cohesion for 2D-like movement
      count++
    }
    
    if (count > 0) {
      const center = Vec3.div(sum, count)
      return this.seek(agent, center)
    }
    
    return { x: 0, y: 0, z: 0 }
  }

  private pairCohesionToward(agent: SwarmAgent, target: SwarmAgent): Vector3D {
    return this.seek(agent, target.position)
  }

  private pairAlignmentToward(agent: SwarmAgent, target: SwarmAgent): Vector3D {
    const desired = target.velocity
    const steer = Vec3.sub(desired, agent.velocity)
    return Vec3.limit(steer, agent.parameters.maxForce)
  }
  
  private seek(agent: SwarmAgent, target: Vector3D): Vector3D {
    const desired = Vec3.sub(target, agent.position)
    // Avoid division by zero when agent is at target
    const distance = Vec3.mag(desired)
    if (distance < 0.1) {  // Increased threshold from 0.01 to 0.1
      return { x: 0, y: 0, z: 0 }
    }
    const normalized = Vec3.normalize(desired)
    const scaled = Vec3.mult(normalized, agent.parameters.maxSpeed)
    const steer = Vec3.sub(scaled, agent.velocity)
    
    // Safety check for NaN
    if (isNaN(steer.x) || isNaN(steer.y) || isNaN(steer.z)) {
      console.warn('[SwarmEngine] NaN in seek calculation for agent:', agent.id, {
        desired, distance, normalized, scaled, velocity: agent.velocity
      })
      return { x: 0, y: 0, z: 0 }
    }
    
    return steer
  }
  
  private wander(agent: SwarmAgent): Vector3D {
    // Simple, effective wander behavior
    const time = this.time * 0.001
    const agentOffset = agent.id.charCodeAt(0) || 1
    
    // Create circular wander target that changes over time
    const wanderAngle = time * 2 + agentOffset
    const wanderRadius = 20
    const wanderDistance = 60
    
    // Wander circle center (ahead of agent)
    const velocity = Vec3.normalize(agent.velocity)
    const wanderCenter = {
      x: agent.position.x + velocity.x * wanderDistance,
      y: agent.position.y + velocity.y * wanderDistance,
      z: agent.position.z
    }
    
    // Random point on wander circle
    const wanderTarget = {
      x: wanderCenter.x + Math.cos(wanderAngle) * wanderRadius,
      y: wanderCenter.y + Math.sin(wanderAngle) * wanderRadius,
      z: wanderCenter.z + Math.sin(wanderAngle * 0.5) * 5 // Minimal Z wander
    }
    
    return this.seek(agent, wanderTarget)
  }
  
  // Special update for mini-agents (remoras and oracles)
  private updateMiniAgent(agent: SwarmAgent, neighbors: SwarmAgent[]) {
    // Find parent agent (director or the agent they're attached to)
    const parentId = (agent as any).parentAgentId
    if (!parentId) return
    
    const parent = this.agents.get(parentId)
    if (!parent) return
    
    // Get other mini-agents of the same type
    const miniNeighbors = neighbors.filter(n => n.role === agent.role)
    
    // Apply boids behaviors with mini-agent specific weights
    const separation = this.separation(agent, miniNeighbors)
    const alignment = this.alignment(agent, miniNeighbors)
    const cohesion = this.cohesion(agent, miniNeighbors)
    
    // Use agent's configured weights
    agent.acceleration = Vec3.add(agent.acceleration, 
      Vec3.mult(separation, agent.parameters.separationWeight))
    agent.acceleration = Vec3.add(agent.acceleration, 
      Vec3.mult(alignment, agent.parameters.alignmentWeight))
    agent.acceleration = Vec3.add(agent.acceleration, 
      Vec3.mult(cohesion, agent.parameters.cohesionWeight))
    
    // Strong attraction to parent agent
    const toParent = this.seek(agent, parent.position)
    const parentDistance = Vec3.dist(agent.position, parent.position)
    
    // Dynamic attraction based on distance
    let parentAttractionWeight = 10.0
    if (agent.role === 'remora') {
      // Remoras: Very tight orbiting
      const idealDistance = 40
      if (parentDistance > idealDistance * 2) {
        parentAttractionWeight = 20.0 // Strong pull back
      } else if (parentDistance < idealDistance * 0.5) {
        parentAttractionWeight = -5.0 // Gentle push away
      }
    } else if (agent.role === 'oracle') {
      // Oracles: Wider orbiting with predictive positioning
      const idealDistance = 80
      if (parentDistance > idealDistance * 2) {
        parentAttractionWeight = 15.0
      } else if (parentDistance < idealDistance * 0.5) {
        parentAttractionWeight = -3.0
      }
      
      // Predictive positioning - move ahead of parent's velocity
      if (Vec3.mag(parent.velocity) > 1) {
        const predictedPos = Vec3.add(parent.position, 
          Vec3.mult(parent.velocity, 0.5)) // Look ahead
        const predictiveForce = this.seek(agent, predictedPos)
        agent.acceleration = Vec3.add(agent.acceleration, 
          Vec3.mult(predictiveForce, 3.0))
      }
    }
    
    agent.acceleration = Vec3.add(agent.acceleration, 
      Vec3.mult(toParent, parentAttractionWeight))
    
    // Orbital movement
    if (agent.parameters.orbitRadius && agent.parameters.orbitSpeed) {
      const time = this.time * 0.001
      const orbitAngle = time * agent.parameters.orbitSpeed + 
        ((agent as any).orbitOffset || 0)
      
      // Calculate ideal orbital position
      const orbitTarget = {
        x: parent.position.x + Math.cos(orbitAngle) * agent.parameters.orbitRadius,
        y: parent.position.y + Math.sin(orbitAngle) * agent.parameters.orbitRadius,
        z: parent.position.z + Math.sin(orbitAngle * 0.5) * 10
      }
      
      const orbitForce = this.seek(agent, orbitTarget)
      agent.acceleration = Vec3.add(agent.acceleration, 
        Vec3.mult(orbitForce, 2.0))
    }
    
    // Gentle wander for natural movement
    const wanderForce = this.wander(agent)
    agent.acceleration = Vec3.add(agent.acceleration, 
      Vec3.mult(wanderForce, agent.parameters.wanderStrength * 0.3))
    
    // Apply attention behaviors
    this.applyAttentionBehavior(agent)
    
    // Limit acceleration
    agent.acceleration = Vec3.limit(agent.acceleration, agent.parameters.maxForce)
  }
  
  
  // Apply velocity and constraints
  private applyVelocity(agent: SwarmAgent) {
    // Update velocity
    agent.velocity = Vec3.add(agent.velocity, 
      Vec3.mult(agent.acceleration, this.deltaTime / 1000))
    
    // Check for NaN in velocity
    if (isNaN(agent.velocity.x) || isNaN(agent.velocity.y) || isNaN(agent.velocity.z)) {
      console.error('[SwarmEngine] NaN velocity detected for agent:', agent.id, agent.velocity)
      agent.velocity = { x: 0, y: 0, z: 0 }
    }
    
    // Apply performance multiplier if available (e.g., based on tokens/sec)
    const performanceBoost = agent.performanceMultiplier || 1.0
    const effectiveMaxSpeed = agent.parameters.maxSpeed * performanceBoost
    
    // Limit velocity with performance-adjusted max speed
    agent.velocity = Vec3.limit(agent.velocity, effectiveMaxSpeed)
    
    // Update position
    agent.position = Vec3.add(agent.position,
      Vec3.mult(agent.velocity, this.deltaTime / 1000))
    
    // Check for NaN in position
    if (isNaN(agent.position.x) || isNaN(agent.position.y) || isNaN(agent.position.z)) {
      console.error('[SwarmEngine] NaN position detected for agent:', agent.id, agent.position)
      agent.position = { x: 0, y: 0, z: 0 }
    }
    
    // Apply boundary constraints (example: soft boundaries)
    this.applyBoundaries(agent)
  }
  
  private applyBoundaries(agent: SwarmAgent, bounds = { w: 800, h: 600, d: 100 }) {
    const margin = 80  // Detection margin for turning
    const turnForce = 12.0  // Strong turning force
    const maxTurnForce = 15.0  // Maximum turning force near edges
    
    // Boundary turning behavior - smooth steering away from edges
    // Left boundary
    if (agent.position.x < -bounds.w/2 + margin) {
      const distance = Math.abs(agent.position.x + bounds.w/2)
      const strength = Math.pow((margin - distance) / margin, 2) // Quadratic falloff
      const force = Math.min(turnForce * strength, maxTurnForce)
      agent.acceleration.x += force
      
      // Also dampen velocity toward the boundary
      if (agent.velocity.x < 0) {
        agent.velocity.x *= 0.7
      }
    }
    
    // Right boundary
    if (agent.position.x > bounds.w/2 - margin) {
      const distance = agent.position.x - (bounds.w/2 - margin)
      const strength = Math.pow(distance / margin, 2)
      const force = Math.min(turnForce * strength, maxTurnForce)
      agent.acceleration.x -= force
      
      if (agent.velocity.x > 0) {
        agent.velocity.x *= 0.7
      }
    }
    
    // Top boundary
    if (agent.position.y < -bounds.h/2 + margin) {
      const distance = Math.abs(agent.position.y + bounds.h/2)
      const strength = Math.pow((margin - distance) / margin, 2)
      const force = Math.min(turnForce * strength, maxTurnForce)
      agent.acceleration.y += force
      
      if (agent.velocity.y < 0) {
        agent.velocity.y *= 0.7
      }
    }
    
    // Bottom boundary
    if (agent.position.y > bounds.h/2 - margin) {
      const distance = agent.position.y - (bounds.h/2 - margin)
      const strength = Math.pow(distance / margin, 2)
      const force = Math.min(turnForce * strength, maxTurnForce)
      agent.acceleration.y -= force
      
      if (agent.velocity.y > 0) {
        agent.velocity.y *= 0.7
      }
    }
    
    // Hard clamp at boundaries - no teleporting, just bounce
    const hardMargin = 20
    if (agent.position.x < -bounds.w/2 - hardMargin) {
      agent.position.x = -bounds.w/2 - hardMargin
      agent.velocity.x = Math.abs(agent.velocity.x) * 0.8 // Bounce with energy loss
    } else if (agent.position.x > bounds.w/2 + hardMargin) {
      agent.position.x = bounds.w/2 + hardMargin
      agent.velocity.x = -Math.abs(agent.velocity.x) * 0.8
    }
    
    if (agent.position.y < -bounds.h/2 - hardMargin) {
      agent.position.y = -bounds.h/2 - hardMargin
      agent.velocity.y = Math.abs(agent.velocity.y) * 0.8
    } else if (agent.position.y > bounds.h/2 + hardMargin) {
      agent.position.y = bounds.h/2 + hardMargin
      agent.velocity.y = -Math.abs(agent.velocity.y) * 0.8
    }
    
    // Z boundaries - keep agents visible and mostly in view
    const zMargin = 40
    const zLimit = bounds.d/2
    
    // Soft Z boundaries with turning force
    if (agent.position.z < -zLimit + zMargin) {
      const distance = Math.abs(agent.position.z + zLimit)
      const strength = Math.pow((zMargin - distance) / zMargin, 2)
      const force = Math.min(turnForce * strength, maxTurnForce)
      agent.acceleration.z += force
      
      if (agent.velocity.z < 0) {
        agent.velocity.z *= 0.5
      }
    }
    
    if (agent.position.z > zLimit - zMargin) {
      const distance = agent.position.z - (zLimit - zMargin)
      const strength = Math.pow(distance / zMargin, 2)
      const force = Math.min(turnForce * strength, maxTurnForce)
      agent.acceleration.z -= force
      
      if (agent.velocity.z > 0) {
        agent.velocity.z *= 0.5
      }
    }
    
    // Hard Z clamp - prevent going too far
    if (agent.position.z < -zLimit) {
      agent.position.z = -zLimit
      agent.velocity.z = Math.abs(agent.velocity.z) * 0.5
    } else if (agent.position.z > zLimit) {
      agent.position.z = zLimit
      agent.velocity.z = -Math.abs(agent.velocity.z) * 0.5
    }
  }
  
  private cleanupCommunications() {
    for (const [id, comm] of this.communications) {
      if (this.time - comm.startTime > comm.duration) {
        this.communications.delete(id)
      }
    }
  }
  
  // Public API for adding events
  addCommunication(event: CommunicationEvent) {
    this.communications.set(event.id, event)
    
    // Update agent states
    const fromAgent = this.agents.get(event.from)
    const toAgent = this.agents.get(event.to)
    
    if (fromAgent) {
      fromAgent.communicatingWith = [event.to]
    }
    if (toAgent) {
      toAgent.communicatingWith = [event.from]
    }
    
    // Clear communication state after duration
    setTimeout(() => {
      if (fromAgent) fromAgent.communicatingWith = []
      if (toAgent) toAgent.communicatingWith = []
    }, event.duration)
  }
  
  addTaskDelegation(delegation: TaskDelegation) {
    this.delegations.set(delegation.id, delegation)
    
    // Move agents toward task
    for (const agentId of delegation.to) {
      const agent = this.agents.get(agentId)
      if (agent) {
        agent.targetPosition = delegation.position
        agent.taskId = delegation.id
      }
    }
  }
  
  // Chase behavior methods
  private seekTarget(agent: SwarmAgent, targetId: string, urgency: number): Vector3D {
    const target = this.agents.get(targetId)
    if (!target) return { x: 0, y: 0, z: 0 }
    
    // Calculate desired velocity toward target
    const desired = Vec3.sub(target.position, agent.position)
    const distance = Vec3.mag(desired)
    
    if (distance < 0.1) return { x: 0, y: 0, z: 0 }
    
    // Scale speed based on urgency and distance
    const targetSpeed = this.chaseConfig.chaseSpeed * (0.5 + urgency * 0.5)
    
    // Slow down when approaching
    let speed = targetSpeed
    if (distance < this.chaseConfig.approachRadius) {
      speed = targetSpeed * (distance / this.chaseConfig.approachRadius)
    }
    
    const normalized = Vec3.normalize(desired)
    const scaled = Vec3.mult(normalized, speed)
    const steer = Vec3.sub(scaled, agent.velocity)
    
    return Vec3.limit(steer, agent.parameters.maxForce * 2) // Double force for chasing
  }
  
  isInCommunicationRange(agent1: SwarmAgent, agent2: SwarmAgent): boolean {
    const distance = Vec3.dist(agent1.position, agent2.position)
    // Alignment-aware bonus to proximity radius
    const v1 = Vec3.normalize(agent1.velocity)
    const v2 = Vec3.normalize(agent2.velocity)
    const dot = v1.x * v2.x + v1.y * v2.y + v1.z * v2.z
    let radius = this.chaseConfig.communicationRadius
    if (dot > this.chaseConfig.alignmentThreshold) {
      radius += this.chaseConfig.alignmentProximityBonus
    }
    return distance < radius
  }
  
  initiateChase(fromId: string, toId: string, message?: any, urgency: number = 0.5, messageId?: string) {
    const fromAgent = this.agents.get(fromId)
    const toAgent = this.agents.get(toId)
    
    if (!fromAgent || !toAgent) return
    
    // Check backpressure limits if enabled
    if (this.features.backpressure) {
      // Check per-sender chase limit
      const senderActiveChases = Array.from(this.chaseStates.entries())
        .filter(([id, _]) => id === fromId).length
      
      if (senderActiveChases >= this.chaseConfig.perSenderChaseLimit) {
        console.log('[BACKPRESSURE] Per-sender limit reached - defer chase', {
          from: fromId,
          to: toId,
          id: messageId,
          reason: `sender has ${senderActiveChases}/${this.chaseConfig.perSenderChaseLimit} active chases`
        })
        return // Message stays queued for later
      }
      
      // Check per-pair chase limit
      const pairChases = this.pairActiveChases.get(fromId)
      if (pairChases && pairChases.has(toId)) {
        console.log('[BACKPRESSURE] Per-pair limit reached - defer chase', {
          from: fromId,
          to: toId,
          id: messageId,
          reason: `pair ${fromId}->${toId} already has active chase`
        })
        return // Message stays queued for later
      }
      
      // Check global chase limit
      const globalActiveChases = this.chaseStates.size
      
      if (globalActiveChases >= this.chaseConfig.globalChaseLimit) {
        console.log('[BACKPRESSURE] Global limit reached - defer chase', {
          from: fromId,
          to: toId,
          id: messageId,
          reason: `system has ${globalActiveChases}/${this.chaseConfig.globalChaseLimit} active chases`
        })
        return // Message stays queued for later
      }
    }
    
    // Resolve queued message by id if provided; only create if none exists and payload provided
    let queuedMessage: QueuedMessage | undefined
    if (messageId) {
      queuedMessage = this.messageQueue.find(m => m.id === messageId)
    }
    if (!queuedMessage && message) {
      const id = messageId || `msg-${Date.now()}-${Math.random()}`
      queuedMessage = {
        id,
        from: fromId,
        to: toId,
        message,
        priority: urgency,
        timestamp: this.time,
        timeout: this.time + this.chaseConfig.chaseTimeout,
        delivered: false
      }
      this.messageQueue.push(queuedMessage)
    }
    
    // Extract correlation_id and retry flag from message if present
    const correlationId = typeof message === 'object' ? (message.correlation_id || message.correlationId) : undefined
    const isRetry = typeof message === 'object' && message.metadata?.retry === true
    
    // Emit chase started event with correlation_id and retry flag
    const estimatedDuration = Vec3.dist(fromAgent.position, toAgent.position) * 10 // Rough estimate
    SwarmEventBus.emit({
      type: 'chase_started',
      timestamp: this.time,
      realTimestamp: new Date().toISOString(),
      from: fromId,
      to: toId,
      messageId: queuedMessage?.id,
      estimatedDuration,
      metadata: { urgency, correlation_id: correlationId, retry: isRetry }
    } as any)
    
    // Set chase state for the chasing agent
    this.chaseStates.set(fromId, {
      targetId: toId,
      startTime: this.time,
      message: queuedMessage,
      urgency,
      deadlineTime: this.time + this.chaseConfig.chaseTimeout,
      lastDistance: Vec3.dist(fromAgent.position, toAgent.position),
      messageId: queuedMessage?.id
    })
    
    // Track per-pair active chases
    if (!this.pairActiveChases.has(fromId)) {
      this.pairActiveChases.set(fromId, new Set())
    }
    this.pairActiveChases.get(fromId)!.add(toId)
    
    // Update message state and timing
    if (queuedMessage && this.features.deliveryStates) {
      queuedMessage.state = 'chasing'
      queuedMessage.chaseStartedAt = this.time
      
      // Track queue wait time
      if (queuedMessage.queuedAt) {
        const queueWaitMs = this.time - queuedMessage.queuedAt
        this.updateMessageMetrics(queuedMessage.id, { queueWaitMs })
      }
    }
    
    // Update agent states
    fromAgent.state = 'seeking' as AgentState
    toAgent.state = 'listening' as AgentState
    
    // Visual feedback
    fromAgent.visualProperties.glowIntensity = 0.8
    fromAgent.visualProperties.pulseRate = 2.0
    toAgent.visualProperties.pulseRate = 1.5
  }
  
  private updateChaseAgent(agent: SwarmAgent, chaseState: ChaseState) {
    const target = this.agents.get(chaseState.targetId)
    if (!target) {
      this.chaseStates.delete(agent.id)
      agent.state = 'idle'
      return
    }
    
    // Adaptive timeout extension if closing
    const distance = Vec3.dist(agent.position, target.position)
    if (typeof chaseState.lastDistance === 'number') {
      const delta = chaseState.lastDistance - distance
      if (delta > 0) {
        chaseState.deadlineTime = Math.max(
          chaseState.deadlineTime,
          this.time + this.chaseConfig.adaptiveTimeoutGraceMs
        )
      }
    }
    chaseState.lastDistance = distance

    // Check timeout
    if (this.time > chaseState.deadlineTime) {
      this.chaseStates.delete(agent.id)
      agent.state = 'idle'
      
      // Clean up per-pair tracking
      const pairChases = this.pairActiveChases.get(agent.id)
      if (pairChases) {
        pairChases.delete(chaseState.targetId)
        if (pairChases.size === 0) {
          this.pairActiveChases.delete(agent.id)
        }
      }
      
      // Mark message as failed if it exists (will be retried by processMessageQueue)
      if (chaseState.message) {
        if (this.features.deliveryStates) {
          chaseState.message.state = 'failed'
        }
        chaseState.message.delivered = false
        
        // Track chase time for metrics
        if (chaseState.message.chaseStartedAt) {
          const chaseMs = this.time - chaseState.message.chaseStartedAt
          this.updateMessageMetrics(chaseState.message.id, { chaseMs })
        }
        
        // Log timeout for visibility
        const isRetry = chaseState.message.retryAttempt && chaseState.message.retryAttempt > 0
        console.log(`[PROXIMITY_TIMEOUT] Chase timed out${isRetry ? ' (retry attempt)' : ''}`, {
          from: agent.id,
          to: chaseState.targetId,
          messageId: chaseState.message.id,
          retryAttempt: chaseState.message.retryAttempt || 0
        })
      }
      return
    }
    
    // Apply blended chase behavior
    const chaseForce = this.seekTarget(agent, chaseState.targetId, chaseState.urgency)
    const pairCoh = this.pairCohesionToward(agent, target)
    const nearFactor = Math.max(0, Math.min(1, (this.chaseConfig.approachRadius - distance) / this.chaseConfig.approachRadius))
    const alignWeight = this.chaseConfig.pairAlignmentBase + (this.chaseConfig.pairAlignmentNear - this.chaseConfig.pairAlignmentBase) * nearFactor
    const pairAlign = this.pairAlignmentToward(agent, target)
    const wander = this.wander(agent)

    let accel = agent.acceleration
    accel = Vec3.add(accel, Vec3.mult(chaseForce, 1.0))
    accel = Vec3.add(accel, Vec3.mult(pairCoh, this.chaseConfig.pairCohesionSender))
    accel = Vec3.add(accel, Vec3.mult(pairAlign, alignWeight))
    accel = Vec3.add(accel, Vec3.mult(wander, this.chaseConfig.chaseWanderFactor))
    agent.acceleration = accel
    
    // Add some separation from other agents to avoid collisions
    const neighbors = this.getNeighbors(agent)
    const separation = this.separation(agent, neighbors)
    agent.acceleration = Vec3.add(agent.acceleration, Vec3.mult(separation, 0.5))
    const away = Vec3.sub(agent.position, target.position)
    const awayNorm = Vec3.normalize(away)
    agent.acceleration = Vec3.add(agent.acceleration, Vec3.mult(awayNorm, this.chaseConfig.pairSeparationWeight))
    
    // Check if in communication range
    if (this.isInCommunicationRange(agent, target)) {
      // Guard: only deliver once per messageId
      const msgId = chaseState.messageId || chaseState.message?.id
      if (msgId && this.deliveredMessageIds.has(msgId)) {
        // Already delivered; end chase
        this.chaseStates.delete(agent.id)
        agent.state = 'idle'
        
        // Clean up per-pair tracking
        const pairChases = this.pairActiveChases.get(agent.id)
        if (pairChases) {
          pairChases.delete(chaseState.targetId)
          if (pairChases.size === 0) {
            this.pairActiveChases.delete(agent.id)
          }
        }
        return
      }
      
      // Update state to prox_tx
      if (chaseState.message && this.features.deliveryStates) {
        chaseState.message.state = 'prox_tx'
      }
      
      this.handleProximityMessage(agent.id, chaseState.targetId, chaseState.message)
    }
    
    // Visual: Speed trails intensify
    agent.visualProperties.trailLength = Math.min(30, agent.visualProperties.trailLength + 1)
  }
  
  private async handleProximityMessage(fromId: string, toId: string, message?: QueuedMessage) {
    const fromAgent = this.agents.get(fromId)
    const toAgent = this.agents.get(toId)
    
    if (!fromAgent || !toAgent) return
    
    // Calculate approach time
    const chaseState = this.chaseStates.get(fromId)
    const approachMs = chaseState ? (this.time - chaseState.startTime) : 0 // Already in ms
    
    // Remove chase state
    this.chaseStates.delete(fromId)
    
    // Clean up per-pair tracking
    const pairChases = this.pairActiveChases.get(fromId)
    if (pairChases) {
      pairChases.delete(toId)
      if (pairChases.size === 0) {
        this.pairActiveChases.delete(fromId)
      }
    }
    
    // Start message exchange
    this.activeExchanges.set(fromId, {
      partnerId: toId,
      startTime: this.time
    })
    this.activeExchanges.set(toId, {
      partnerId: fromId,
      startTime: this.time
    })
    
    // Update states
    fromAgent.state = 'transmitting' as AgentState
    toAgent.state = 'transmitting' as AgentState
    
    // Extract correlation_id from message if present
    const correlationId = message?.message?.correlation_id || message?.message?.correlationId
    
    // Emit proximity transmission start event with correlation_id
    if (message) {
      // Guard: avoid duplicate deliveries for the same message id
      if (this.deliveredMessageIds.has(message.id)) {
        return
      }
      SwarmEventBus.emit({
        type: 'proximity_tx_start',
        timestamp: this.time,
        realTimestamp: new Date().toISOString(),
        from: fromId,
        to: toId,
        messageId: message.id,
        content: typeof message.message === 'string' ? message.message : message.message.content,
        metadata: { approachMs, correlation_id: correlationId }
      } as any)
      
      // Update state to delivering
      if (this.features.deliveryStates) {
        message.state = 'delivering'
      }
      
      // Invoke backend delivery command with correlation_id
      try {
        await invoke('deliver_agent_message', {
          params: {
            from: fromId,
            to: toId,
            content: typeof message.message === 'string' ? message.message : message.message.content,
            message_id: message.id,
            origin: message.message?.origin || 'ui_engine',
            correlationId: correlationId,
            message_type: 'coordination'
          }
        })
        console.log('[SwarmEngine] Backend delivery invoked for proximity message:', {
          from: fromId,
          to: toId,
          messageId: message.id
        })
      } catch (error) {
        console.error('[SwarmEngine] Failed to invoke backend delivery:', error)
      }
      
      message.delivered = true
      this.deliveredMessageIds.add(message.id)
      
      // Update state to delivered and track timing
      if (this.features.deliveryStates) {
        message.state = 'delivered'
        message.deliveredAt = this.time
        
        // Track total delivery time
        if (message.queuedAt) {
          const deliveryMs = this.time - message.queuedAt
          this.updateMessageMetrics(message.id, { deliveryMs })
        }
      }
    }
    
    // Create communication event for visualization
    const commEvent: CommunicationEvent = {
      id: `comm-${Date.now()}`,
      from: fromId,
      to: toId,
      type: 'coordination',
      startTime: this.time,
      duration: this.chaseConfig.messageExchangeDuration
    }
    this.addCommunication(commEvent)
    
    // Visual feedback - pulsing connection
    fromAgent.visualProperties.glowIntensity = 1.0
    fromAgent.visualProperties.pulseRate = 4.0
    toAgent.visualProperties.glowIntensity = 1.0
    toAgent.visualProperties.pulseRate = 4.0
  }
  
  private updateExchangingAgent(agent: SwarmAgent, exchange: {partnerId: string, startTime: number}) {
    const partner = this.agents.get(exchange.partnerId)
    if (!partner) {
      this.activeExchanges.delete(agent.id)
      agent.state = 'idle'
      return
    }
    
    const elapsed = this.time - exchange.startTime // ms
    
    // Check if exchange is complete
    if (elapsed > this.chaseConfig.messageExchangeDuration) {
      // Find the associated message
      const message = this.messageQueue.find(m => 
        m.from === agent.id && m.to === exchange.partnerId && m.delivered
      )
      
      // Extract correlation_id from message if present
      const correlationId = message?.message?.correlation_id || message?.message?.correlationId
      
      // Emit exchange end event with correlation_id
        SwarmEventBus.emit({
        type: 'exchange_end',
        timestamp: this.time,
        realTimestamp: new Date().toISOString(),
        from: agent.id,
        to: exchange.partnerId,
        messageId: message?.id,
        success: true,
          duration: elapsed, // ms
        metadata: { correlation_id: correlationId }
      } as any)
      
      // Emit message delivered event if this was the sender
      if (message && agent.id === message.from) {
        const txMs = elapsed // ms
        SwarmEventBus.emit({
          type: 'message_delivered',
          timestamp: this.time,
          realTimestamp: new Date().toISOString(),
          from: message.from,
          to: message.to,
          messageId: message.id,
          content: typeof message.message === 'string' ? message.message : message.message.content,
          approachMs: 0, // Already calculated in proximity_tx_start
          txMs,
          metadata: { correlation_id: correlationId }
        } as any)
      }
      
      this.activeExchanges.delete(agent.id)
      agent.state = 'idle'
      
      // Reset visuals
      agent.visualProperties.glowIntensity = 0.5
      agent.visualProperties.pulseRate = 0
      agent.visualProperties.trailLength = Math.max(5, agent.visualProperties.trailLength - 5)
      
      // Apply gentle separation force
      const separation = Vec3.sub(agent.position, partner.position)
      const normalized = Vec3.normalize(separation)
      agent.velocity = Vec3.add(agent.velocity, Vec3.mult(normalized, 20))
      return
    }
    
    // Orbit behavior during exchange
    const progress = elapsed / this.chaseConfig.messageExchangeDuration
    const orbitAngle = progress * Math.PI * 2
    const orbitRadius = 50
    
    // Calculate center point between agents
    const center = {
      x: (agent.position.x + partner.position.x) / 2,
      y: (agent.position.y + partner.position.y) / 2,
      z: (agent.position.z + partner.position.z) / 2
    }
    
    // Calculate orbit position
    const agentOffset = agent.id < partner.id ? 0 : Math.PI // Opposite sides
    const targetAngle = orbitAngle + agentOffset
    const orbitTarget = {
      x: center.x + Math.cos(targetAngle) * orbitRadius,
      y: center.y + Math.sin(targetAngle) * orbitRadius,
      z: center.z + Math.sin(targetAngle * 2) * 10
    }
    
    // Move toward orbit position
    const orbitForce = this.seek(agent, orbitTarget)
    agent.acceleration = Vec3.add(agent.acceleration, Vec3.mult(orbitForce, 2.0))
    
    // Slow down overall movement
    agent.velocity = Vec3.mult(agent.velocity, 0.9)
    
    // Position swapping during exchange caused visual glitches; keep continuous motion only
  }
  
  // Public methods for triggering chase behavior
  queueAgentMessage(from: string, to: string, message: any, priority: number = 0.5) {
    const fromAgent = this.agents.get(from)
    
    if (!fromAgent) return
    
    // Extract origin and correlation_id from message if present
    const origin = typeof message === 'object' ? message.origin : undefined
    const correlationId = typeof message === 'object' ? (message.correlation_id || message.correlationId) : undefined
    
    // Helper to emit intent and enqueue a message for a specific pair
    const enqueue = (fromId: string, toId: string) => {
      const id = `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
      // Emit agent_intent per pair for clarity
      SwarmEventBus.emit({
        type: 'agent_intent',
        timestamp: this.time,
        realTimestamp: new Date().toISOString(),
        from: fromId,
        to: toId,
        messageId: id,
        content: typeof message === 'string' ? message : message.content,
        metadata: { priority, origin, correlation_id: correlationId }
      } as any)
      const queued: QueuedMessage = {
        id,
        from: fromId,
        to: toId,
        message,
        priority,
        timestamp: this.time,
        timeout: Number.MAX_SAFE_INTEGER, // Will be set when chase actually starts
        delivered: false,
        state: this.features.deliveryStates ? 'queued' : undefined,
        queuedAt: this.time,
        maxRetries: this.chaseConfig.maxRetries
      }
      this.messageQueue.push(queued)
      this.senderQueue.add(fromId)  // Add sender to scheduling queue
      
      // If not currently chasing for this sender, try to start immediately
      if (!this.chaseStates.has(fromId)) {
        // Check if we can start this chase (respects backpressure limits)
        if (this.features.backpressure) {
          const senderActiveChases = Array.from(this.chaseStates.entries())
            .filter(([id, _]) => id === fromId).length
          const globalActiveChases = this.chaseStates.size
          const pairChases = this.pairActiveChases.get(fromId)
          const pairHasActiveChase = pairChases && pairChases.has(toId)
          
          if (!pairHasActiveChase &&
              senderActiveChases < this.chaseConfig.perSenderChaseLimit && 
              globalActiveChases < this.chaseConfig.globalChaseLimit) {
            this.initiateChase(fromId, toId, message, priority, id)
            // Set a real timeout starting now
            const idx = this.messageQueue.findIndex(m => m.id === id)
            if (idx >= 0) this.messageQueue[idx].timeout = this.time + this.chaseConfig.chaseTimeout
          } else {
            // Log that message is queued due to backpressure
            const reason = pairHasActiveChase
              ? `pair limit (${fromId}->${toId} active)`
              : senderActiveChases >= this.chaseConfig.perSenderChaseLimit 
                ? `sender limit (${senderActiveChases}/${this.chaseConfig.perSenderChaseLimit})`
                : `global limit (${globalActiveChases}/${this.chaseConfig.globalChaseLimit})`
            console.log('[BACKPRESSURE] Message queued', {
              from: fromId,
              to: toId,
              id,
              reason
            })
          }
        } else {
          // Backpressure disabled, start immediately
          this.initiateChase(fromId, toId, message, priority, id)
          const idx = this.messageQueue.findIndex(m => m.id === id)
          if (idx >= 0) this.messageQueue[idx].timeout = this.time + this.chaseConfig.chaseTimeout
        }
      } else {
        // Sender already chasing, message queued for later
        console.log('[SCHEDULER] Message queued - sender busy', {
          from: fromId,
          to: toId,
          id,
          reason: 'sender already has active chase'
        })
      }
    }

    // Handle broadcasts (to === 'all')
    if (to === 'all') {
      this.agents.forEach((agent) => {
        if (agent.id !== from) {
          if ((from === 'director' || agent.id === 'director') && origin === 'system') {
            // Only system origin can direct-deliver to/from director
            const msgId = `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
            this.handleDirectDelivery(from, agent.id, message, msgId)
          } else {
            enqueue(from, agent.id)
          }
        }
      })
      return
    }

    // Handle direct messages
    const toAgent = this.agents.get(to)
    if (!toAgent) return

    if ((from === 'director' || to === 'director') && origin === 'system') {
      const msgId = `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
      this.handleDirectDelivery(from, to, message, msgId)
    } else {
      enqueue(from, to)
    }
  }
  
  // Handle direct delivery for director messages (system origin only)
  private async handleDirectDelivery(from: string, to: string, message: any, messageId: string) {
    // Emit immediate delivery events for director shortcuts
    const content = typeof message === 'string' ? message : message.content
    const correlationId = typeof message === 'object' ? (message.correlation_id || message.correlationId) : undefined
    
    // Emit proximity_tx_start immediately with correlation_id
    SwarmEventBus.emit({
      type: 'proximity_tx_start',
      timestamp: this.time,
      realTimestamp: new Date().toISOString(),
      from,
      to,
      messageId,
      content,
      metadata: { approachMs: 0, directDelivery: true, correlation_id: correlationId }
    } as any)
    
    // Invoke backend delivery immediately with correlation_id
    try {
      await invoke('deliver_agent_message', {
        params: {
          from,
          to,
          content,
          message_id: messageId,
          origin: message.origin || 'system',
          correlationId: correlationId,
          message_type: 'coordination'
        }
      })
      console.log('[SwarmEngine] Direct delivery for director message:', {
        from,
        to,
        messageId,
        origin: message.origin || 'system'
      })
    } catch (error) {
      console.error('[SwarmEngine] Failed to invoke direct delivery:', error)
    }
    
    // Emit message_delivered immediately with correlation_id
    SwarmEventBus.emit({
      type: 'message_delivered',
      timestamp: this.time,
      realTimestamp: new Date().toISOString(),
      from,
      to,
      messageId,
      content,
      approachMs: 0,
      txMs: 0,
      metadata: { directDelivery: true, correlation_id: correlationId }
    } as any)
    
    // Visual feedback for instant communication
    const fromAgent = this.agents.get(from)
    const toAgent = this.agents.get(to)
    if (fromAgent && toAgent) {
      // Brief visual pulse
      fromAgent.visualProperties.glowIntensity = 1.0
      fromAgent.visualProperties.pulseRate = 6.0
      toAgent.visualProperties.glowIntensity = 1.0
      toAgent.visualProperties.pulseRate = 6.0
      
      // Reset after brief period
      setTimeout(() => {
        fromAgent.visualProperties.glowIntensity = 0.5
        fromAgent.visualProperties.pulseRate = 0
        toAgent.visualProperties.glowIntensity = 0.5
        toAgent.visualProperties.pulseRate = 0
      }, 500)
    }
  }
  
  // Process queued messages with fair round-robin scheduler
  processMessageQueue() {
    const now = this.time
    
    // Process messages in retry_wait state
    for (const msg of this.messageQueue) {
      if (msg.state === 'retry_wait' && msg.nextRetryAt && msg.nextRetryAt <= now) {
        // Transition from retry_wait back to queued
        msg.state = 'queued'
        msg.timeout = now + this.chaseConfig.chaseTimeout
        console.log(`[RETRY] Message ${msg.id} ready for retry attempt ${msg.retryAttempt}`, {
          from: msg.from,
          to: msg.to,
          id: msg.id
        })
      }
    }
    
    // Handle expired messages with retry logic
    const expiredMessages: QueuedMessage[] = []
    this.messageQueue = this.messageQueue.filter(msg => {
      // Skip messages that are in retry_wait state
      if (msg.state === 'retry_wait') {
        return true  // Keep in queue
      }
      
      // Check for timeout
      if (msg.timeout < now && !msg.delivered && msg.state !== 'delivered') {
        // Check if we can retry
        const maxRetries = msg.maxRetries ?? this.chaseConfig.maxRetries
        const currentAttempt = msg.retryAttempt || 0
        
        if (this.features.retry && currentAttempt < maxRetries) {
          expiredMessages.push(msg)
          return true  // Keep in queue for retry
        } else {
          // Max retries exceeded or retry disabled
          if (this.features.deliveryStates) {
            msg.state = 'failed'
          }
          console.log(`[FAILED] Message ${msg.id} failed after ${currentAttempt} attempts`, {
            from: msg.from,
            to: msg.to,
            id: msg.id,
            reason: currentAttempt >= maxRetries ? 'max retries exceeded' : 'retry disabled'
          })
          
          // Track retry count for metrics
          this.updateMessageMetrics(msg.id, { retries: currentAttempt })
          return false  // Remove from queue
        }
      }
      return !msg.delivered && msg.state !== 'delivered'
    })
    
    // Schedule retries with exponential backoff and jitter
    for (const msg of expiredMessages) {
      const attempt = (msg.retryAttempt || 0) + 1
      
      // Calculate exponential backoff with jitter
      const baseDelay = Math.min(
        this.chaseConfig.retryBaseDelayMs * Math.pow(2, attempt - 1),
        this.chaseConfig.retryMaxDelayMs
      )
      const jitter = baseDelay * this.chaseConfig.retryJitterPercent * (Math.random() * 2 - 1)
      const retryDelayMs = Math.max(0, baseDelay + jitter)
      
      // Update message for retry
      msg.retryAttempt = attempt
      msg.state = 'retry_wait'
      msg.nextRetryAt = now + retryDelayMs
      
      // Add metadata to indicate this is a retry
      if (typeof msg.message === 'object') {
        msg.message = {
          ...msg.message,
          metadata: {
            ...(msg.message.metadata || {}),
            retry: true,
            retryAttempt: attempt
          }
        }
      } else {
        msg.message = {
          content: msg.message,
          metadata: { retry: true, retryAttempt: attempt }
        }
      }
      
      console.log(`[RETRY] Scheduled retry ${attempt}/${msg.maxRetries ?? this.chaseConfig.maxRetries} for message ${msg.id} in ${retryDelayMs}ms`, {
        from: msg.from,
        to: msg.to,
        id: msg.id,
        baseDelay,
        jitter: Math.round(jitter),
        totalDelay: Math.round(retryDelayMs)
      })
      
      // Track retry for metrics
      this.updateMessageMetrics(msg.id, { retries: attempt })
    }
    
    // Build sender queue for round-robin scheduling
    this.senderQueue.clear()
    for (const msg of this.messageQueue) {
      if (msg.state === 'queued' && !this.chaseStates.has(msg.from)) {
        this.senderQueue.add(msg.from)
      }
    }
    
    // Fair round-robin scheduler
    const sendersToSchedule = Array.from(this.senderQueue)
    if (sendersToSchedule.length === 0) return
    
    // Find starting point for round-robin
    let startIdx = 0
    if (this.lastScheduledSender) {
      const lastIdx = sendersToSchedule.indexOf(this.lastScheduledSender)
      if (lastIdx >= 0) {
        startIdx = (lastIdx + 1) % sendersToSchedule.length
      }
    }
    
    // Track how many chases we've started this tick
    let chasesStartedThisTick = 0
    const maxChasesPerTick = 3  // Limit to prevent overload
    
    // Process senders in round-robin order
    for (let i = 0; i < sendersToSchedule.length && chasesStartedThisTick < maxChasesPerTick; i++) {
      const senderIdx = (startIdx + i) % sendersToSchedule.length
      const senderId = sendersToSchedule[senderIdx]
      
      // Skip if sender already has an active chase
      if (this.chaseStates.has(senderId)) {
        continue
      }
      
      // Check backpressure limits
      if (this.features.backpressure) {
        // Check per-sender limit
        const senderActiveCount = Array.from(this.chaseStates.entries())
          .filter(([id]) => id === senderId).length
        if (senderActiveCount >= this.chaseConfig.perSenderChaseLimit) {
          continue
        }
        
        // Check global limit
        if (this.chaseStates.size >= this.chaseConfig.globalChaseLimit) {
          break  // Stop scheduling for this tick
        }
      }
      
      // Find highest priority message for this sender
      const senderMessages = this.messageQueue
        .filter(msg => msg.from === senderId && msg.state === 'queued')
        .sort((a, b) => {
          // Sort by priority (higher first), then by timestamp (older first)
          if (a.priority !== b.priority) {
            return b.priority - a.priority
          }
          return a.timestamp - b.timestamp
        })
      
      if (senderMessages.length === 0) continue
      
      const msg = senderMessages[0]
      
      // Check per-pair limit
      if (this.features.backpressure) {
        const pairChases = this.pairActiveChases.get(senderId)
        if (pairChases && pairChases.has(msg.to)) {
          continue  // This pair already has an active chase
        }
      }
      
      // Start chase for this message
      this.initiateChase(msg.from, msg.to, msg.message, msg.priority, msg.id)
      msg.timeout = now + this.chaseConfig.chaseTimeout
      
      // Update last scheduled sender for round-robin
      this.lastScheduledSender = senderId
      chasesStartedThisTick++
    }
  }
  
  // Get all agents for rendering
  getAllAgents(): SwarmAgent[] {
    return Array.from(this.agents.values())
  }
  
  // Get active communications for rendering
  getActiveCommunications(): CommunicationEvent[] {
    return Array.from(this.communications.values())
      .filter(comm => this.time - comm.startTime < comm.duration)
  }

  // Get agent interactions for visual connections
  getAgentInteractions(): Array<{
    from: string
    to: string
    distance: number
    strength: number
    type: 'proximity' | 'communication' | 'collaboration'
  }> {
    const interactions = []
    const agents = Array.from(this.agents.values())
    const maxInteractionDistance = 120 // Distance threshold for visual connections
    
    for (let i = 0; i < agents.length; i++) {
      for (let j = i + 1; j < agents.length; j++) {
        const agentA = agents[i]
        const agentB = agents[j]
        
        const distance = Vec3.dist(agentA.position, agentB.position)
        
        if (distance < maxInteractionDistance) {
          // Calculate interaction strength based on distance (closer = stronger)
          const strength = Math.max(0, (maxInteractionDistance - distance) / maxInteractionDistance)
          
          // Determine interaction type
          let type: 'proximity' | 'communication' | 'collaboration' = 'proximity'
          
          // Check if agents are communicating
          if (agentA.communicatingWith?.includes(agentB.id) || 
              agentB.communicatingWith?.includes(agentA.id)) {
            type = 'communication'
          }
          
          // Check if agents are collaborating on same task
          if (agentA.taskId && agentA.taskId === agentB.taskId) {
            type = 'collaboration'
          }
          
          interactions.push({
            from: agentA.id,
            to: agentB.id,
            distance,
            strength,
            type
          })
        }
      }
    }
    
    return interactions
  }

  // Attention-seeking behaviors
  requestAttention(agentId: string, type: 'wave' | 'pulse' | 'approach' | 'error') {
    try {
      console.log(`[SwarmEngine] requestAttention: agent=${agentId}, type=${type}`)
      
      const agent = this.agents.get(agentId)
      if (!agent) {
        console.warn(`[SwarmEngine] Agent not found: ${agentId}`)
        return
      }
      
      this.attentionBehaviors.set(agentId, {
        type,
        startTime: this.time
      })
      
      // Move agent toward camera for 'approach' type
      if (type === 'approach') {
        // Store target position on agent for approach behavior
        // Much closer to camera for dramatic effect
        const targetPosition = { x: 0, y: 50, z: 300 } // Very close to camera
        const originalPosition = { x: agent.position.x, y: agent.position.y, z: agent.position.z }
        
        ;(agent as any).targetPosition = targetPosition
        ;(agent as any).originalPosition = originalPosition
      }
      
      console.log(`[SwarmEngine] Active attention behaviors:`, Array.from(this.attentionBehaviors.entries()))
    } catch (error) {
      console.error(`[SwarmEngine] Error in requestAttention:`, error)
      console.error(`[SwarmEngine] Stack trace:`, (error as any).stack)
    }
  }

  private applyAttentionBehavior(agent: SwarmAgent) {
    const attention = this.attentionBehaviors.get(agent.id)
    if (!attention) return
    
    const elapsed = this.time - attention.startTime
    const duration = 3000 // 3 seconds
    
    // Debug: log which agent is getting attention behavior
    if (elapsed < 100) { // Only log first few frames
      console.log(`[SwarmEngine] Applying ${attention.type} to agent: ${agent.id}`)
    }
    
    if (elapsed > duration) {
      this.attentionBehaviors.delete(agent.id)
      
      // Reset visual properties based on attention type
      const roleColors: Record<string, string> = {
        'director': '#ff6b6b',
        'terminal-core': '#4ecdc4',
        'ui-frontend': '#ffd93d',
        'agent-system': '#95e1d3',
        'context-bridge': '#ff9ff3',
        'integration': '#a29bfe'
      }
      
      // Reset color for error and approach
      if (attention.type === 'error' || attention.type === 'approach') {
        agent.visualProperties.color = roleColors[agent.role] || '#00ff00'
      }
      
      // Reset position for wave
      if (attention.type === 'wave' && (agent as any).originalY !== undefined) {
        agent.position.y = (agent as any).originalY
        delete (agent as any).originalY
      }
      
      // Reset approach-specific properties
      if (attention.type === 'approach') {
        // Reset max speed
        if ((agent as any).originalMaxSpeed) {
          agent.parameters.maxSpeed = (agent as any).originalMaxSpeed
          delete (agent as any).originalMaxSpeed
        }
        
        // Reset size
        if ((agent as any).originalSize) {
          agent.visualProperties.size = (agent as any).originalSize
          delete (agent as any).originalSize
        }
        
        // Optionally move back to original position (or let it stay forward)
        // Uncomment if you want agent to return to original position:
        // if ((agent as any).originalPosition) {
        //   agent.position = (agent as any).originalPosition
        //   delete (agent as any).originalPosition
        // }
        
        delete (agent as any).targetPosition
      }
      
      // Reset common visual properties
      agent.visualProperties.pulseRate = 0
      agent.visualProperties.glowIntensity = 0.5 // default glow
      
      return
    }
    
    switch (attention.type) {
      case 'wave':
        // Subtle sine wave motion
        const waveAmp = 10 // Reduced from 30
        const waveFreq = 0.003 // Slower frequency
        const waveOffset = Math.sin(elapsed * waveFreq) * waveAmp * (1 - elapsed / duration)
        
        // Store original Y position if not already stored
        if (!(agent as any).originalY) {
          (agent as any).originalY = agent.position.y
        }
        
        // Apply wave as offset from original position, not cumulative
        agent.position.y = (agent as any).originalY + waveOffset
        break
        
      case 'pulse':
        // Scale pulsing handled in visual update
        agent.visualProperties.pulseRate = 3.0
        agent.visualProperties.glowIntensity = Math.min(1.0, 
          agent.visualProperties.glowIntensity + 0.3)
        break
        
      case 'approach':
        // Extra attraction to target position
        const targetPos = (agent as any).targetPosition
        if (targetPos && typeof targetPos === 'object' && targetPos.x !== undefined) {
          // Calculate direct movement toward target
          const toTarget = Vec3.sub(targetPos, agent.position)
          const distance = Vec3.mag(toTarget)
          
          // Strong direct movement - bypass normal physics
          if (distance > 10) {
            // Move 20% of the distance each frame for smooth but fast movement
            const moveAmount = Vec3.mult(Vec3.normalize(toTarget), distance * 0.2)
            agent.position = Vec3.add(agent.position, moveAmount)
            
            // Also add some acceleration for natural movement
            const approachForce = this.seek(agent, targetPos)
            agent.acceleration = Vec3.add(agent.acceleration, 
              Vec3.mult(approachForce, 10.0))
          }
          
          // Boost max speed significantly
          if (!(agent as any).originalMaxSpeed) {
            (agent as any).originalMaxSpeed = agent.parameters.maxSpeed
          }
          agent.parameters.maxSpeed = 50 // Very fast
          
          // Visual indicator - bright green glow and scale
          agent.visualProperties.glowIntensity = 1.0
          agent.visualProperties.color = '#00ff88'
          
          // Scale up as it approaches
          const scaleFactor = 1 + (1 - distance / 300) * 0.5 // Up to 1.5x size
          if (!(agent as any).originalSize) {
            (agent as any).originalSize = agent.visualProperties.size
          }
          agent.visualProperties.size = (agent as any).originalSize * scaleFactor
        }
        break
        
      case 'error':
        // More aggressive jitter + red glow
        const jitterStrength = 15
        agent.velocity.x += (Math.random() - 0.5) * jitterStrength
        agent.velocity.z += (Math.random() - 0.5) * jitterStrength
        agent.velocity.y += (Math.random() - 0.5) * jitterStrength * 0.5
        
        // Visual effects
        agent.visualProperties.color = '#ff0000'
        agent.visualProperties.pulseRate = 8.0
        agent.visualProperties.glowIntensity = 1.0
        break
    }
  }
  
  // Live tuning setters for chase configuration
  setChaseSpeed(speed: number) {
    // Convert from UI units/frame to internal speed
    this.chaseConfig.chaseSpeed = speed * 3600 // Scale up appropriately
    console.log('[SwarmEngine] Chase speed updated:', this.chaseConfig.chaseSpeed)
  }
  
  setCommunicationRadius(radius: number) {
    // Convert from UI units to internal pixels
    this.chaseConfig.communicationRadius = radius * 26.67 // Scale factor
    console.log('[SwarmEngine] Communication radius updated:', this.chaseConfig.communicationRadius)
  }
  
  setApproachRadius(radius: number) {
    // Convert from UI units to internal pixels
    this.chaseConfig.approachRadius = radius * 150 // Scale factor
    console.log('[SwarmEngine] Approach radius updated:', this.chaseConfig.approachRadius)
  }
  
  setMessageExchangeDuration(duration: number) {
    this.chaseConfig.messageExchangeDuration = duration
    console.log('[SwarmEngine] Message exchange duration updated:', duration)
  }
  
  setChaseTimeout(timeout: number) {
    this.chaseConfig.chaseTimeout = timeout
    console.log('[SwarmEngine] Chase timeout updated:', timeout)
  }
  
  // Get current configuration
  getChaseConfig() {
    return {
      chaseSpeed: this.chaseConfig.chaseSpeed / 3600, // Convert back to UI units
      communicationRadius: this.chaseConfig.communicationRadius / 26.67,
      approachRadius: this.chaseConfig.approachRadius / 150,
      messageExchangeDuration: this.chaseConfig.messageExchangeDuration,
      chaseTimeout: this.chaseConfig.chaseTimeout,
      pairCohesionSender: this.chaseConfig.pairCohesionSender,
      pairCohesionReceiver: this.chaseConfig.pairCohesionReceiver,
      pairAlignmentBase: this.chaseConfig.pairAlignmentBase,
      pairAlignmentNear: this.chaseConfig.pairAlignmentNear,
      pairSeparationWeight: this.chaseConfig.pairSeparationWeight,
      chaseWanderFactor: this.chaseConfig.chaseWanderFactor,
      receiverMaxSpeedFactor: this.chaseConfig.receiverMaxSpeedFactor,
      adaptiveTimeoutGraceMs: this.chaseConfig.adaptiveTimeoutGraceMs,
      alignmentThreshold: this.chaseConfig.alignmentThreshold,
      alignmentProximityBonus: this.chaseConfig.alignmentProximityBonus / 26.67,
      perSenderChaseLimit: this.chaseConfig.perSenderChaseLimit,
      perPairChaseLimit: this.chaseConfig.perPairChaseLimit,
      globalChaseLimit: this.chaseConfig.globalChaseLimit,
      maxRetries: this.chaseConfig.maxRetries,
      retryBaseDelayMs: this.chaseConfig.retryBaseDelayMs,
      retryMaxDelayMs: this.chaseConfig.retryMaxDelayMs,
      retryJitterPercent: this.chaseConfig.retryJitterPercent
    }
  }
  
  // Get active chases for tracking edge visualization
  getActiveChases(): Array<{ from: string; to: string; startTime: number }> {
    const chases: Array<{ from: string; to: string; startTime: number }> = []
    for (const [fromId, state] of this.chaseStates.entries()) {
      chases.push({
        from: fromId,
        to: state.targetId,
        startTime: state.startTime
      })
    }
    return chases
  }
  
  // Update metrics for a message
  private updateMessageMetrics(messageId: string, metrics: {
    queueWaitMs?: number
    chaseMs?: number
    deliveryMs?: number
    retries?: number
  }) {
    const existing = this.messageMetrics.get(messageId) || {
      queueWaitMs: 0,
      chaseMs: 0,
      deliveryMs: 0,
      retries: 0
    }
    
    this.messageMetrics.set(messageId, {
      queueWaitMs: metrics.queueWaitMs ?? existing.queueWaitMs,
      chaseMs: metrics.chaseMs ?? existing.chaseMs,
      deliveryMs: metrics.deliveryMs ?? existing.deliveryMs,
      retries: metrics.retries ?? existing.retries
    })
  }
  
  // Emit metrics via SwarmEventBus
  private emitMetrics() {
    // Calculate queue metrics
    const queuedMessages = this.messageQueue.filter(m => m.state === 'queued').length
    const retryingMessages = this.messageQueue.filter(m => m.state === 'retry_wait').length
    const activeChases = this.chaseStates.size
    const activeSenders = new Set(Array.from(this.chaseStates.keys())).size
    
    // Calculate latency percentiles from recent messages
    const recentMetrics = Array.from(this.messageMetrics.values()).slice(-100)  // Last 100 messages
    const queueWaitTimes = recentMetrics.map(m => m.queueWaitMs).filter(t => t > 0).sort((a, b) => a - b)
    const deliveryTimes = recentMetrics.map(m => m.deliveryMs).filter(t => t > 0).sort((a, b) => a - b)
    const retryRates = recentMetrics.map(m => m.retries)
    
    const p50 = (arr: number[]) => arr.length > 0 ? arr[Math.floor(arr.length * 0.5)] : 0
    const p95 = (arr: number[]) => arr.length > 0 ? arr[Math.floor(arr.length * 0.95)] : 0
    const p99 = (arr: number[]) => arr.length > 0 ? arr[Math.floor(arr.length * 0.99)] : 0
    const avg = (arr: number[]) => arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0
    
    // Calculate per-sender queue depths
    const queueDepthPerSender = new Map<string, number>()
    for (const msg of this.messageQueue) {
      if (msg.state === 'queued') {
        queueDepthPerSender.set(msg.from, (queueDepthPerSender.get(msg.from) || 0) + 1)
      }
    }
    
    // Calculate per-pair active chases
    const activePairs = new Set<string>()
    for (const [sender, receivers] of this.pairActiveChases.entries()) {
      for (const receiver of receivers) {
        activePairs.add(`${sender}->${receiver}`)
      }
    }
    
    // Emit multiple focused metric events for different aspects
    // Queue depth metric
    SwarmEventBus.emit({
      type: 'metric',
      timestamp: this.time,
      realTimestamp: new Date().toISOString(),
      name: 'queue_depth',
      value: queuedMessages,
      tags: {
        queue_total: String(this.messageQueue.length),
        queue_retrying: String(retryingMessages),
        backpressure_enabled: String(this.features.backpressure)
      }
    } as any)
    
    // Chase activity metric
    SwarmEventBus.emit({
      type: 'metric',
      timestamp: this.time,
      realTimestamp: new Date().toISOString(),
      name: 'active_chases',
      value: activeChases,
      tags: {
        active_senders: String(activeSenders),
        active_pairs: String(activePairs.size),
        per_sender_limit: String(this.chaseConfig.perSenderChaseLimit),
        per_pair_limit: String(this.chaseConfig.perPairChaseLimit),
        global_limit: String(this.chaseConfig.globalChaseLimit),
        global_capped: String(this.chaseStates.size >= this.chaseConfig.globalChaseLimit)
      }
    } as any)
    
    // Queue wait latency metric (P99)
    if (queueWaitTimes.length > 0) {
      SwarmEventBus.emit({
        type: 'metric',
        timestamp: this.time,
        realTimestamp: new Date().toISOString(),
        name: 'queue_wait_p99',
        value: p99(queueWaitTimes),
        tags: {
          queue_wait_p50: String(p50(queueWaitTimes)),
          queue_wait_p95: String(p95(queueWaitTimes)),
          queue_wait_avg: String(Math.round(avg(queueWaitTimes))),
          sample_size: String(queueWaitTimes.length)
        }
      } as any)
    }
    
    // Delivery latency metric (P99)
    if (deliveryTimes.length > 0) {
      SwarmEventBus.emit({
        type: 'metric',
        timestamp: this.time,
        realTimestamp: new Date().toISOString(),
        name: 'delivery_time_p99',
        value: p99(deliveryTimes),
        tags: {
          delivery_p50: String(p50(deliveryTimes)),
          delivery_p95: String(p95(deliveryTimes)),
          delivery_avg: String(Math.round(avg(deliveryTimes))),
          sample_size: String(deliveryTimes.length)
        }
      } as any)
    }
    
    // Retry rate metric
    if (retryRates.length > 0) {
      SwarmEventBus.emit({
        type: 'metric',
        timestamp: this.time,
        realTimestamp: new Date().toISOString(),
        name: 'retry_rate',
        value: avg(retryRates),
        tags: {
          max_retries_per_msg: String(Math.max(...retryRates, 0)),
          messages_with_retries: String(retryRates.filter(r => r > 0).length),
          total_messages: String(retryRates.length),
          retry_enabled: String(this.features.retry)
        }
      } as any)
    }
    
    // Clean up old metrics to prevent memory growth
    if (this.messageMetrics.size > 1000) {
      const entriesToKeep = Array.from(this.messageMetrics.entries()).slice(-500)
      this.messageMetrics.clear()
      for (const [id, metrics] of entriesToKeep) {
        this.messageMetrics.set(id, metrics)
      }
    }
  }
  
  // Get current metrics snapshot
  getMetricsSnapshot() {
    const queuedMessages = this.messageQueue.filter(m => m.state === 'queued').length
    const retryingMessages = this.messageQueue.filter(m => m.state === 'retry_wait').length
    const activeChases = this.chaseStates.size
    
    return {
      queue: {
        queued: queuedMessages,
        retrying: retryingMessages,
        total: this.messageQueue.length
      },
      chases: {
        active: activeChases,
        perSenderLimit: this.chaseConfig.perSenderChaseLimit,
        perPairLimit: this.chaseConfig.perPairChaseLimit,
        globalLimit: this.chaseConfig.globalChaseLimit
      },
      features: { ...this.features }
    }
  }
  
  // Set entire configuration at once
  setChaseConfig(config: {
    chaseSpeed?: number
    communicationRadius?: number
    approachRadius?: number
    messageExchangeDuration?: number
    chaseTimeout?: number
    pairCohesionSender?: number
    pairCohesionReceiver?: number
    pairAlignmentBase?: number
    pairAlignmentNear?: number
    pairSeparationWeight?: number
    chaseWanderFactor?: number
    receiverMaxSpeedFactor?: number
    adaptiveTimeoutGraceMs?: number
    alignmentThreshold?: number
    alignmentProximityBonus?: number
    perSenderChaseLimit?: number
    perPairChaseLimit?: number
    globalChaseLimit?: number
    maxRetries?: number
    retryBaseDelayMs?: number
    retryMaxDelayMs?: number
    retryJitterPercent?: number
  }) {
    if (config.chaseSpeed !== undefined) this.setChaseSpeed(config.chaseSpeed)
    if (config.communicationRadius !== undefined) this.setCommunicationRadius(config.communicationRadius)
    if (config.approachRadius !== undefined) this.setApproachRadius(config.approachRadius)
    if (config.messageExchangeDuration !== undefined) this.setMessageExchangeDuration(config.messageExchangeDuration)
    if (config.chaseTimeout !== undefined) this.setChaseTimeout(config.chaseTimeout)
    if (config.pairCohesionSender !== undefined) this.chaseConfig.pairCohesionSender = config.pairCohesionSender
    if (config.pairCohesionReceiver !== undefined) this.chaseConfig.pairCohesionReceiver = config.pairCohesionReceiver
    if (config.pairAlignmentBase !== undefined) this.chaseConfig.pairAlignmentBase = config.pairAlignmentBase
    if (config.pairAlignmentNear !== undefined) this.chaseConfig.pairAlignmentNear = config.pairAlignmentNear
    if (config.pairSeparationWeight !== undefined) this.chaseConfig.pairSeparationWeight = config.pairSeparationWeight
    if (config.chaseWanderFactor !== undefined) this.chaseConfig.chaseWanderFactor = config.chaseWanderFactor
    if (config.receiverMaxSpeedFactor !== undefined) this.chaseConfig.receiverMaxSpeedFactor = config.receiverMaxSpeedFactor
    if (config.adaptiveTimeoutGraceMs !== undefined) this.chaseConfig.adaptiveTimeoutGraceMs = config.adaptiveTimeoutGraceMs
    if (config.alignmentThreshold !== undefined) this.chaseConfig.alignmentThreshold = config.alignmentThreshold
    if (config.alignmentProximityBonus !== undefined) this.chaseConfig.alignmentProximityBonus = config.alignmentProximityBonus * 26.67
    if (config.perSenderChaseLimit !== undefined) {
      this.chaseConfig.perSenderChaseLimit = config.perSenderChaseLimit
      console.log('[SwarmEngine] Per-sender chase limit updated:', config.perSenderChaseLimit)
    }
    if (config.globalChaseLimit !== undefined) {
      this.chaseConfig.globalChaseLimit = config.globalChaseLimit
      console.log('[SwarmEngine] Global chase limit updated:', config.globalChaseLimit)
    }
    if (config.perPairChaseLimit !== undefined) {
      this.chaseConfig.perPairChaseLimit = config.perPairChaseLimit
      console.log('[SwarmEngine] Per-pair chase limit updated:', config.perPairChaseLimit)
    }
    if (config.maxRetries !== undefined) {
      this.chaseConfig.maxRetries = config.maxRetries
      console.log('[SwarmEngine] Max retries updated:', config.maxRetries)
    }
    if (config.retryBaseDelayMs !== undefined) {
      this.chaseConfig.retryBaseDelayMs = config.retryBaseDelayMs
      console.log('[SwarmEngine] Retry base delay updated:', config.retryBaseDelayMs)
    }
    if (config.retryMaxDelayMs !== undefined) {
      this.chaseConfig.retryMaxDelayMs = config.retryMaxDelayMs
      console.log('[SwarmEngine] Retry max delay updated:', config.retryMaxDelayMs)
    }
    if (config.retryJitterPercent !== undefined) {
      this.chaseConfig.retryJitterPercent = config.retryJitterPercent
      console.log('[SwarmEngine] Retry jitter percent updated:', config.retryJitterPercent)
    }
  }
  
  // Set feature flags
  setFeatures(features: {
    backpressure?: boolean
    retry?: boolean
    deliveryStates?: boolean
    metrics?: boolean
  }) {
    if (features.backpressure !== undefined) {
      this.features.backpressure = features.backpressure
      console.log('[SwarmEngine] Backpressure feature:', features.backpressure ? 'enabled' : 'disabled')
    }
    if (features.retry !== undefined) {
      this.features.retry = features.retry
      console.log('[SwarmEngine] Retry feature:', features.retry ? 'enabled' : 'disabled')
    }
    if (features.deliveryStates !== undefined) {
      this.features.deliveryStates = features.deliveryStates
      console.log('[SwarmEngine] Delivery states feature:', features.deliveryStates ? 'enabled' : 'disabled')
    }
    if (features.metrics !== undefined) {
      this.features.metrics = features.metrics
      console.log('[SwarmEngine] Metrics feature:', features.metrics ? 'enabled' : 'disabled')
    }
  }
  
  // Get feature flags
  getFeatures() {
    return { ...this.features }
  }
}