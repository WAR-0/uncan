// swarm-behavior-types.ts
// Core types and schemas for swarm-based agent visualization

import { z } from 'zod'

// Vector3D for position and velocity
export interface Vector3D {
  x: number
  y: number
  z: number
}

// Agent states matching your existing system
export type AgentState = 'idle' | 'thinking' | 'working' | 'communicating' | 'integrating' | 'blocked' | 
                         'seeking' | 'listening' | 'transmitting'

// Agent roles from your architecture
export type AgentRole = 'director' | 'terminal-core' | 'ui-frontend' | 'agent-system' | 
                        'context-bridge' | 'messaging' | 'integration' | 'remora' | 'oracle'

// Visual properties schema
export const VisualPropertiesSchema = z.object({
  color: z.string(),
  size: z.number().min(0.5).max(5.0),
  glowIntensity: z.number().min(0).max(1),
  trailLength: z.number().int().min(0).max(50),
  opacity: z.number().min(0.1).max(1.0),
  pulseRate: z.number().min(0).max(5), // Hz
  iconType: z.string().optional()
})

// Behavior parameters based on Boids algorithm
export const BehaviorParametersSchema = z.object({
  // Core boids parameters
  perceptionRadius: z.number().min(10).max(500),
  separationWeight: z.number().min(0).max(10),
  alignmentWeight: z.number().min(0).max(10),
  cohesionWeight: z.number().min(0).max(10),
  
  // Extended parameters
  maxSpeed: z.number().min(0.1).max(200),  // Increased max for fast movement
  maxForce: z.number().min(0.01).max(20),   // Increased max for strong forces
  wanderStrength: z.number().min(0).max(30), // Increased for more wandering
  
  // Role-specific modifiers
  centerAttraction: z.number().min(0).max(5), // For director
  orbitRadius: z.number().min(0).max(300).optional(),
  orbitSpeed: z.number().min(0).max(2).optional(),
  
  // State-based modifiers
  stateMultipliers: z.record(z.string(), z.number()).default({})
})

// Agent behavior template
export const AgentBehaviorTemplateSchema = z.object({
  role: z.string(),
  baseParameters: BehaviorParametersSchema,
  visualProperties: VisualPropertiesSchema,
  
  // State-specific overrides
  stateOverrides: z.record(z.string(), z.object({
    parameters: BehaviorParametersSchema.partial(),
    visualProperties: VisualPropertiesSchema.partial()
  })).optional(),
  
  // Interaction rules
  interactions: z.object({
    attractToRoles: z.array(z.string()).default([]),
    repelFromRoles: z.array(z.string()).default([]),
    communicationRadius: z.number().min(0).max(1000),
    messagePassingDuration: z.number().min(100).max(5000) // ms
  }).optional()
})

// Runtime agent instance
export interface SwarmAgent {
  id: string
  role: AgentRole
  state: AgentState
  position: Vector3D
  velocity: Vector3D
  acceleration: Vector3D
  
  // Current behavior parameters (after state modifiers)
  parameters: z.infer<typeof BehaviorParametersSchema>
  visualProperties: z.infer<typeof VisualPropertiesSchema>
  
  // Task-specific data
  targetPosition?: Vector3D
  orbitCenter?: Vector3D
  communicatingWith?: string[]
  taskId?: string
  
  // Performance metrics
  performanceMultiplier?: number  // 0.5 to 2.0 based on tokens/sec or other metrics
  
  // Performance optimization
  neighborCache: string[] // IDs of nearby agents
  lastNeighborUpdate: number
}

// Communication event for message passing visualization
export interface CommunicationEvent {
  id: string
  from: string
  to: string
  type: 'delegation' | 'response' | 'coordination' | 'error'
  startTime: number
  duration: number
  visualPath?: Vector3D[] // Optional custom path
}

// Task delegation event
export interface TaskDelegation {
  id: string
  from: string // Director
  to: string[] // Agent IDs
  taskType: string
  position: Vector3D // Where task appears
  timestamp: number
}

// Configuration file structure
export const SwarmConfigSchema = z.object({
  // Global settings
  global: z.object({
    updateRate: z.number().min(30).max(144), // FPS
    maxAgents: z.number().min(1).max(100),
    boundaryType: z.enum(['wrap', 'bounce', 'infinite']),
    boundarySize: z.object({
      width: z.number(),
      height: z.number(),
      depth: z.number()
    }),
    gravityCenter: z.boolean().default(false),
    gravityStrength: z.number().min(0).max(1).default(0.1)
  }),
  
  // Role-specific templates
  roleTemplates: z.record(z.string(), AgentBehaviorTemplateSchema),
  
  // Performance settings
  performance: z.object({
    neighborUpdateInterval: z.number().min(100).max(1000), // ms
    spatialHashCellSize: z.number().min(50).max(500),
    lodDistances: z.array(z.number()), // Level of detail thresholds
    enableTrails: z.boolean().default(true),
    enableGlow: z.boolean().default(true)
  }),
  
  // Accessibility options
  accessibility: z.object({
    reduceMotion: z.boolean().default(false),
    highContrast: z.boolean().default(false),
    showLabels: z.boolean().default(true),
    minimumAgentSize: z.number().min(1).max(3).default(1.5)
  })
})

// Natural language directive mapping
export interface DirectiveMapping {
  pattern: RegExp
  behaviorModifiers: Partial<z.infer<typeof BehaviorParametersSchema>>
  visualModifiers?: Partial<z.infer<typeof VisualPropertiesSchema>>
  duration?: number // How long the modifier lasts
}

// Example directive patterns that map CLAUDE.md style instructions to behaviors
export const DEFAULT_DIRECTIVE_MAPPINGS: DirectiveMapping[] = [
  {
    pattern: /orchestrat(e|ing)/i,
    behaviorModifiers: {
      centerAttraction: 3.0,
      perceptionRadius: 300,
      cohesionWeight: 0.5
    },
    visualModifiers: {
      glowIntensity: 0.8,
      pulseRate: 1.0
    }
  },
  {
    pattern: /delegat(e|ing) to (\w+)/i,
    behaviorModifiers: {
      maxSpeed: 15,
      separationWeight: 0.2
    },
    duration: 2000
  },
  {
    pattern: /integrat(e|ing)/i,
    behaviorModifiers: {
      cohesionWeight: 8.0,
      alignmentWeight: 5.0,
      separationWeight: 0.5
    },
    visualModifiers: {
      color: '#a6e3a1',
      glowIntensity: 1.0
    }
  },
  {
    pattern: /block(ed|ing)/i,
    behaviorModifiers: {
      maxSpeed: 0.5,
      wanderStrength: 0.1
    },
    visualModifiers: {
      color: '#f38ba8',
      pulseRate: 3.0
    }
  }
]

// Type guards
export function isSwarmAgent(obj: any): obj is SwarmAgent {
  return obj && 
    typeof obj.id === 'string' &&
    obj.position && 
    typeof obj.position.x === 'number'
}

export function isValidRole(role: string): role is AgentRole {
  const validRoles: AgentRole[] = ['director', 'terminal-core', 'ui-frontend', 
    'agent-system', 'context-bridge', 'messaging', 'integration', 'remora', 'oracle']
  return validRoles.includes(role as AgentRole)
}