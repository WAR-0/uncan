import { useRef, useEffect, useState, useCallback } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, Grid, Html, Line } from '@react-three/drei'
import * as THREE from 'three'
import { SwarmBehaviorEngine } from './swarm-behavior-engine'
import { 
  SwarmAgent,
  AgentRole,
  AgentState,
  CommunicationEvent,
} from './swarm-behavior-types'
import { DEFAULT_SWARM_CONFIG, DEFAULT_ROLE_TEMPLATES } from './swarm-config-templates'
import { SwarmRelay } from '@/lib/swarmRelay'
import { TargetingReticle } from './TargetingReticle'
import { cameraController } from './camera-controller'
import { getEdgeColor, calculateEdgeOpacity, getThreadKey } from './edge-utils'

export type StrategicZoomLevel = 'tactical' | 'operational' | 'strategic'

interface SwarmVisualizationR3FProps {
  isVisible: boolean
  agentEvents?: any[]
  onAgentClick?: (agentId: string) => void
  onRemoraClick?: (agentId: string, remoraType: string) => void
  onEngineReady?: (engine: SwarmBehaviorEngine) => void
  config?: typeof DEFAULT_SWARM_CONFIG
  enableControls?: boolean
  zoomLevel?: StrategicZoomLevel
  showResourceMeters?: boolean
  showRemoraConnections?: boolean
  directorEngaged?: boolean
  deployedAgents?: string[]
  activeRemoras?: Record<string, string[]>
}

