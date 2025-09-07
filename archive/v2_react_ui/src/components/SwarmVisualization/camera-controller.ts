import * as THREE from 'three'
import { OrbitControls } from '@react-three/drei'
import { SwarmAgent, Vector3D } from './swarm-behavior-types'

export type CameraMode = 'free' | 'focus' | 'follow' | 'pair'

interface CameraState {
  mode: CameraMode
  targetAgentId?: string
  secondaryAgentId?: string
  lastPosition: THREE.Vector3
  lastTarget: THREE.Vector3
}

export class CameraController {
  private camera: THREE.Camera | null = null
  private controls: any = null
  private agents: Map<string, SwarmAgent> = new Map()
  private state: CameraState = {
    mode: 'free',
    lastPosition: new THREE.Vector3(100, 100, 100),
    lastTarget: new THREE.Vector3(0, 0, 0)
  }
  
  private config = {
    lerpSpeed: 0.08,
    focusDistance: 80,
    followDistance: 60,
    followHeight: 40,
    pairDistanceMultiplier: 1.5,
    minDistance: 30,
    maxDistance: 300
  }
  
  setCamera(camera: THREE.Camera) {
    this.camera = camera
  }
  
  setControls(controls: any) {
    this.controls = controls
  }
  
  updateAgents(agents: SwarmAgent[]) {
    this.agents.clear()
    agents.forEach(agent => {
      this.agents.set(agent.id, agent)
    })
  }
  
  focusAgent(agentId: string) {
    const agent = this.agents.get(agentId)
    if (!agent) return
    
    // If switching from free mode or to a different agent, set initial camera position
    if (this.state.mode === 'free' || this.state.targetAgentId !== agentId) {
      const targetPos = new THREE.Vector3(
        agent.position.x,
        agent.position.y,
        agent.position.z
      )
      
      // Set initial camera position at a good viewing angle
      const distance = this.config.focusDistance
      const cameraOffset = new THREE.Vector3(
        distance * 0.7,
        distance * 0.7,
        distance * 0.7
      )
      
      const desiredCameraPos = targetPos.clone().add(cameraOffset)
      this.camera?.position.lerp(desiredCameraPos, 0.3)
    }
    
    this.state.mode = 'focus'
    this.state.targetAgentId = agentId
    this.state.secondaryAgentId = undefined
  }
  
  followAgent(agentId: string) {
    const agent = this.agents.get(agentId)
    if (!agent) return
    
    this.state.mode = 'follow'
    this.state.targetAgentId = agentId
    this.state.secondaryAgentId = undefined
  }
  
  focusPair(agentId1: string, agentId2: string) {
    const agent1 = this.agents.get(agentId1)
    const agent2 = this.agents.get(agentId2)
    if (!agent1 || !agent2) return
    
    // If switching from free mode or to different agents, set initial camera position
    if (this.state.mode === 'free' || 
        this.state.targetAgentId !== agentId1 || 
        this.state.secondaryAgentId !== agentId2) {
      
      const pos1 = new THREE.Vector3(agent1.position.x, agent1.position.y, agent1.position.z)
      const pos2 = new THREE.Vector3(agent2.position.x, agent2.position.y, agent2.position.z)
      const midpoint = pos1.clone().add(pos2).multiplyScalar(0.5)
      
      const distance = pos1.distanceTo(pos2)
      const cameraDistance = Math.max(
        this.config.minDistance,
        Math.min(this.config.maxDistance, distance * this.config.pairDistanceMultiplier)
      )
      
      const direction = pos2.clone().sub(pos1).normalize()
      const perpendicular = new THREE.Vector3(-direction.z, 0, direction.x).normalize()
      
      const cameraOffset = perpendicular
        .multiplyScalar(cameraDistance * 0.7)
        .add(new THREE.Vector3(0, cameraDistance * 0.5, 0))
      
      const desiredCameraPos = midpoint.clone().add(cameraOffset)
      this.camera?.position.lerp(desiredCameraPos, 0.3)
    }
    
    this.state.mode = 'pair'
    this.state.targetAgentId = agentId1
    this.state.secondaryAgentId = agentId2
  }
  
