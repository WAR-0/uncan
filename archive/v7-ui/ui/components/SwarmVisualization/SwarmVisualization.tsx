// SwarmVisualization.tsx
// React component integrating swarm behavior engine with Three.js

import { useRef, useEffect, useState, useCallback } from 'react'
import * as THREE from 'three'
import { SwarmBehaviorEngine } from './swarm-behavior-engine'
import { 
  SwarmAgent,
  AgentRole,
  AgentState,
  TaskDelegation,
  CommunicationEvent,
  DEFAULT_DIRECTIVE_MAPPINGS
} from './swarm-behavior-types'
import { DEFAULT_ROLE_TEMPLATES, DEFAULT_SWARM_CONFIG } from './swarm-config-templates'

// Strategic zoom levels for RTS interface
export type StrategicZoomLevel = 'tactical' | 'operational' | 'strategic'

interface SwarmVisualizationProps {
  isVisible: boolean
  agentEvents?: any[] // Your existing agent events
  onAgentClick?: (agentId: string) => void
  onRemoraClick?: (agentId: string, remoraType: string) => void
  config?: typeof DEFAULT_SWARM_CONFIG
  enableControls?: boolean
  zoomLevel?: StrategicZoomLevel
  showResourceMeters?: boolean
  showRemoraConnections?: boolean
  // Engagement state props (from interaction flow)
  directorEngaged?: boolean
  deployedAgents?: string[]
  activeRemoras?: Record<string, string[]>
}