// Agent component - NO spring animation, direct position updates
function Agent({ 
  agent, 
  onClick,
  onHover,
  onUnhover,
  isDirector = false,
  isEngaged = false,
  isHovered = false,
}: { 
  agent: SwarmAgent
  onClick?: () => void
  onHover?: () => void
  onUnhover?: () => void
  isDirector?: boolean
  isEngaged?: boolean
  isHovered?: boolean
}) {
  const meshRef = useRef<THREE.Mesh>(null)
  const groupRef = useRef<THREE.Group>(null)
  
  // Animation and rotation based on velocity
  useFrame((state) => {
    if (!meshRef.current || !groupRef.current) return
    
    // Pulse animation for engaged agents
    if (isEngaged || isDirector) {
      meshRef.current.scale.setScalar(
        1 + Math.sin(state.clock.elapsedTime * 2) * 0.05
      )
    }
    
    // Rotate cone to face exact 3D movement direction
    const velocity = agent.velocity
    const speed = Math.sqrt(velocity.x * velocity.x + velocity.y * velocity.y + velocity.z * velocity.z)
    
    if (speed > 0.1) {
      // Create full 3D direction vector
      const direction = new THREE.Vector3(velocity.x, velocity.y, velocity.z).normalize()
      
      // Create a quaternion to rotate the cone to face the velocity direction
      // The cone initially points up (+Y), we need to rotate it to face the direction
      const up = new THREE.Vector3(0, 1, 0)
      const quaternion = new THREE.Quaternion()
      const matrix = new THREE.Matrix4()
      
      // Look from origin towards the direction, with up vector adjusted if needed
      const lookTarget = new THREE.Vector3().addVectors(
        new THREE.Vector3(0, 0, 0),
        direction
      )
      
      // If direction is mostly vertical, use a different up vector
      const dotUp = Math.abs(direction.dot(up))
      const adjustedUp = dotUp > 0.99 ? new THREE.Vector3(0, 0, 1) : up
      
      matrix.lookAt(new THREE.Vector3(0, 0, 0), lookTarget, adjustedUp)
      quaternion.setFromRotationMatrix(matrix)
      
      // Since cone points up by default and we rotate it by PI/2 in the mesh,
      // we need to adjust the quaternion
      const adjustment = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(1, 0, 0),
        -Math.PI / 2
      )
      quaternion.multiply(adjustment)
      
      // Apply smooth rotation
      groupRef.current.quaternion.slerp(quaternion, 0.1)
    }
  })
  
  // Get color based on state with visual properties
  const getColor = () => {
    // Use visual properties if available
    if (agent.visualProperties?.color) return agent.visualProperties.color
    
    if (isDirector) return '#00ffff' // Cyan for director
    
    switch (agent.state) {
      case 'thinking': return '#ffff00' // Yellow
      case 'working': return '#00ff00' // Green
      case 'blocked': return '#ff0000' // Red
      case 'idle': 
      default: return '#666666' // Gray
    }
  }
  
  // Determine size multiplier based on role (reduced sizes)
  const getSizeMultiplier = () => {
    if (agent.role === 'director') return 2.0
    return 1.0 // Default specialist size
  }
  
  const baseSize = agent.visualProperties?.size || 1.5
  const finalSize = baseSize * getSizeMultiplier()
  
  return (
    <group position={[agent.position.x, agent.position.y, agent.position.z]} ref={groupRef}>
      {/* Invisible larger hit area sphere for easier selection */}
      <mesh
        onClick={(e) => {
          e.stopPropagation()
          onClick?.()
          // Publish via UIEventBus for Live Discussion (defer dynamic import)
          import('../../lib/UIEventBus').then(m => m.UIEventBus.emit('swarm:agent-clicked', { agentId: agent.id })).catch(() => {})
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          onHover?.()
        }}
        onPointerOut={(e) => {
          e.stopPropagation()
          onUnhover?.()
        }}
      >
        <sphereGeometry args={[finalSize * 3, 16, 16]} />
        <meshBasicMaterial 
          visible={false}
          transparent
          opacity={0}
        />
      </mesh>
      
      {/* Visual feedback sphere when hovered */}
      {isHovered && (
        <mesh>
          <sphereGeometry args={[finalSize * 3.2, 16, 16]} />
          <meshBasicMaterial 
            color={getColor()}
            transparent
            opacity={0.1}
            side={THREE.BackSide}
          />
        </mesh>
      )}
      
      {/* Main agent cone pointing forward */}
      <mesh
        ref={meshRef}
        // No pointer events here since the invisible sphere handles it
      >
        <coneGeometry args={[
          finalSize * 0.8,  // radius
          finalSize * 2.5,  // height (length)
          8                 // radial segments
        ]} />
        <meshPhongMaterial 
          color={getColor()}
          emissive={getColor()}
          emissiveIntensity={isHovered ? 0.8 : 0.6}  // Higher emissive for self-illumination
          transparent
          opacity={agent.visualProperties?.opacity || 1}
          toneMapped={false}  // Prevent tone mapping from dimming emissive
        />
      </mesh>
      
      
      {/* Agent label - positioned below the agent */}
      {isHovered && (
        <Html 
          center 
          position={[0, -finalSize * 2.5, 0]}  // Position below the agent
          style={{ pointerEvents: 'none' }}    // Prevent label from blocking clicks
        >
          <div className="bg-black/90 text-white px-2 py-1 rounded text-xs whitespace-nowrap border border-white/20">
            {agent.id} ({agent.state})
          </div>
        </Html>
      )}
    </group>
  )
}

