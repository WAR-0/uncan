// swarm-performance-extension.ts
// Performance optimization and plugin system for swarm behaviors

import { SwarmAgent, Vector3D, AgentState } from './swarm-behavior-types'

// Level of Detail (LOD) system
export class SwarmLODSystem {
  private lodDistances: number[]
  private cameraPosition: Vector3D = { x: 0, y: 200, z: 400 }
  
  constructor(distances: number[] = [200, 400, 800]) {
    this.lodDistances = distances.sort((a, b) => a - b)
  }
  
  updateCameraPosition(pos: Vector3D) {
    this.cameraPosition = pos
  }
  
  getAgentLOD(agent: SwarmAgent): number {
    const dist = this.distanceToCamera(agent.position)
    
    for (let i = 0; i < this.lodDistances.length; i++) {
      if (dist < this.lodDistances[i]) {
        return i
      }
    }
    
    return this.lodDistances.length
  }
  
  private distanceToCamera(pos: Vector3D): number {
    const dx = pos.x - this.cameraPosition.x
    const dy = pos.y - this.cameraPosition.y
    const dz = pos.z - this.cameraPosition.z
    return Math.sqrt(dx * dx + dy * dy + dz * dz)
  }
  
  // Optimize update frequency based on LOD
  shouldUpdateAgent(agent: SwarmAgent, frameCount: number): boolean {
    const lod = this.getAgentLOD(agent)
    
    // LOD 0: Update every frame
    // LOD 1: Update every 2 frames
    // LOD 2: Update every 4 frames
    // LOD 3+: Update every 8 frames
    const updateInterval = Math.pow(2, Math.min(lod, 3))
    return frameCount % updateInterval === 0
  }
  
  // Optimize visual quality based on LOD
  getVisualQuality(agent: SwarmAgent): {
    showTrail: boolean
    showGlow: boolean
    showDetails: boolean
    updateFrequency: number
  } {
    const lod = this.getAgentLOD(agent)
    
    return {
      showTrail: lod <= 1,
      showGlow: lod <= 2,
      showDetails: lod === 0,
      updateFrequency: Math.pow(2, Math.min(lod, 3))
    }
  }
}

// Behavior plugin system
export interface BehaviorPlugin {
  name: string
  priority: number // Higher priority plugins run first
  
  // Called before standard behaviors
  preBehavior?(agent: SwarmAgent, neighbors: SwarmAgent[], deltaTime: number): Vector3D | null
  
  // Called after standard behaviors
  postBehavior?(agent: SwarmAgent, acceleration: Vector3D, deltaTime: number): Vector3D
  
  // Custom state handler
  handleState?(agent: SwarmAgent, state: AgentState): void
  
  // Visual modifier
  modifyVisuals?(agent: SwarmAgent): void
}

// Emergency behavior plugins
export const EmergencyBehaviors: Record<string, BehaviorPlugin> = {
  collision_avoidance: {
    name: 'CollisionAvoidance',
    priority: 100,
    
    preBehavior(agent: SwarmAgent, neighbors: SwarmAgent[]): Vector3D | null {
      // Emergency collision avoidance
      const dangerRadius = 30
      const avoidForce = { x: 0, y: 0, z: 0 }
      let dangerCount = 0
      
      for (const other of neighbors) {
        const dx = agent.position.x - other.position.x
        const dy = agent.position.y - other.position.y
        const dz = agent.position.z - other.position.z
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz)
        
        if (dist < dangerRadius && dist > 0) {
          // Strong repulsion force
          const force = dangerRadius / dist
          avoidForce.x += (dx / dist) * force
          avoidForce.y += (dy / dist) * force
          avoidForce.z += (dz / dist) * force
          dangerCount++
        }
      }
      
      if (dangerCount > 0) {
        // Override normal behaviors with emergency avoidance
        return {
          x: avoidForce.x * 10,
          y: avoidForce.y * 10,
          z: avoidForce.z * 10
        }
      }
      
      return null
    }
  },
  
  error_recovery: {
    name: 'ErrorRecovery',
    priority: 90,
    
    handleState(agent: SwarmAgent, state: AgentState) {
      if (state === 'blocked') {
        // Add random jitter to escape blocked state
        agent.velocity.x += (Math.random() - 0.5) * 5
        agent.velocity.y += (Math.random() - 0.5) * 5
        agent.velocity.z += (Math.random() - 0.5) * 5
      }
    },
    
    modifyVisuals(agent: SwarmAgent) {
      if (agent.state === 'blocked') {
        // Flash red
        const flash = Math.sin(Date.now() * 0.01) > 0
        agent.visualProperties.color = flash ? '#ff0000' : '#ff6666'
      }
    }
  },
  
  performance_throttle: {
    name: 'PerformanceThrottle',
    priority: 80,
    
    postBehavior(agent: SwarmAgent, acceleration: Vector3D): Vector3D {
      // Reduce acceleration when many agents are nearby
      const crowdingFactor = Math.min(agent.neighborCache.length / 10, 1)
      const throttle = 1 - crowdingFactor * 0.5
      
      return {
        x: acceleration.x * throttle,
        y: acceleration.y * throttle,
        z: acceleration.z * throttle
      }
    }
  }
}