// Three.js visualization component
export function SwarmVisualization({ 
  isVisible, 
  agentEvents = [],
  onAgentClick,
  onRemoraClick,
  config: providedConfig,
  enableControls = true,
  zoomLevel = 'tactical',
  showResourceMeters = true,
  showRemoraConnections = true,
  directorEngaged = false,
  // deployedAgents = [], // TODO: Use for agent deployment tracking
  activeRemoras = {}
}: SwarmVisualizationProps) {
  // Use default config if none provided or if null
  const config = providedConfig || DEFAULT_SWARM_CONFIG;
  const mountRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<THREE.Scene>()
  const rendererRef = useRef<THREE.WebGLRenderer>()
  const cameraRef = useRef<THREE.OrthographicCamera>()
  const engineRef = useRef<SwarmBehaviorEngine>()
  const agentMeshesRef = useRef<Map<string, THREE.Group>>(new Map())
  const trailsRef = useRef<Map<string, THREE.Line>>(new Map())
  const interactionLinesRef = useRef<Map<string, THREE.Line>>(new Map())
  const frameRef = useRef<number>()
  const [agentList, setAgentList] = useState<SwarmAgent[]>([])
  const miniAgentsRef = useRef<Map<string, { remoras: string[], oracles: string[] }>>(new Map())
  const previousEventCountRef = useRef<number>(0)
  
  // Strategic zoom levels for 2.5D orthographic view  
  const getZoomFrustum = (level: StrategicZoomLevel) => {
    switch (level) {
      case 'tactical':
        return 300  // Closer view
      case 'operational':
        return 450  // Mid-level view
      case 'strategic':
        return 600  // Overview
    }
  }
  
  // Initialize Three.js scene
  useEffect(() => {
    if (!isVisible || !mountRef.current) return
    
    // Scene setup
    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0x0a0a0a)
    scene.fog = new THREE.FogExp2(0x0a0a0a, 0.0008) // Reduced fog density for better visibility
    sceneRef.current = scene
    
    // Get dimensions with fallback
    const width = mountRef.current.clientWidth || window.innerWidth
    const height = mountRef.current.clientHeight || window.innerHeight
    
    console.log('[SwarmVisualization] Canvas dimensions:', { width, height })
    
    // Camera setup for 2.5D orthographic view
    const frustumSize = 400
    const aspect = width / height
    const camera = new THREE.OrthographicCamera(
      -frustumSize * aspect,
      frustumSize * aspect,
      frustumSize,
      -frustumSize,
      0.1,
      2000
    )
    // Position camera straight-on for 2.5D view
    camera.position.set(0, 0, 500)
    camera.lookAt(0, 0, 0)
    cameraRef.current = camera
    
    // Renderer setup
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(width, height)
    renderer.setPixelRatio(window.devicePixelRatio)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    mountRef.current.appendChild(renderer.domElement)
    rendererRef.current = renderer
    
    // Lighting
    const ambientLight = new THREE.AmbientLight(0x404040, 0.5)
    scene.add(ambientLight)
    
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.5)
    directionalLight.position.set(100, 200, 100)
    directionalLight.castShadow = true
    directionalLight.shadow.camera.near = 0.1
    directionalLight.shadow.camera.far = 1000
    directionalLight.shadow.camera.left = -300
    directionalLight.shadow.camera.right = 300
    directionalLight.shadow.camera.top = 300
    directionalLight.shadow.camera.bottom = -300
    scene.add(directionalLight)
    
    // Add boundary box to show agent constraints - matches engine bounds
    const boundaryGeometry = new THREE.BoxGeometry(800, 600, 200) // Matches bounds in applyBoundaries
    const boundaryEdges = new THREE.EdgesGeometry(boundaryGeometry)
    const boundaryMaterial = new THREE.LineBasicMaterial({ 
      color: 0x888888,
      transparent: true, 
      opacity: 0.4 // More visible so agents can see where they should turn
    })
    const boundaryBox = new THREE.LineSegments(boundaryEdges, boundaryMaterial)
    boundaryBox.position.set(0, 0, 0) // Center at origin for screen plane
    scene.add(boundaryBox)
    
    // Initialize swarm engine
    engineRef.current = new SwarmBehaviorEngine(config.performance.spatialHashCellSize)
    
    // Don't add test agents - wait for real agents from the store
    console.log('[SwarmVisualization] Swarm engine initialized, waiting for agents from store...')
    
    // Handle resize
    const handleResize = () => {
      if (!mountRef.current || !camera || !renderer) return
      const width = mountRef.current.clientWidth || window.innerWidth
      const height = mountRef.current.clientHeight || window.innerHeight
      
      // Update orthographic camera bounds
      const frustumSize = getZoomFrustum(zoomLevel)
      const aspect = width / height
      camera.left = -frustumSize * aspect
      camera.right = frustumSize * aspect
      camera.top = frustumSize
      camera.bottom = -frustumSize
      camera.updateProjectionMatrix()
      renderer.setSize(width, height)
    }
    window.addEventListener('resize', handleResize)
    
    return () => {
      window.removeEventListener('resize', handleResize)
      
      // Clean up interaction lines
      interactionLinesRef.current.forEach(line => {
        if (sceneRef.current) {
          sceneRef.current.remove(line)
        }
        line.geometry.dispose()
        if (Array.isArray(line.material)) {
          line.material.forEach(mat => mat.dispose())
        } else {
          line.material.dispose()
        }
      })
      interactionLinesRef.current.clear()
      
      if (mountRef.current && renderer) {
        mountRef.current.removeChild(renderer.domElement)
      }
      renderer?.dispose()
    }
  }, [isVisible, config])
  
  // Handle strategic zoom level changes for orthographic camera
  useEffect(() => {
    if (!cameraRef.current) return
    
    const targetFrustum = getZoomFrustum(zoomLevel)
    const camera = cameraRef.current
    const width = mountRef.current?.clientWidth || window.innerWidth
    const height = mountRef.current?.clientHeight || window.innerHeight
    const aspect = width / height
    
    // Smooth camera transition for RTS feel
    const startLeft = camera.left
    const startRight = camera.right
    const startTop = camera.top
    const startBottom = camera.bottom
    
    const targetLeft = -targetFrustum * aspect
    const targetRight = targetFrustum * aspect
    const targetTop = targetFrustum
    const targetBottom = -targetFrustum
    
    const duration = 800 // milliseconds
    
    let startTime = 0
    const animateCamera = (currentTime: number) => {
      if (startTime === 0) startTime = currentTime
      const elapsed = currentTime - startTime
      const progress = Math.min(elapsed / duration, 1)
      
      // Smooth easing function
      const easeProgress = 1 - Math.pow(1 - progress, 3)
      
      // Interpolate frustum bounds
      camera.left = startLeft + (targetLeft - startLeft) * easeProgress
      camera.right = startRight + (targetRight - startRight) * easeProgress
      camera.top = startTop + (targetTop - startTop) * easeProgress
      camera.bottom = startBottom + (targetBottom - startBottom) * easeProgress
      
      camera.updateProjectionMatrix()
      
      if (progress < 1) {
        requestAnimationFrame(animateCamera)
      }
    }
    
    requestAnimationFrame(animateCamera)
  }, [zoomLevel])
  
  // Spawn mini-agents (remoras/oracles) for an agent based on current conditions
  const spawnMiniAgents = useCallback((agent: SwarmAgent) => {
    const existingMinis = miniAgentsRef.current.get(agent.id) || { remoras: [], oracles: [] }
    const shouldHaveRemoras = (showRemoraConnections && zoomLevel === 'tactical' && 
      ((agent.role === 'director' && directorEngaged) || (activeRemoras[agent.id]?.length > 0)))
    const shouldHaveOracles = (agent.role === 'director' && directorEngaged && zoomLevel === 'tactical')
    
    // Clean up existing mini-agents if conditions changed
    if (!shouldHaveRemoras && existingMinis.remoras.length > 0) {
      existingMinis.remoras.forEach(remoraId => {
        engineRef.current?.removeAgent(remoraId)
      })
      existingMinis.remoras = []
    }
    if (!shouldHaveOracles && existingMinis.oracles.length > 0) {
      existingMinis.oracles.forEach(oracleId => {
        engineRef.current?.removeAgent(oracleId)
      })
      existingMinis.oracles = []
    }
    
    // Add remoras if needed
    if (shouldHaveRemoras && existingMinis.remoras.length === 0 && engineRef.current) {
      const agentRemoras = activeRemoras[agent.id] || []
      const isEngaged = agent.role === 'director' && directorEngaged
      const remoraTypes = agentRemoras.length > 0 ? agentRemoras : 
        agent.role === 'director' ? ['code-critic', 'test-writer', 'researcher', 'fact-checker'] : 
        ['helper-1', 'helper-2', 'helper-3']
      
      const remoraIds: string[] = []
      const remoraTemplate = DEFAULT_ROLE_TEMPLATES.remora
      
      remoraTypes.forEach((remoraType, i) => {
        const remoraId = `${agent.id}-remora-${remoraType}`
        const baseAngle = (i / remoraTypes.length) * Math.PI * 2
        const orbitRadius = 40 // Tight orbit
        
        // Initial position around parent
        const x = agent.position.x + Math.cos(baseAngle) * orbitRadius
        const y = agent.position.y + Math.sin(baseAngle) * orbitRadius
        const z = agent.position.z + (Math.random() - 0.5) * 10
        
        const remoraColor = getRemoraColor(remoraType, isEngaged)
        
        const remoraAgent: SwarmAgent = {
          id: remoraId,
          role: 'remora',
          state: agent.state, // Inherit parent's state
          position: { x, y, z },
          velocity: {
            x: (Math.random() - 0.5) * 60,
            y: (Math.random() - 0.5) * 60,
            z: (Math.random() - 0.5) * 10
          },
          acceleration: { x: 0, y: 0, z: 0 },
          parameters: { ...remoraTemplate.baseParameters },
          visualProperties: {
            ...remoraTemplate.visualProperties,
            color: remoraColor,
            size: 1.2, // 50% of normal size
            opacity: isEngaged ? 0.9 : 0.6
          },
          neighborCache: [],
          lastNeighborUpdate: 0
        }
        
        // Store parent reference and orbit offset
        ;(remoraAgent as any).parentAgentId = agent.id
        ;(remoraAgent as any).orbitOffset = baseAngle
        ;(remoraAgent as any).remoraType = remoraType
        
        engineRef.current?.addAgent(remoraAgent)
        remoraIds.push(remoraId)
      })
      
      existingMinis.remoras = remoraIds
      miniAgentsRef.current.set(agent.id, existingMinis)
    }
    
    // Add oracles if needed
    if (shouldHaveOracles && existingMinis.oracles.length === 0 && engineRef.current) {
      const oracleTypes = ['pattern-predictor', 'task-anticipator', 'resource-scanner']
      const oracleIds: string[] = []
      const oracleTemplate = DEFAULT_ROLE_TEMPLATES.oracle
      
      oracleTypes.forEach((oracleType, i) => {
        const oracleId = `${agent.id}-oracle-${oracleType}`
        const baseAngle = (i / oracleTypes.length) * Math.PI * 2
        const orbitRadius = 80 // Wider orbit for oracles
        
        // Initial position around parent
        const x = agent.position.x + Math.cos(baseAngle) * orbitRadius
        const y = agent.position.y + Math.sin(baseAngle) * orbitRadius
        const z = agent.position.z + Math.sin(baseAngle) * 20
        
        const oracleColor = oracleType === 'pattern-predictor' ? '#9B59B6' :
                           oracleType === 'task-anticipator' ? '#3498DB' :
                           '#1ABC9C'
        
        const oracleAgent: SwarmAgent = {
          id: oracleId,
          role: 'oracle',
          state: 'thinking', // Oracles are always thinking ahead
          position: { x, y, z },
          velocity: {
            x: (Math.random() - 0.5) * 50,
            y: (Math.random() - 0.5) * 50,
            z: (Math.random() - 0.5) * 20
          },
          acceleration: { x: 0, y: 0, z: 0 },
          parameters: { ...oracleTemplate.baseParameters },
          visualProperties: {
            ...oracleTemplate.visualProperties,
            color: oracleColor,
            size: 1.5, // Slightly larger than remoras
            opacity: 0.8,
            pulseRate: 0.5 // Gentle pulsing
          },
          neighborCache: [],
          lastNeighborUpdate: 0
        }
        
        // Store parent reference and orbit offset
        ;(oracleAgent as any).parentAgentId = agent.id
        ;(oracleAgent as any).orbitOffset = baseAngle + i * Math.PI * 0.66
        ;(oracleAgent as any).oracleType = oracleType
        
        engineRef.current?.addAgent(oracleAgent)
        oracleIds.push(oracleId)
      })
      
      existingMinis.oracles = oracleIds
      miniAgentsRef.current.set(agent.id, existingMinis)
    }
    
    // Helper function to get remora colors
    function getRemoraColor(remoraType: string, isActive: boolean): string {
      const baseColors: Record<string, string> = {
        'code-critic': '#FF6B6B',
        'test-writer': '#4ECDC4',
        'researcher': '#FECA57',
        'fact-checker': '#48DBFB',
        'helper-1': '#6C5CE7',
        'helper-2': '#A29BFE',
        'helper-3': '#FD79A8'
      }
      
      const color = baseColors[remoraType] || '#888888'
      // Darken color if not active
      if (!isActive) {
        // Simple color darkening by reducing RGB values
        const r = parseInt(color.slice(1,3), 16) * 0.6
        const g = parseInt(color.slice(3,5), 16) * 0.6
        const b = parseInt(color.slice(5,7), 16) * 0.6
        return `#${Math.floor(r).toString(16).padStart(2,'0')}${Math.floor(g).toString(16).padStart(2,'0')}${Math.floor(b).toString(16).padStart(2,'0')}`
      }
      return color
    }
  }, [showRemoraConnections, zoomLevel, directorEngaged, activeRemoras, engineRef])

  // Create enhanced agent mesh with RTS features
  const createAgentMesh = useCallback((agent: SwarmAgent): THREE.Group => {
    const agentGroup = new THREE.Group()
    agentGroup.userData = { agentId: agent.id }
    
    // Main agent mesh - use directional cone geometry
    const baseSize = agent.visualProperties.size || 2.5 // Default size if undefined
    let sizeMultiplier = 2.5
    if (agent.role === 'director') sizeMultiplier = 4.0
    else if (agent.role === 'remora') sizeMultiplier = 1.0  // Mini-agents are smaller
    else if (agent.role === 'oracle') sizeMultiplier = 1.2
    const finalSize = baseSize * sizeMultiplier
    
    // Create cone geometry that points in the direction of movement
    const geometry = new THREE.ConeGeometry(
      finalSize * 0.8, // radius
      finalSize * 2.5, // height (length of the cone)
      8 // radial segments
    )
    // Rotate cone to point forward by default (along positive Z axis)
    geometry.rotateX(-Math.PI / 2)
    
    const material = new THREE.MeshPhongMaterial({
      color: new THREE.Color(agent.visualProperties.color),
      emissive: new THREE.Color(agent.visualProperties.color),
      emissiveIntensity: agent.visualProperties.glowIntensity * 0.5,
      transparent: true,
      opacity: agent.visualProperties.opacity
    })
    
    const mainMesh = new THREE.Mesh(geometry, material)
    mainMesh.castShadow = true
    mainMesh.receiveShadow = true
    // Ensure director renders on top
    if (agent.role === 'director') {
      mainMesh.renderOrder = 1
    }
    agentGroup.add(mainMesh)
    
    // TODO: Add health bar for RTS interface later
    // Currently hiding health bars as they're not being used
    // When re-enabling, uncomment the block below and ensure showResourceMeters prop is passed
    /*
    if (showResourceMeters && (zoomLevel === 'tactical' || zoomLevel === 'operational')) {
      const healthBarGroup = new THREE.Group()
      healthBarGroup.position.y = agent.visualProperties.size * 8
      
      // Health bar background
      const healthBgGeometry = new THREE.PlaneGeometry(20, 3)
      const healthBgMaterial = new THREE.MeshBasicMaterial({ 
        color: 0x333333, 
        transparent: true, 
        opacity: 0.8 
      })
      const healthBg = new THREE.Mesh(healthBgGeometry, healthBgMaterial)
      healthBarGroup.add(healthBg)
      
      // Health bar foreground (simulated agent health based on state)
      const healthRatio = agent.state === 'working' ? 0.8 : 
                         agent.state === 'blocked' ? 0.3 : 1.0
      const healthFgGeometry = new THREE.PlaneGeometry(20 * healthRatio, 3)
      const healthColor = healthRatio > 0.6 ? 0x00ff00 : healthRatio > 0.3 ? 0xffff00 : 0xff0000
      const healthFgMaterial = new THREE.MeshBasicMaterial({ 
        color: healthColor,
        transparent: true,
        opacity: 0.9
      })
      const healthFg = new THREE.Mesh(healthFgGeometry, healthFgMaterial)
      healthFg.position.x = -10 + (10 * healthRatio)
      healthBarGroup.add(healthFg)
      
      // Make health bar always face camera
      healthBarGroup.lookAt(cameraRef.current?.position || new THREE.Vector3(0, 0, 1))
      agentGroup.add(healthBarGroup)
    }
    */
    
    // Orbitals are now handled separately in updateAgentOrbitals
    
    // Glow effect is now handled through the main mesh emissive properties
    // No separate glow mesh needed - reduces duplicate shapes
    
    return agentGroup
  }, [config, showResourceMeters, showRemoraConnections, zoomLevel])
  
  // Create trail for agent
  const createTrail = useCallback((agent: SwarmAgent): THREE.Line | null => {
    if (!config.performance.enableTrails || agent.visualProperties.trailLength === 0) {
      return null
    }
    
    const points = Array(agent.visualProperties.trailLength)
      .fill(null)
      .map(() => new THREE.Vector3(
        agent.position.x,
        agent.position.y,
        agent.position.z
      ))
    
    const geometry = new THREE.BufferGeometry().setFromPoints(points)
    const material = new THREE.LineBasicMaterial({
      color: new THREE.Color(agent.visualProperties.color),
      transparent: true,
      opacity: 0.3,
      linewidth: 2
    })
    
    return new THREE.Line(geometry, material)
  }, [config])
  
  // Update agent visuals
  const updateAgentVisuals = useCallback(() => {
    if (!engineRef.current || !sceneRef.current) return
    
    const agents = engineRef.current.getAllAgents()
    
    agents.forEach(agent => {
      // Get or create mesh
      let mesh = agentMeshesRef.current.get(agent.id)
      if (!mesh) {
        mesh = createAgentMesh(agent)
        sceneRef.current!.add(mesh)
        agentMeshesRef.current.set(agent.id, mesh)
        
        // Create trail
        const trail = createTrail(agent)
        if (trail) {
          sceneRef.current!.add(trail)
          trailsRef.current.set(agent.id, trail)
        }
      }
      
      // Update position FIRST - check for NaN values and ensure we're not accumulating transforms
      if (!isNaN(agent.position.x) && !isNaN(agent.position.y) && !isNaN(agent.position.z)) {
        // Direct position update without scaling
        mesh.position.set(agent.position.x, agent.position.y, agent.position.z)
        
        // Update rotation to face direction of movement
        const velocity = agent.velocity
        const speed = Math.sqrt(velocity.x * velocity.x + velocity.y * velocity.y + velocity.z * velocity.z)
        if (speed > 0.1) {
          // Calculate target rotation based on velocity direction
          const direction = new THREE.Vector3(velocity.x, velocity.y, velocity.z).normalize()
          const up = new THREE.Vector3(0, 1, 0)
          
          // Create a quaternion to rotate the cone to face the velocity direction
          const quaternion = new THREE.Quaternion()
          const matrix = new THREE.Matrix4()
          matrix.lookAt(new THREE.Vector3(0, 0, 0), direction, up)
          quaternion.setFromRotationMatrix(matrix)
          
          // Apply rotation to the main mesh
          const mainMesh = mesh.children[0] as THREE.Mesh
          if (mainMesh) {
            mainMesh.quaternion.slerp(quaternion, 0.1) // Smooth rotation
          }
        }
      } else {
        console.error('[SwarmVisualization] NaN position detected for agent:', agent.id, agent.position)
        // Reset to center if NaN
        mesh.position.set(0, 0, 0)
      }
      
      // Spawn mini-agents AFTER position is set
      spawnMiniAgents(agent)
      
      // Check if director is too far from center
      if (agent.role === 'director') {
        const dist = Math.sqrt(
          agent.position.x * agent.position.x + 
          agent.position.y * agent.position.y + 
          agent.position.z * agent.position.z
        )
        if (dist > 200) {
          // Suppressed - too noisy: console.warn('[Director] Far from center:', dist)
        }
      }
      
      // Update visual properties of the main mesh (first child)
      const mainMesh = mesh.children[0] as THREE.Mesh
      if (mainMesh && mainMesh.material) {
        const material = mainMesh.material as THREE.MeshPhongMaterial
        
        // Override color for chase states
        let targetColor = agent.visualProperties.color
        let baseGlowIntensity = agent.visualProperties.glowIntensity * 0.5
        
        if (agent.state === 'seeking') {
          targetColor = '#ff9500' // Orange for chasing
          baseGlowIntensity = 0.7
        } else if (agent.state === 'listening') {
          targetColor = '#00d4ff' // Cyan for waiting to receive
          baseGlowIntensity = 0.6
        } else if (agent.state === 'transmitting') {
          targetColor = '#00ff88' // Bright green for exchanging
          baseGlowIntensity = 0.9
        }
        
        material.color.set(targetColor)
        material.emissive.set(targetColor)
        
        // Enhanced glow based on nearby agents
        const interactions = engineRef.current!.getAgentInteractions()
        const nearbyInteractions = interactions.filter(
          interaction => interaction.from === agent.id || interaction.to === agent.id
        )
        
        // Base glow intensity with bonus for interactions
        let glowIntensity = baseGlowIntensity
        if (nearbyInteractions.length > 0) {
          const maxBonus = Math.min(nearbyInteractions.length * 0.2, 0.4)
          glowIntensity += maxBonus
        }
        
        material.emissiveIntensity = Math.min(glowIntensity, 1.0)
        material.opacity = agent.visualProperties.opacity
      }
      
      // Pulse effect on the whole group
      if (agent.visualProperties.pulseRate > 0) {
        const pulse = Math.sin(Date.now() * 0.001 * agent.visualProperties.pulseRate)
        mesh.scale.setScalar(1 + pulse * 0.1)
      } else {
        // Reset scale when pulse is off
        mesh.scale.setScalar(1)
      }
      
      // Update trail
      const trail = trailsRef.current.get(agent.id)
      if (trail) {
        const positions = trail.geometry.attributes.position.array as Float32Array
        // Shift positions
        for (let i = positions.length - 3; i >= 3; i -= 3) {
          positions[i] = positions[i - 3]
          positions[i + 1] = positions[i - 2]
          positions[i + 2] = positions[i - 1]
        }
        // Add new position
        positions[0] = agent.position.x
        positions[1] = agent.position.y
        positions[2] = agent.position.z
        trail.geometry.attributes.position.needsUpdate = true
      }
    })
    
    // Clean up removed agents
    const activeIds = new Set(agents.map(a => a.id))
    agentMeshesRef.current.forEach((mesh, id) => {
      if (!activeIds.has(id)) {
        sceneRef.current!.remove(mesh)
        agentMeshesRef.current.delete(id)
        
        const trail = trailsRef.current.get(id)
        if (trail) {
          sceneRef.current!.remove(trail)
          trailsRef.current.delete(id)
        }
        
        // Clean up mini-agents for removed agents
        const miniAgents = miniAgentsRef.current.get(id)
        if (miniAgents) {
          miniAgents.remoras.forEach(remoraId => engineRef.current?.removeAgent(remoraId))
          miniAgents.oracles.forEach(oracleId => engineRef.current?.removeAgent(oracleId))
          miniAgentsRef.current.delete(id)
        }
      }
    })
  }, [createAgentMesh, createTrail, spawnMiniAgents])
  
  // Render communication lines and agent interactions with enhanced visuals
  const renderCommunications = useCallback(() => {
    if (!engineRef.current || !sceneRef.current) return
    
    const communications = engineRef.current.getActiveCommunications()
    
    communications.forEach(comm => {
      const fromAgent = engineRef.current!.getAgent(comm.from)
      const toAgent = engineRef.current!.getAgent(comm.to)
      const fromMesh = agentMeshesRef.current.get(comm.from)
      const toMesh = agentMeshesRef.current.get(comm.to)
      
      if (fromMesh && toMesh && fromAgent && toAgent) {
        const progress = (Date.now() - comm.startTime) / comm.duration
        
        // Check if agents are in transmitting state (close proximity exchange)
        const isExchanging = fromAgent.state === 'transmitting' && toAgent.state === 'transmitting'
        
        if (isExchanging) {
          // Create pulsing bubble effect for proximity exchange
          const midPoint = fromMesh.position.clone().add(toMesh.position).multiplyScalar(0.5)
          const pulseSize = 15 + Math.sin(Date.now() * 0.008) * 5
          
          // Communication bubble
          const bubbleGeometry = new THREE.SphereGeometry(pulseSize, 16, 16)
          const bubbleMaterial = new THREE.MeshBasicMaterial({
            color: 0x00ffaa,
            transparent: true,
            opacity: 0.3 * (1 - progress),
            wireframe: true
          })
          const bubble = new THREE.Mesh(bubbleGeometry, bubbleMaterial)
          bubble.position.copy(midPoint)
          sceneRef.current!.add(bubble)
          
          // Cleanup
          setTimeout(() => {
            sceneRef.current!.remove(bubble)
            bubbleGeometry.dispose()
            bubbleMaterial.dispose()
          }, 16)
        } else {
          // Standard communication line with particle effect
          const points = [
            fromMesh.position.clone(),
            fromMesh.position.clone().lerp(toMesh.position, progress)
          ]
          
          // Communication color based on type
          const color = comm.type === 'error' ? 0xff0000 : 
                       comm.type === 'delegation' ? 0xffd700 :
                       comm.type === 'coordination' ? 0x00ffff : 0x00ff00
          
          // Main communication line
          const geometry = new THREE.BufferGeometry().setFromPoints(points)
          const material = new THREE.LineBasicMaterial({
            color: color,
            transparent: true,
            opacity: (1 - progress) * 0.8,
            linewidth: 3
          })
          
          const line = new THREE.Line(geometry, material)
          sceneRef.current!.add(line)
          
          // Add particle at message position
          const particleGeometry = new THREE.SphereGeometry(2, 8, 8)
          const particleMaterial = new THREE.MeshBasicMaterial({
            color: color,
            transparent: true,
            opacity: (1 - progress)
          })
          const particle = new THREE.Mesh(particleGeometry, particleMaterial)
          particle.position.copy(points[1])
          sceneRef.current!.add(particle)
          
          // Remove after frame
          setTimeout(() => {
            sceneRef.current!.remove(line)
            sceneRef.current!.remove(particle)
            geometry.dispose()
            material.dispose()
            particleGeometry.dispose()
            particleMaterial.dispose()
          }, 16)
        }
      }
    })
  }, [])

  // Render interaction lines between nearby agents  
  const renderInteractionLines = useCallback(() => {
    if (!engineRef.current || !sceneRef.current) return
    
    const interactions = engineRef.current.getAgentInteractions()
    const currentLineIds = new Set<string>()
    
    interactions.forEach(interaction => {
      const fromMesh = agentMeshesRef.current.get(interaction.from)
      const toMesh = agentMeshesRef.current.get(interaction.to)
      
      if (fromMesh && toMesh) {
        const lineId = `${interaction.from}-${interaction.to}`
        currentLineIds.add(lineId)
        
        let line = interactionLinesRef.current.get(lineId)
        
        if (!line) {
          // Create new interaction line with gradient
          const geometry = new THREE.BufferGeometry()
          const positions = new Float32Array(6) // 2 points * 3 coordinates
          geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
          
          // Add UV coordinates for gradient (0 at start, 1 at end)
          const uvs = new Float32Array([0, 0, 1, 0])
          geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
          
          // Color based on interaction type
          let color = new THREE.Color(0x4a90e2) // Default blue for proximity
          if (interaction.type === 'communication') color = new THREE.Color(0x50e3c2) // Cyan
          if (interaction.type === 'collaboration') color = new THREE.Color(0xf5a623) // Orange
          
          // Create a gradient line using segments
          const segments = 10 // Number of segments for gradient
          const points: THREE.Vector3[] = []
          const colors: THREE.Color[] = []
          
          for (let i = 0; i <= segments; i++) {
            const t = i / segments
            points.push(new THREE.Vector3())
            
            // Gradient: more opaque at ends (0 and 1), less in middle (0.5)
            const edgeStrength = 1.0 - Math.abs(t - 0.5) * 2.0
            const segmentOpacity = 0.2 + edgeStrength * 0.6 // 20% to 80% opacity
            
            // Create color with opacity baked in (for vertex colors)
            const segmentColor = color.clone()
            segmentColor.multiplyScalar(segmentOpacity)
            colors.push(segmentColor)
          }
          
          const lineGeometry = new THREE.BufferGeometry().setFromPoints(points)
          lineGeometry.setAttribute('color', new THREE.Float32BufferAttribute(
            colors.flatMap(c => [c.r, c.g, c.b]), 3
          ))
          
          const material = new THREE.LineBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: interaction.strength,
            linewidth: 2
          })
          
          line = new THREE.Line(lineGeometry, material)
          sceneRef.current!.add(line)
          interactionLinesRef.current.set(lineId, line)
        }
        
        // Update line positions for gradient segments
        const positions = line.geometry.attributes.position.array as Float32Array
        const segments = 10
        
        for (let i = 0; i <= segments; i++) {
          const t = i / segments
          const idx = i * 3
          
          // Interpolate position along the line
          positions[idx] = fromMesh.position.x + (toMesh.position.x - fromMesh.position.x) * t
          positions[idx + 1] = fromMesh.position.y + (toMesh.position.y - fromMesh.position.y) * t
          positions[idx + 2] = fromMesh.position.z + (toMesh.position.z - fromMesh.position.z) * t
        }
        
        line.geometry.attributes.position.needsUpdate = true
        
        // Update opacity based on interaction strength
        const material = line.material as THREE.LineBasicMaterial
        const baseOpacity = Math.max(0.3, 0.6 * interaction.strength) // Higher minimum
        
        // Add subtle animation
        const time = Date.now() * 0.001
        const pulse = Math.sin(time * 2 + interaction.distance * 0.01) * 0.1 + 0.9
        material.opacity = baseOpacity * pulse
      }
    })
    
    // Remove lines that are no longer needed
    interactionLinesRef.current.forEach((line, lineId) => {
      if (!currentLineIds.has(lineId)) {
        sceneRef.current!.remove(line)
        line.geometry.dispose()
        if (Array.isArray(line.material)) {
          line.material.forEach(mat => mat.dispose())
        } else {
          line.material.dispose()
        }
        interactionLinesRef.current.delete(lineId)
      }
    })
  }, [])
  
  // Mini-agents are now handled through the behavior engine
  
  // Animation loop
  useEffect(() => {
    if (!isVisible || !engineRef.current) return
    
    let lastTime = Date.now()
    
    const animate = () => {
      frameRef.current = requestAnimationFrame(animate)
      
      const currentTime = Date.now()
      const deltaTime = Math.min(currentTime - lastTime, 100) // Cap at 100ms to prevent huge jumps
      lastTime = currentTime
      
      // Update swarm simulation
      if (deltaTime > 0) {
        engineRef.current!.update(deltaTime)
      }
      
      // Update visuals
      updateAgentVisuals()
      renderCommunications()
      renderInteractionLines()
      
      // Render scene
      if (rendererRef.current && sceneRef.current && cameraRef.current) {
        rendererRef.current.render(sceneRef.current, cameraRef.current)
      }
    }
    
    animate()
    
    return () => {
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current)
      }
    }
  }, [isVisible, updateAgentVisuals, renderCommunications, renderInteractionLines])
  
  // Process DirectorChat messages for bird-like communication
  const processAgentCommunication = useCallback((event: any) => {
    if (!engineRef.current) return
    
    // Check if this is an agent-to-agent message
    if (event.type === 'agent-chatter' || event.type === 'director-routing') {
      const fromAgent = event.metadata?.fromAgent || event.agent
      const toAgent = event.metadata?.toAgent
      
      if (fromAgent && toAgent) {
        // Check if either agent is the director for instant communication
        const fromAgentObj = engineRef.current.getAgent(fromAgent)
        const toAgentObj = engineRef.current.getAgent(toAgent)
        
        if (fromAgentObj?.role === 'director' || toAgentObj?.role === 'director') {
          // Director communication is instant
          const comm: CommunicationEvent = {
            id: `direct-${Date.now()}`,
            from: fromAgent,
            to: toAgent,
            type: 'delegation',
            startTime: Date.now(),
            duration: 800
          }
          engineRef.current.addCommunication(comm)
        } else {
          // Agent-to-agent requires chasing
          const priority = event.metadata?.priority === 'high' ? 0.9 : 0.5
          engineRef.current.queueAgentMessage(fromAgent, toAgent, {
            content: event.content,
            type: event.type,
            metadata: event.metadata
          }, priority)
        }
      }
    }
  }, [])
  
  // Handle agent events from your existing system
  useEffect(() => {
    if (!engineRef.current) return
    
    // Log only when event count changes significantly
    if (Math.abs(agentEvents.length - previousEventCountRef.current) > 3) {
      console.log('[SwarmVisualization] Agent event count changed:', agentEvents.length);
      previousEventCountRef.current = agentEvents.length;
    }
    
    agentEvents.forEach(event => {
      // Process agent communication messages
      processAgentCommunication(event)
      // Validate event structure
      if (!event || !event.agent) {
        console.warn('[SwarmVisualization] Invalid event:', event)
        return
      }
      
      // Log event processing suppressed - too verbose
      
      // Map your events to swarm agents
      if (!engineRef.current!.getAgent(event.agent)) {
        // Create new agent using the mapped role from the event
        const role = (event.agentRole || 'integration') as AgentRole
        const template = DEFAULT_ROLE_TEMPLATES[role] || DEFAULT_ROLE_TEMPLATES.integration
        
        // Create initial positions in a circular arrangement
        const agentIndex = Object.keys(engineRef.current!.getAllAgents()).length
        const angleStep = (Math.PI * 2) / 8 // Assuming max 8 agents
        const radius = 80 // Reduced from 150 to fit smaller bounds
        const angle = agentIndex * angleStep
        
        
        const agent: SwarmAgent = {
          id: event.agent,
          role: role,
          state: (event.state as AgentState) || 'idle',
          position: role === 'director' ? 
            { 
              x: (Math.random() - 0.5) * 60, // Director spreads out in X (horizontal)
              y: (Math.random() - 0.5) * 60, // Director spreads out in Y (vertical on screen)
              z: (Math.random() - 0.5) * 20  // Small Z variation for depth
            } : 
            { 
              x: Math.cos(angle) * radius + (Math.random() - 0.5) * 40, // Circular in X
              y: Math.sin(angle) * radius + (Math.random() - 0.5) * 40, // Circular in Y (screen vertical)
              z: (Math.random() - 0.5) * 30 // Small Z variation for depth
            },
          velocity: {
            x: (Math.random() - 0.5) * 40, // Horizontal screen movement
            y: (Math.random() - 0.5) * 40, // Vertical screen movement  
            z: (Math.random() - 0.5) * 10  // Minimal depth movement
          },
          acceleration: { x: 0, y: 0, z: 0 },
          // Deep clone the parameters and visual properties to avoid shared references
          parameters: { 
            ...template.baseParameters,
            stateMultipliers: { ...template.baseParameters.stateMultipliers }
          },
          visualProperties: { ...template.visualProperties },
          neighborCache: [],
          lastNeighborUpdate: 0
        }
        
        engineRef.current!.addAgent(agent)
        // Agent added to swarm
      } else {
        // Update existing agent state
        const existingAgent = engineRef.current!.getAgent(event.agent)
        if (existingAgent && event.state) {
          existingAgent.state = event.state as AgentState
          // Removed excessive logging for agent state updates
        }
      }
      
      // Handle event types
      if (event.type === 'delegation') {
        const delegation: TaskDelegation = {
          id: event.id,
          from: 'director',
          to: [event.agent],
          taskType: event.message,
          position: { x: 0, y: 50, z: 0 },
          timestamp: Date.now()
        }
        engineRef.current!.addTaskDelegation(delegation)
        // Pulse attention for delegations
        engineRef.current!.requestAttention(event.agent, 'pulse')
      } else if (event.type === 'response') {
        const comm: CommunicationEvent = {
          id: event.id,
          from: event.agent,
          to: 'director',
          type: 'response',
          startTime: Date.now(),
          duration: 1500
        }
        engineRef.current!.addCommunication(comm)
      }
      
      // Trigger attention for specific events
      if (event.type === 'error' || event.status === 'blocked') {
        engineRef.current!.requestAttention(event.agent, 'error')
      } else if (event.priority === 'high') {
        engineRef.current!.requestAttention(event.agent, 'approach')
      }
      // Don't trigger wave for every state change - too aggressive
    })
    
    // Update agent list for controls
    if (engineRef.current) {
      setAgentList(engineRef.current.getAllAgents())
    }
  }, [agentEvents])
  
  // Mouse interaction
  useEffect(() => {
    if (!rendererRef.current || !cameraRef.current) return
    
    const raycaster = new THREE.Raycaster()
    const mouse = new THREE.Vector2()
    
    const handleClick = (event: MouseEvent) => {
      if (!mountRef.current) return
      
      const rect = mountRef.current.getBoundingClientRect()
      mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
      mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
      
      raycaster.setFromCamera(mouse, cameraRef.current!)
      
      // Get all child objects from agent groups for detailed intersection
      const allObjects: THREE.Object3D[] = []
      Array.from(agentMeshesRef.current.values()).forEach(group => {
        group.traverse(child => {
          if (child instanceof THREE.Mesh) {
            allObjects.push(child)
          }
        })
      })
      
      const intersects = raycaster.intersectObjects(allObjects)
      
      if (intersects.length > 0) {
        const clickedObject = intersects[0].object
        const agentId = clickedObject.parent?.userData?.agentId
        
        if (agentId) {
          // Check if it's a mini-agent
          const agent = engineRef.current?.getAgent(agentId)
          if (agent) {
            if (agent.role === 'remora') {
              // Remora clicked
              const remoraType = (agent as any).remoraType
              const parentId = (agent as any).parentAgentId
              console.log('🔍 Remora clicked:', remoraType, 'on agent:', parentId)
              
              // Visual feedback
              engineRef.current?.requestAttention(agentId, 'pulse')
              
              // Callback for remora interaction
              onRemoraClick?.(parentId, remoraType)
            } else if (agent.role === 'oracle') {
              // Oracle clicked
              const oracleType = (agent as any).oracleType
              const parentId = (agent as any).parentAgentId
              console.log('🔮 Oracle clicked:', oracleType, 'on agent:', parentId)
              
              // Visual feedback
              engineRef.current?.requestAttention(agentId, 'pulse')
              
              // Could add oracle-specific callback here if needed
              onAgentClick?.(agentId)
            } else {
              // Regular agent clicked
              console.log('🎯 Agent clicked:', agentId)
              
              // Visual feedback on agent click
              engineRef.current?.requestAttention(agentId, 'pulse')
              
              // Callback for agent interaction
              onAgentClick?.(agentId)
            }
          }
        }
      }
    }
    
    rendererRef.current.domElement.addEventListener('click', handleClick)
    
    return () => {
      rendererRef.current?.domElement.removeEventListener('click', handleClick)
    }
  }, [onAgentClick])
  
  return (
    <div className="w-full h-full">
      {/* Full viewport interactive background */}
      <div 
        ref={mountRef} 
        className="w-full h-full"
        style={{ 
          cursor: 'grab'
        }}
      />
      
      {/* Optional: Debug attention triggers */}
      {enableControls && agentList.length > 0 && (
        <div className="absolute top-4 right-4 space-y-2 z-10 max-h-[80vh] overflow-y-auto">
          <div className="bg-black/60 backdrop-blur-sm p-2 rounded">
            <h3 className="text-white text-xs font-bold mb-2">Agent Controls ({agentList.length})</h3>
            {agentList.map(agent => (
              <div key={agent.id} className="mb-2">
                <div className="text-white text-xs opacity-70">{agent.id}</div>
                <div className="grid grid-cols-2 gap-1">
                  <button 
                    onClick={() => {
                      console.log('Requesting wave for:', agent.id);
                      engineRef.current?.requestAttention(agent.id, 'wave')
                    }}
                    className="px-2 py-1 bg-blue-500/80 text-white rounded text-xs hover:bg-blue-600/80 transition-colors"
                  >
                    Wave
                  </button>
                  <button 
                    onClick={() => {
                      console.log('Requesting pulse for:', agent.id);
                      engineRef.current?.requestAttention(agent.id, 'pulse')
                    }}
                    className="px-2 py-1 bg-purple-500/80 text-white rounded text-xs hover:bg-purple-600/80 transition-colors"
                  >
                    Pulse
                  </button>
                  <button 
                    onClick={() => {
                      console.log('Requesting approach for:', agent.id);
                      engineRef.current?.requestAttention(agent.id, 'approach')
                    }}
                    className="px-2 py-1 bg-green-500/80 text-white rounded text-xs hover:bg-green-600/80 transition-colors"
                  >
                    Approach
                  </button>
                  <button 
                    onClick={() => {
                      console.log('Requesting error for:', agent.id);
                      engineRef.current?.requestAttention(agent.id, 'error')
                    }}
                    className="px-2 py-1 bg-red-500/80 text-white rounded text-xs hover:bg-red-600/80 transition-colors"
                  >
                    Error
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// Directive parser component
export function DirectiveParser({ 
  directive, 
  onBehaviorUpdate 
}: { 
  directive: string
  onBehaviorUpdate: (agentId: string, modifiers: any) => void 
}) {
  const parseDirective = useCallback((text: string) => {
    // Parse natural language directives like in CLAUDE.md
    DEFAULT_DIRECTIVE_MAPPINGS.forEach((mapping: any) => {
      const match = text.match(mapping.pattern)
      if (match) {
        // Extract agent name if present
        const agentMatch = text.match(/to (\w+[-\w]*)/i)
        const agentId = agentMatch ? agentMatch[1] : 'all'
        
        onBehaviorUpdate(agentId, {
          behaviorModifiers: mapping.behaviorModifiers,
          visualModifiers: mapping.visualModifiers,
          duration: mapping.duration
        })
      }
    })
  }, [onBehaviorUpdate])
  
  useEffect(() => {
    parseDirective(directive)
  }, [directive, parseDirective])
  
  return null
}

// Control panel component
export function SwarmControlPanel({ 
  config,
  onConfigUpdate 
}: {
  config: typeof DEFAULT_SWARM_CONFIG
  onConfigUpdate: (newConfig: any) => void
}) {
  const [selectedRole, setSelectedRole] = useState<string>('director')
  const [showAdvanced, setShowAdvanced] = useState(false)
  
  const handleParameterChange = (role: string, param: string, value: number) => {
    const newConfig = { ...config }
    if (newConfig.roleTemplates[role]) {
      // Type-safe parameter update
      const baseParams = newConfig.roleTemplates[role].baseParameters
      if (param in baseParams) {
        (baseParams as any)[param] = value
        onConfigUpdate(newConfig)
      }
    }
  }
  
  return (
    <div className="absolute top-4 left-4 bg-black/80 text-white p-4 rounded-lg max-w-sm">
      <h3 className="text-lg font-bold mb-2">Swarm Controls</h3>
      
      {/* Role selector */}
      <div className="mb-4">
        <label className="block text-sm mb-1">Agent Role</label>
        <select 
          value={selectedRole}
          onChange={(e) => setSelectedRole(e.target.value)}
          className="w-full bg-gray-800 rounded px-2 py-1"
        >
          {Object.keys(config.roleTemplates).map(role => (
            <option key={role} value={role}>{role}</option>
          ))}
        </select>
      </div>
      
      {/* Basic parameters */}
      <div className="space-y-2">
        <ParameterSlider
          label="Separation"
          value={config.roleTemplates[selectedRole]?.baseParameters.separationWeight || 0}
          min={0}
          max={10}
          step={0.1}
          onChange={(v) => handleParameterChange(selectedRole, 'separationWeight', v)}
        />
        <ParameterSlider
          label="Alignment"
          value={config.roleTemplates[selectedRole]?.baseParameters.alignmentWeight || 0}
          min={0}
          max={10}
          step={0.1}
          onChange={(v) => handleParameterChange(selectedRole, 'alignmentWeight', v)}
        />
        <ParameterSlider
          label="Cohesion"
          value={config.roleTemplates[selectedRole]?.baseParameters.cohesionWeight || 0}
          min={0}
          max={10}
          step={0.1}
          onChange={(v) => handleParameterChange(selectedRole, 'cohesionWeight', v)}
        />
      </div>
      
      {/* Advanced toggle */}
      <button
        onClick={() => setShowAdvanced(!showAdvanced)}
        className="mt-4 text-sm text-blue-400 hover:text-blue-300"
      >
        {showAdvanced ? 'Hide' : 'Show'} Advanced
      </button>
      
      {/* Advanced parameters */}
      {showAdvanced && (
        <div className="mt-4 space-y-2">
          <ParameterSlider
            label="Max Speed"
            value={config.roleTemplates[selectedRole]?.baseParameters.maxSpeed || 10}
            min={0.1}
            max={50}
            step={0.5}
            onChange={(v) => handleParameterChange(selectedRole, 'maxSpeed', v)}
          />
          <ParameterSlider
            label="Perception Radius"
            value={config.roleTemplates[selectedRole]?.baseParameters.perceptionRadius || 200}
            min={10}
            max={1000}
            step={10}
            onChange={(v) => handleParameterChange(selectedRole, 'perceptionRadius', v)}
          />
          <ParameterSlider
            label="Wander Strength"
            value={config.roleTemplates[selectedRole]?.baseParameters.wanderStrength || 1}
            min={0}
            max={10}
            step={0.1}
            onChange={(v) => handleParameterChange(selectedRole, 'wanderStrength', v)}
          />
        </div>
      )}
      
      {/* Accessibility options */}
      <div className="mt-4 pt-4 border-t border-gray-700">
        <h4 className="text-sm font-bold mb-2">Accessibility</h4>
        <label className="flex items-center space-x-2 text-sm">
          <input
            type="checkbox"
            checked={config.accessibility.reduceMotion}
            onChange={(e) => {
              const newConfig = { ...config }
              newConfig.accessibility.reduceMotion = e.target.checked
              onConfigUpdate(newConfig)
            }}
            className="rounded"
          />
          <span>Reduce Motion</span>
        </label>
      </div>
    </div>
  )
}

// Parameter slider component
function ParameterSlider({ 
  label, 
  value, 
  min, 
  max, 
  step, 
  onChange 
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (value: number) => void
}) {
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <span>{value.toFixed(1)}</span>
      </div>
      <input
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full"
      />
    </div>
  )
}