// Communication Edge component with enhanced visuals
function CommunicationEdge({
  event,
  fromAgent,
  toAgent,
  currentTime,
  onClick
}: {
  event: CommunicationEvent
  fromAgent: SwarmAgent
  toAgent: SwarmAgent
  currentTime: number
  onClick?: () => void
}) {
  const lineRef = useRef<any>(null)
  const glowLineRef = useRef<any>(null)
  const [hovered, setHovered] = useState(false)
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  
  const opacity = calculateEdgeOpacity(event.startTime, event.duration, currentTime)
  const color = getEdgeColor(event.type)
  
  // Enhanced fade for exchange_end events
  const isEnding = (event as any).type === 'exchange_end' || 
    (currentTime - event.startTime) / event.duration > 0.8
  
  useFrame((state) => {
    if (!lineRef.current) return
    
    const material = lineRef.current.material as THREE.LineBasicMaterial
    
    if (!prefersReducedMotion) {
      // More dynamic pulsation for active communications
      const pulseSpeed = isEnding ? 2 : 6
      const pulseIntensity = isEnding ? 0.2 : 0.4
      const pulse = Math.sin(state.clock.elapsedTime * pulseSpeed) * pulseIntensity + (1 - pulseIntensity)
      
      // Apply fade effect for ending communications
      const fadeFactor = isEnding ? 0.5 : 1
      material.opacity = opacity * pulse * fadeFactor * (hovered ? 1.2 : 1)
      
      // Update glow line if it exists
      if (glowLineRef.current) {
        const glowMaterial = glowLineRef.current.material as THREE.LineBasicMaterial
        glowMaterial.opacity = material.opacity * 0.3
      }
    } else {
      // Simple opacity for reduced motion
      material.opacity = opacity * (isEnding ? 0.5 : 1) * (hovered ? 1.2 : 1)
    }
  })
  
  if (opacity <= 0) return null
  
  const points = [
    new THREE.Vector3(fromAgent.position.x, fromAgent.position.y, fromAgent.position.z),
    new THREE.Vector3(toAgent.position.x, toAgent.position.y, toAgent.position.z)
  ]
  
  return (
    <group>
      {/* Glow effect line (wider, more transparent) */}
      {!prefersReducedMotion && (
        <Line
          ref={glowLineRef}
          points={points}
          color={color}
          lineWidth={8}
          transparent
          opacity={opacity * 0.3}
          toneMapped={false}
        />
      )}
      
      {/* Main communication line */}
      <Line
        ref={lineRef}
        points={points}
        color={color}
        lineWidth={hovered ? 4 : 2.5}
        transparent
        opacity={opacity}
        toneMapped={false}
        onPointerOver={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
        onClick={(e) => {
          e.stopPropagation()
          onClick?.()
          const threadKey = getThreadKey(fromAgent.id, toAgent.id)
          import('../../lib/UIEventBus').then(m => m.UIEventBus.emit('swarm:thread-clicked', { a: fromAgent.id, b: toAgent.id, threadKey })).catch(() => {})
        }}
      />
      
      {/* Hover tooltip */}
      {hovered && (
        <Html position={[
          (fromAgent.position.x + toAgent.position.x) / 2,
          (fromAgent.position.y + toAgent.position.y) / 2,
          (fromAgent.position.z + toAgent.position.z) / 2
        ]} center>
          <div className="bg-black/90 text-white px-2 py-1 rounded text-xs whitespace-nowrap pointer-events-none border border-white/20">
            <span style={{ color }}>{fromAgent.id}</span>
            <span className="mx-1">↔</span>
            <span style={{ color }}>{toAgent.id}</span>
            {isEnding && <span className="ml-2 opacity-60">(ending)</span>}
          </div>
        </Html>
      )}
    </group>
  )
}

// Main scene content
function SwarmScene({
  agentEvents,
  onAgentClick,
  zoomLevel,
  directorEngaged,
  onEngineReady
}: Omit<SwarmVisualizationR3FProps, 'isVisible'> & { onEngineReady?: (engine: SwarmBehaviorEngine) => void }) {
  const engineRef = useRef<SwarmBehaviorEngine>()
  const [agents, setAgents] = useState<SwarmAgent[]>([])
  const [communications, setCommunications] = useState<CommunicationEvent[]>([])
  const [activeChases, setActiveChases] = useState<Array<{ from: string; to: string; startTime: number }>>([])
  const [hoveredAgentId, setHoveredAgentId] = useState<string | null>(null)
  const [lockedAgentId, setLockedAgentId] = useState<string | null>(null)
  const { camera } = useThree()
  const controlsRef = useRef<any>(null)
  const lastTimeRef = useRef(Date.now())
  const currentTimeRef = useRef(0)
  
  // Initialize swarm engine and camera controller ONCE
  useEffect(() => {
    console.log('[SwarmR3F] Initializing engine')
    const engine = new SwarmBehaviorEngine()
    engineRef.current = engine
    
    // Notify parent component that engine is ready
    if (onEngineReady) {
      onEngineReady(engine)
    }
    
    // Register engine with relay for UI communication
    SwarmRelay.registerEngine(() => engineRef.current || null)
    console.log('[SwarmR3F] Engine registered with SwarmRelay')
    
    // Setup camera controller
    cameraController.setCamera(camera)
    
    // Listen for focus events from LiveDiscussion
    const handleFocusAgent = (event: CustomEvent<{ id: string }>) => {
      console.log('[SwarmR3F] Focus agent request:', event.detail.id)
      const agent = engineRef.current?.getAgent(event.detail.id)
      if (agent) {
        cameraController.focusOnAgent(agent)
      }
    }
    
    const handleFocusPair = (event: CustomEvent<{ a: string; b: string }>) => {
      console.log('[SwarmR3F] Focus pair request:', event.detail.a, '↔', event.detail.b)
      const agentA = engineRef.current?.getAgent(event.detail.a)
      const agentB = engineRef.current?.getAgent(event.detail.b)
      if (agentA && agentB) {
        cameraController.focusOnPair(agentA, agentB)
      }
    }
    
    window.addEventListener('swarm:focus-agent', handleFocusAgent as EventListener)
    window.addEventListener('swarm:focus-pair', handleFocusPair as EventListener)
    
    return () => {
      window.removeEventListener('swarm:focus-agent', handleFocusAgent as EventListener)
      window.removeEventListener('swarm:focus-pair', handleFocusPair as EventListener)
      console.log('[SwarmR3F] Cleaning up engine')
    }
  }, [camera]) // Camera as dep
  
  // Handle agent events - create/update agents
  useEffect(() => {
    if (!engineRef.current) return
    
    console.log('[SwarmR3F] Processing', agentEvents?.length || 0, 'events')
    
    agentEvents?.forEach(event => {
      if (!event || !event.agent) return
      
      // Check if agent exists
      if (!engineRef.current!.getAgent(event.agent)) {
        // Create new agent like the original does
        const role = (event.agentRole || 'integration') as AgentRole
        
        // Skip remora and oracle agents
        if (role === 'remora' || role === 'oracle') {
          return
        }
        
        const template = DEFAULT_ROLE_TEMPLATES[role] || DEFAULT_ROLE_TEMPLATES.integration
        
        // Create initial positions in a circular arrangement
        const agentIndex = engineRef.current!.getAllAgents().length
        const angleStep = (Math.PI * 2) / 8
        const radius = 80
        const angle = agentIndex * angleStep
        
        const agent: SwarmAgent = {
          id: event.agent,
          role: role,
          state: (event.state as AgentState) || 'idle',
          position: role === 'director' ? 
            { 
              x: (Math.random() - 0.5) * 60,
              y: (Math.random() - 0.5) * 60,
              z: (Math.random() - 0.5) * 20
            } : 
            { 
              x: Math.cos(angle) * radius + (Math.random() - 0.5) * 40,
              y: Math.sin(angle) * radius + (Math.random() - 0.5) * 40,
              z: (Math.random() - 0.5) * 30
            },
          velocity: {
            x: (Math.random() - 0.5) * 40,
            y: (Math.random() - 0.5) * 40,
            z: (Math.random() - 0.5) * 10
          },
          acceleration: { x: 0, y: 0, z: 0 },
          parameters: { 
            ...template.baseParameters,
            stateMultipliers: { ...template.baseParameters.stateMultipliers }
          },
          visualProperties: { ...template.visualProperties },
          neighborCache: [],
          lastNeighborUpdate: 0
        }
        
        engineRef.current!.addAgent(agent)
        console.log('[SwarmR3F] Added agent:', agent.id, 'at', agent.position, 'with velocity', agent.velocity)
      } else {
        // Update existing agent state
        const existingAgent = engineRef.current!.getAgent(event.agent)
        if (existingAgent && event.state) {
          existingAgent.state = event.state as AgentState
        }
      }
    })
  }, [agentEvents])
  
  // Adjust camera based on zoom level - farther out for better view
  useEffect(() => {
    const targetPosition = {
      tactical: [80, 60, 120],      // Close view - good for following agents
      operational: [200, 150, 300],  // Field view - see the entire playing area
      strategic: [300, 400, 400]     // Overview - birds-eye perspective
    }[zoomLevel || 'operational']
    
    camera.position.set(...targetPosition as [number, number, number])
    camera.lookAt(0, 0, 0)
  }, [zoomLevel, camera])
  
  // Handle agent hover - just visual feedback, no auto-lock
  const handleAgentHover = useCallback((agentId: string) => {
    setHoveredAgentId(agentId)
  }, [])
  
  const handleAgentUnhover = useCallback(() => {
    setHoveredAgentId(null)
  }, [])
  
  const handleAgentClick = useCallback((agentId: string) => {
    // Immediate lock on click
    setLockedAgentId(agentId)
    cameraController.focusAgent(agentId)
    onAgentClick?.(agentId)
  }, [onAgentClick])
  
  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      // Don't trigger shortcuts when typing in input fields
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return
      }
      
      switch(e.key.toLowerCase()) {
        case 'f':
          // Focus on agent
          if (hoveredAgentId || lockedAgentId) {
            const targetId = hoveredAgentId || lockedAgentId
            cameraController.focusAgent(targetId!)
            setLockedAgentId(targetId)
          }
          break
        case 'g':
          // Follow agent (go with)
          if (hoveredAgentId || lockedAgentId) {
            const targetId = hoveredAgentId || lockedAgentId
            cameraController.followAgent(targetId!)
            setLockedAgentId(targetId)
          }
          break
        case 'p':
          // Focus on Pair
          const activeComms = engineRef.current?.getActiveCommunications()
          if (activeComms && activeComms.length > 0) {
            const comm = activeComms[0]
            cameraController.focusPair(comm.from, comm.to)
          }
          break
        case 'l':
          // Lock/toggle follow mode
          if (lockedAgentId) {
            cameraController.toggleFollow()
          }
          break
        case 'r':
          // Reset camera
          cameraController.reset()
          setLockedAgentId(null)
          break
        case 'escape':
          setLockedAgentId(null)
          cameraController.reset()
          break
      }
      
      // Shift+F for pair focus (legacy support)
      if (e.shiftKey && e.key === 'F') {
        const activeComms = engineRef.current?.getActiveCommunications()
        if (activeComms && activeComms.length > 0) {
          const comm = activeComms[0]
          cameraController.focusPair(comm.from, comm.to)
        }
      }
    }
    
    window.addEventListener('keydown', handleKeyPress)
    return () => window.removeEventListener('keydown', handleKeyPress)
  }, [hoveredAgentId, lockedAgentId])
  
  // Animation loop - update engine and agent positions
  useFrame(() => {
    if (!engineRef.current) return
    
    const currentTime = Date.now()
    const deltaTime = Math.min(currentTime - lastTimeRef.current, 100) // Cap at 100ms
    lastTimeRef.current = currentTime
    currentTimeRef.current = currentTime
    
    // Update the swarm behavior engine with deltaTime in milliseconds
    if (deltaTime > 0) {
      engineRef.current.update(deltaTime)
    }
    
    // Get all agents from engine and update state
    const allAgents = engineRef.current.getAllAgents()
    
    if (allAgents.length > 0) {
      setAgents([...allAgents]) // Force re-render with new array
      cameraController.updateAgents(allAgents)
    }
    
    // Get active communications
    const activeComms = engineRef.current.getActiveCommunications()
    setCommunications(activeComms)
    
    // Get active chases for tracking edges
    const chases = engineRef.current.getActiveChases()
    setActiveChases(chases)
    
    // Update camera controller
    cameraController.update(deltaTime)
  })
  
  return (
    <>
      {/* Brighter lighting for better visibility */}
      <ambientLight intensity={0.4} />
      <pointLight position={[50, 50, 50]} intensity={0.8} />
      <pointLight position={[-50, 50, -50]} intensity={0.8} />
      <pointLight position={[0, 100, 0]} intensity={0.6} />
      
      {/* Grid floor */}
      <Grid 
        args={[200, 200]} 
        cellSize={10}
        cellThickness={0.5}
        cellColor="#333333"
        sectionSize={50}
        sectionThickness={1}
        sectionColor="#666666"
        fadeDistance={200}
        fadeStrength={1}
        infiniteGrid
      />
      
      {/* Tracking Edges (light grey while chasing) */}
      {activeChases.map(chase => {
        const fromAgent = agents.find(a => a.id === chase.from)
        const toAgent = agents.find(a => a.id === chase.to)
        if (!fromAgent || !toAgent) return null
        
        // Don't render tracking edge if there's already a communication edge
        const hasActiveComm = communications.some(
          comm => comm.from === chase.from && comm.to === chase.to
        )
        if (hasActiveComm) return null
        
        const points: [number, number, number][] = [
          [fromAgent.position.x, fromAgent.position.y, fromAgent.position.z + 5],
          [toAgent.position.x, toAgent.position.y, toAgent.position.z + 5]
        ]
        
        return (
          <Line
            key={`tracking-${chase.from}-${chase.to}`}
            points={points}
            color={getEdgeColor('tracking')}
            lineWidth={1.5}
            opacity={0.4}
            transparent
          />
        )
      })}
      
      {/* Communication Edges */}
      {communications.map(comm => {
        const fromAgent = agents.find(a => a.id === comm.from)
        const toAgent = agents.find(a => a.id === comm.to)
        if (!fromAgent || !toAgent) return null
        
        return (
          <CommunicationEdge
            key={comm.id}
            event={comm}
            fromAgent={fromAgent}
            toAgent={toAgent}
            currentTime={currentTimeRef.current}
          />
        )
      })}
      
      {/* Agents */}
      {agents.map(agent => (
        <Agent
          key={agent.id}
          agent={agent}
          onClick={() => handleAgentClick(agent.id)}
          onHover={() => handleAgentHover(agent.id)}
          onUnhover={handleAgentUnhover}
          isDirector={agent.id === 'director' || agent.role === 'director'}
          isEngaged={directorEngaged && (agent.id === 'director' || agent.role === 'director')}
          isHovered={hoveredAgentId === agent.id}
        />
      ))}
      
      {/* Targeting Reticle */}
      {(hoveredAgentId || lockedAgentId) && (
        <TargetingReticle
          agent={agents.find(a => a.id === (lockedAgentId || hoveredAgentId))!}
          isLocked={!!lockedAgentId}
          cameraMode={cameraController.getMode()}
        />
      )}
    </>
  )
}

