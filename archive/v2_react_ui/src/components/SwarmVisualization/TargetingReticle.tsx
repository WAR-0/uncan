import { useRef, useEffect } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html, Billboard } from '@react-three/drei'
import * as THREE from 'three'
import { SwarmAgent } from './swarm-behavior-types'
import { CameraMode } from './camera-controller'

interface TargetingReticleProps {
  agent: SwarmAgent
  isLocked: boolean
  cameraMode?: CameraMode
  onLockComplete?: () => void
}

export function TargetingReticle({ agent, isLocked, cameraMode = 'free', onLockComplete }: TargetingReticleProps) {
  const innerRingRef = useRef<THREE.Mesh>(null)
  const outerRingRef = useRef<THREE.Mesh>(null)
  const crosshairRef = useRef<THREE.Group>(null)
  const lockAnimationRef = useRef(0)
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const getRoleColor = () => {
    // Color mapping based on camera mode
    switch (cameraMode) {
      case 'free':
        // Default white for free camera
        return '#ffffff'
      case 'focus':
        // Blue for focus mode
        return '#00aaff'
      case 'follow':
        // Green for follow mode
        return '#00ff88'
      case 'pair':
        // Purple for pair mode
        return '#ff00ff'
      default:
        // Fallback to agent's visual properties or role color
        if (agent.visualProperties?.color) return agent.visualProperties.color
        switch (agent.role) {
          case 'director': return '#00ffff'
          case 'terminal-core': return '#ff6b6b'
          case 'ui-frontend': return '#4ecdc4'
          case 'agent-system': return '#95e77e'
          case 'context-bridge': return '#ffe66d'
          case 'messaging': return '#a8e6cf'
          case 'integration': return '#b4a7d6'
          default: return '#ffffff'
        }
    }
  }

  const color = getRoleColor()

  useEffect(() => {
    if (isLocked && onLockComplete) {
      const timer = setTimeout(onLockComplete, 500)
      return () => clearTimeout(timer)
    }
  }, [isLocked, onLockComplete])

  useFrame((state) => {
    if (!innerRingRef.current || !outerRingRef.current || !crosshairRef.current) return
    
    const time = state.clock.elapsedTime

    if (!prefersReducedMotion) {
      if (isLocked) {
        lockAnimationRef.current = Math.min(lockAnimationRef.current + 0.05, 1)
        
        const lockProgress = lockAnimationRef.current
        const targetScale = 0.8 + (1 - lockProgress) * 0.4
        innerRingRef.current.scale.setScalar(targetScale)
        outerRingRef.current.scale.setScalar(targetScale * 1.3)
        
        innerRingRef.current.rotation.z = time * 2
        outerRingRef.current.rotation.z = -time * 1.5
        
        crosshairRef.current.visible = lockProgress > 0.5
        if (crosshairRef.current.visible) {
          crosshairRef.current.scale.setScalar(lockProgress)
        }
      } else {
        lockAnimationRef.current = Math.max(lockAnimationRef.current - 0.1, 0)
        
        innerRingRef.current.rotation.z = time * 0.5
        outerRingRef.current.rotation.z = -time * 0.3
        
        const breathe = 1 + Math.sin(time * 2) * 0.05
        innerRingRef.current.scale.setScalar(breathe)
        outerRingRef.current.scale.setScalar(breathe * 1.5)
        
        crosshairRef.current.visible = false
      }
    } else {
      innerRingRef.current.scale.setScalar(isLocked ? 0.8 : 1)
      outerRingRef.current.scale.setScalar(isLocked ? 1.04 : 1.5)
      crosshairRef.current.visible = isLocked
    }
  })

  const reticleSize = agent.role === 'director' ? 8 : 5

  return (
    <group position={[agent.position.x, agent.position.y, agent.position.z]}>
      {/* Billboard wrapper to make reticle always face camera */}
      <Billboard
        follow={true}
        lockX={false}
        lockY={false}
        lockZ={false}
      >
        {/* Inner ring */}
        <mesh ref={innerRingRef}>
          <torusGeometry args={[reticleSize, 0.15, 3, 32]} />
          <meshBasicMaterial 
            color={color}
            transparent
            opacity={0.9}
            toneMapped={false}
          />
        </mesh>
        
        {/* Outer ring */}
        <mesh ref={outerRingRef}>
          <torusGeometry args={[reticleSize * 1.5, 0.1, 3, 32]} />
          <meshBasicMaterial 
            color={color}
            transparent
            opacity={0.5}
            toneMapped={false}
          />
        </mesh>
        
        {/* Crosshair (only visible when locked) */}
        <group ref={crosshairRef} visible={false}>
          {/* Horizontal line */}
          <mesh>
            <boxGeometry args={[reticleSize * 2, 0.1, 0.1]} />
            <meshBasicMaterial color={color} transparent opacity={0.7} />
          </mesh>
          {/* Vertical line */}
          <mesh>
            <boxGeometry args={[0.1, reticleSize * 2, 0.1]} />
            <meshBasicMaterial color={color} transparent opacity={0.7} />
          </mesh>
          {/* Forward indicator (Z-axis) - shorter to show direction */}
          <mesh>
            <boxGeometry args={[0.1, 0.1, reticleSize]} />
            <meshBasicMaterial color={color} transparent opacity={0.7} />
          </mesh>
        </group>
      </Billboard>
      
      {/* Lock indicator text - positioned below the reticle */}
      {isLocked && (
        <Html 
          center
          position={[0, -reticleSize * 2, 0]}  // Position below the reticle
        >
          <div 
            className="text-xs font-mono px-2 py-1 rounded pointer-events-none"
            style={{ 
              color, 
              backgroundColor: 'rgba(0,0,0,0.8)',
              border: `1px solid ${color}`,
              whiteSpace: 'nowrap'
            }}
          >
            LOCKED: {agent.id}
          </div>
        </Html>
      )}
    </group>
  )
}