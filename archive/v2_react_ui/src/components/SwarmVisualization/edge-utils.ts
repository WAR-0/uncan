import * as THREE from 'three'
import { CommunicationEvent } from './swarm-behavior-types'

export interface EdgeVisualization {
  id: string
  fromPos: THREE.Vector3
  toPos: THREE.Vector3
  color: string
  opacity: number
  pulsePhase: number
  thickness: number
}

export function getEdgeColor(type: CommunicationEvent['type'] | 'exchange_end' | 'proximity' | 'broadcast' | 'tracking'): string {
  switch (type) {
    case 'delegation': return '#00ffff'
    case 'response': return '#00ff00'
    case 'coordination': return '#ffff00'
    case 'error': return '#ff0000'
    case 'exchange_end': return '#888888'
    case 'proximity': return '#ff00ff'
    case 'broadcast': return '#ffa500'
    case 'tracking': return '#bbbbbb'
    default: return '#ffffff'
  }
}

export function calculateEdgeOpacity(
  startTime: number,
  duration: number,
  currentTime: number,
  fadeOutDuration: number = 500
): number {
  const elapsed = currentTime - startTime
  const progress = elapsed / duration
  
  // If communication has ended, apply fade out
  if (progress >= 1) {
    const fadeProgress = (elapsed - duration) / fadeOutDuration
    if (fadeProgress >= 1) return 0
    return Math.max(0, 1 - fadeProgress)
  }
  
  // Fade in at start
  if (progress < 0.1) return progress * 10
  
  // Fade out near end
  if (progress > 0.8) return Math.max(0.3, (1 - progress) * 5)
  
  // Full opacity during active communication
  return 1
}

export function createEdgeGeometry(
  from: THREE.Vector3,
  to: THREE.Vector3,
  segments: number = 32
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([from, to])
  const points = curve.getPoints(segments)
  return new THREE.BufferGeometry().setFromPoints(points)
}

export function sortAgentIds(id1: string, id2: string): [string, string] {
  return id1 < id2 ? [id1, id2] : [id2, id1]
}

export function getThreadKey(id1: string, id2: string): string {
  const [first, second] = sortAgentIds(id1, id2)
  return `${first}|${second}`
}