// Main component
export function SwarmVisualizationR3F(props: SwarmVisualizationR3FProps) {
  const { isVisible, enableControls = true, onEngineReady, ...sceneProps } = props
  const [engineInstance, setEngineInstance] = useState<SwarmBehaviorEngine | null>(null)
  
  // Call parent's onEngineReady when engine is set
  useEffect(() => {
    if (engineInstance && onEngineReady) {
      onEngineReady(engineInstance)
    }
  }, [engineInstance, onEngineReady])
  
  if (!isVisible) return null
  
  return (
    <div className="w-full h-full relative">
      <Canvas
        camera={{
          position: [100, 100, 100],
          fov: 50,
          near: 0.1,
          far: 2000
        }}
        style={{ background: '#0a0a0a' }}
      >
        {/* Camera controls with mouse */}
        {enableControls && (
          <OrbitControls
            ref={(controls) => {
              if (controls) cameraController.setControls(controls)
            }}
            enableRotate={true}
            enableZoom={true}
            enablePan={true}
            minPolarAngle={0}              // Allow looking straight down
            maxPolarAngle={Math.PI * 0.85} // Allow almost horizontal view
            minDistance={30}
            maxDistance={800}
            panSpeed={0.8}
            rotateSpeed={0.5}
            zoomSpeed={1.2}
            mouseButtons={{
              LEFT: THREE.MOUSE.ROTATE,
              MIDDLE: THREE.MOUSE.DOLLY,
              RIGHT: THREE.MOUSE.PAN
            }}
          />
        )}
        
        {/* Very minimal fog - barely visible */}
        <fog attach="fog" args={['#0a0a0a', 500, 2000]} />
        
        {/* Main scene */}
        <SwarmScene {...sceneProps} onEngineReady={setEngineInstance} />
      </Canvas>
    </div>
  )
}