// Task-specific movement patterns
export class TaskMovementPatterns {
  static patterns: Record<string, (agent: SwarmAgent, time: number) => Vector3D> = {
    code_review: (agent: SwarmAgent, time: number) => {
      // Spiral pattern for code review
      const t = time * 0.001
      const radius = 100 + Math.sin(t * 0.5) * 20
      const angle = t * 0.8
      
      return {
        x: Math.cos(angle) * radius - agent.position.x,
        y: Math.sin(t * 0.3) * 30 - agent.position.y,
        z: Math.sin(angle) * radius - agent.position.z
      }
    },
    
    integration_dance: (agent: SwarmAgent, time: number) => {
      // Converging spiral for integration
      const t = time * 0.001
      const radius = Math.max(20, 200 - t * 10)
      const angle = t * 2
      const height = Math.sin(t * 3) * 20
      
      return {
        x: Math.cos(angle) * radius - agent.position.x,
        y: height - agent.position.y,
        z: Math.sin(angle) * radius - agent.position.z
      }
    },
    
    delegation_wave: (agent: SwarmAgent, time: number) => {
      // Wave pattern for delegation
      const t = time * 0.001
      const wave = Math.sin(t * 2 + agent.position.x * 0.01) * 50
      
      return {
        x: 0,
        y: wave - agent.position.y,
        z: Math.cos(t) * 30
      }
    },
    
    search_pattern: (agent: SwarmAgent, time: number) => {
      // Grid search pattern
      const t = Math.floor(time * 0.0005)
      const gridSize = 100
      const x = (t % 10 - 5) * gridSize
      const z = (Math.floor(t / 10) % 10 - 5) * gridSize
      
      return {
        x: x - agent.position.x,
        y: 0,
        z: z - agent.position.z
      }
    }
  }
  
  static getPattern(taskType: string): ((agent: SwarmAgent, time: number) => Vector3D) | null {
    return this.patterns[taskType] || null
  }
}

// Performance monitor
export class SwarmPerformanceMonitor {
  private frameTimings: number[] = []
  private updateTimings: number[] = []
  private agentCounts: number[] = []
  private maxSamples = 60
  
  recordFrame(frameTime: number, updateTime: number, agentCount: number) {
    this.frameTimings.push(frameTime)
    this.updateTimings.push(updateTime)
    this.agentCounts.push(agentCount)
    
    // Keep only recent samples
    if (this.frameTimings.length > this.maxSamples) {
      this.frameTimings.shift()
      this.updateTimings.shift()
      this.agentCounts.shift()
    }
  }
  
  getMetrics(): {
    avgFrameTime: number
    avgUpdateTime: number
    fps: number
    agentCount: number
    performanceScore: number
  } {
    const avgFrameTime = this.average(this.frameTimings)
    const avgUpdateTime = this.average(this.updateTimings)
    const fps = avgFrameTime > 0 ? 1000 / avgFrameTime : 0
    const agentCount = this.agentCounts[this.agentCounts.length - 1] || 0
    
    // Performance score (0-100)
    const targetFPS = 60
    const fpsScore = Math.min(fps / targetFPS, 1) * 50
    const updateScore = Math.min(16 / avgUpdateTime, 1) * 50
    const performanceScore = fpsScore + updateScore
    
    return {
      avgFrameTime,
      avgUpdateTime,
      fps,
      agentCount,
      performanceScore
    }
  }
  
  shouldReduceQuality(): boolean {
    const metrics = this.getMetrics()
    return metrics.performanceScore < 70 || metrics.fps < 45
  }
  
  private average(arr: number[]): number {
    return arr.length > 0 ? arr.reduce((a, b) => a + b) / arr.length : 0
  }
}

// Graceful degradation manager
export class GracefulDegradation {
  private qualityLevel = 3 // 0-3, where 3 is highest quality
  private monitor: SwarmPerformanceMonitor
  
  constructor(monitor: SwarmPerformanceMonitor) {
    this.monitor = monitor
  }
  