  reset() {
    this.state.mode = 'free'
    this.state.targetAgentId = undefined
    this.state.secondaryAgentId = undefined
    
    if (this.camera && this.controls) {
      const defaultPos = new THREE.Vector3(100, 100, 100)
      const defaultTarget = new THREE.Vector3(0, 0, 0)
      
      this.camera.position.lerp(defaultPos, 0.1)
      this.controls.target.lerp(defaultTarget, 0.1)
      this.controls.update()
    }
  }
  
  update(deltaTime: number) {
    if (!this.camera || !this.controls) return
    
    switch (this.state.mode) {
      case 'focus':
        this.updateFocus()
        break
      case 'follow':
        this.updateFollow()
        break
      case 'pair':
        this.updatePair()
        break
      case 'free':
      default:
        break
    }
  }
  
  private updateFocus() {
    const agent = this.agents.get(this.state.targetAgentId!)
    if (!agent) {
      this.reset()
      return
    }
    
    const targetPos = new THREE.Vector3(
      agent.position.x,
      agent.position.y,
      agent.position.z
    )
    
    // Only update the orbit target, let user control camera position
    // This allows rotation and zoom while keeping focus on the agent
    this.controls.target.lerp(targetPos, this.config.lerpSpeed)
    this.controls.update()
    
    this.state.lastTarget.copy(targetPos)
  }
  
  private updateFollow() {
    const agent = this.agents.get(this.state.targetAgentId!)
    if (!agent) {
      this.reset()
      return
    }
    
    const targetPos = new THREE.Vector3(
      agent.position.x,
      agent.position.y,
      agent.position.z
    )
    
    const velocity = new THREE.Vector3(
      agent.velocity.x,
      agent.velocity.y,
      agent.velocity.z
    )
    
    let cameraOffset: THREE.Vector3
    
    if (velocity.length() > 0.1) {
      const behind = velocity.normalize().multiplyScalar(-this.config.followDistance)
      behind.y = this.config.followHeight
      cameraOffset = behind
    } else {
      cameraOffset = new THREE.Vector3(
        this.config.followDistance * 0.5,
        this.config.followHeight,
        this.config.followDistance * 0.5
      )
    }
    
    const desiredCameraPos = targetPos.clone().add(cameraOffset)
    
    this.camera!.position.lerp(desiredCameraPos, this.config.lerpSpeed * 1.5)
    
    const lookAhead = targetPos.clone().add(velocity.normalize().multiplyScalar(20))
    this.controls.target.lerp(lookAhead, this.config.lerpSpeed * 1.5)
    this.controls.update()
    
    this.state.lastPosition.copy(this.camera!.position)
    this.state.lastTarget.copy(lookAhead)
  }
  
  private updatePair() {
    const agent1 = this.agents.get(this.state.targetAgentId!)
    const agent2 = this.agents.get(this.state.secondaryAgentId!)
    
    if (!agent1 || !agent2) {
      this.reset()
      return
    }
    
    const pos1 = new THREE.Vector3(agent1.position.x, agent1.position.y, agent1.position.z)
    const pos2 = new THREE.Vector3(agent2.position.x, agent2.position.y, agent2.position.z)
    
    const midpoint = pos1.clone().add(pos2).multiplyScalar(0.5)
    
    // Only update the orbit target to the midpoint between agents
    // Let user control camera position for rotation and zoom
    this.controls.target.lerp(midpoint, this.config.lerpSpeed)
    this.controls.update()
    
    this.state.lastTarget.copy(midpoint)
  }
  
  getMode(): CameraMode {
    return this.state.mode
  }
  
  getTargetAgentId(): string | undefined {
    return this.state.targetAgentId
  }
  
  getSecondaryAgentId(): string | undefined {
    return this.state.secondaryAgentId
  }
  
  toggleFollow() {
    if (this.state.mode === 'follow' && this.state.targetAgentId) {
      this.focusAgent(this.state.targetAgentId)
    } else if (this.state.mode === 'focus' && this.state.targetAgentId) {
      this.followAgent(this.state.targetAgentId)
    }
  }
  
  // Aliases for backward compatibility
  focusOnAgent(agentOrId: SwarmAgent | string) {
    const agentId = typeof agentOrId === 'string' ? agentOrId : agentOrId.id
    this.focusAgent(agentId)
  }
  
  focusOnPair(agent1: SwarmAgent, agent2: SwarmAgent) {
    this.focusPair(agent1.id, agent2.id)
  }
}

export const cameraController = new CameraController()