  updateQuality(): {
    enableTrails: boolean
    enableGlow: boolean
    updateRate: number
    maxNeighbors: number
    spatialHashSize: number
  } {
    const metrics = this.monitor.getMetrics()
    
    // Adjust quality based on performance
    if (metrics.performanceScore < 60) {
      this.qualityLevel = Math.max(0, this.qualityLevel - 1)
    } else if (metrics.performanceScore > 85 && this.qualityLevel < 3) {
      this.qualityLevel++
    }
    
    // Return quality settings
    switch (this.qualityLevel) {
      case 0: // Minimum quality
        return {
          enableTrails: false,
          enableGlow: false,
          updateRate: 30,
          maxNeighbors: 5,
          spatialHashSize: 300
        }
      
      case 1: // Low quality
        return {
          enableTrails: false,
          enableGlow: true,
          updateRate: 45,
          maxNeighbors: 10,
          spatialHashSize: 200
        }
      
      case 2: // Medium quality
        return {
          enableTrails: true,
          enableGlow: true,
          updateRate: 60,
          maxNeighbors: 20,
          spatialHashSize: 150
        }
      
      case 3: // High quality
      default:
        return {
          enableTrails: true,
          enableGlow: true,
          updateRate: 60,
          maxNeighbors: 50,
          spatialHashSize: 100
        }
    }
  }
}

// Behavior recorder for analysis
export class BehaviorRecorder {
  private recordings: Map<string, Array<{
    timestamp: number
    position: Vector3D
    velocity: Vector3D
    state: AgentState
    neighbors: string[]
  }>> = new Map()
  
  private maxRecordingLength = 1000
  
  record(agent: SwarmAgent) {
    if (!this.recordings.has(agent.id)) {
      this.recordings.set(agent.id, [])
    }
    
    const recording = this.recordings.get(agent.id)!
    recording.push({
      timestamp: Date.now(),
      position: { ...agent.position },
      velocity: { ...agent.velocity },
      state: agent.state,
      neighbors: [...agent.neighborCache]
    })
    
    // Limit recording length
    if (recording.length > this.maxRecordingLength) {
      recording.shift()
    }
  }
  
  getRecording(agentId: string) {
    return this.recordings.get(agentId) || []
  }
  
  exportRecordings(): string {
    const data: any = {}
    this.recordings.forEach((recording, agentId) => {
      data[agentId] = recording
    })
    return JSON.stringify(data, null, 2)
  }
  
  analyzePatterns(agentId: string): {
    avgSpeed: number
    stateDistribution: Record<AgentState, number>
    avgNeighborCount: number
    movementPattern: string
  } {
    const recording = this.getRecording(agentId)
    if (recording.length < 2) {
      return {
        avgSpeed: 0,
        stateDistribution: {} as any,
        avgNeighborCount: 0,
        movementPattern: 'unknown'
      }
    }
    
    // Calculate metrics
    let totalSpeed = 0
    const stateCount: Record<string, number> = {}
    let totalNeighbors = 0
    
    for (let i = 1; i < recording.length; i++) {
      const prev = recording[i - 1]
      const curr = recording[i]
      const dt = (curr.timestamp - prev.timestamp) / 1000
      
      // Speed
      const dx = curr.position.x - prev.position.x
      const dy = curr.position.y - prev.position.y
      const dz = curr.position.z - prev.position.z
      const speed = Math.sqrt(dx * dx + dy * dy + dz * dz) / dt
      totalSpeed += speed
      
      // State distribution
      stateCount[curr.state] = (stateCount[curr.state] || 0) + 1
      
      // Neighbors
      totalNeighbors += curr.neighbors.length
    }
    
    // Detect movement pattern
    const pattern = this.detectMovementPattern(recording)
    
    return {
      avgSpeed: totalSpeed / (recording.length - 1),
      stateDistribution: stateCount as any,
      avgNeighborCount: totalNeighbors / recording.length,
      movementPattern: pattern
    }
  }
  
  private detectMovementPattern(recording: any[]): string {
    // Simple pattern detection
    const positions = recording.map(r => r.position)
    
    // Check for circular motion
    const centerX = positions.reduce((sum, p) => sum + p.x, 0) / positions.length
    const centerZ = positions.reduce((sum, p) => sum + p.z, 0) / positions.length
    
    let totalAngleChange = 0
    for (let i = 1; i < positions.length; i++) {
      const prev = Math.atan2(positions[i-1].z - centerZ, positions[i-1].x - centerX)
      const curr = Math.atan2(positions[i].z - centerZ, positions[i].x - centerX)
      totalAngleChange += curr - prev
    }
    
    if (Math.abs(totalAngleChange) > Math.PI * 2) {
      return 'circular'
    }
    
    // Check for linear motion
    const startEnd = Math.sqrt(
      Math.pow(positions[0].x - positions[positions.length-1].x, 2) +
      Math.pow(positions[0].z - positions[positions.length-1].z, 2)
    )
    const totalDist = positions.reduce((sum, p, i) => {
      if (i === 0) return 0
      return sum + Math.sqrt(
        Math.pow(p.x - positions[i-1].x, 2) +
        Math.pow(p.z - positions[i-1].z, 2)
      )
    }, 0)
    
    if (startEnd / totalDist > 0.8) {
      return 'linear'
    }
    
    return 'wandering'
  }
}