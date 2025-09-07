// swarm-config-templates.ts
// Default configurations and role-specific behavior templates

import { z } from 'zod'
import { SwarmConfigSchema, AgentBehaviorTemplateSchema } from './swarm-behavior-types'

// High-speed boids templates for classic flocking behavior
export const DEFAULT_ROLE_TEMPLATES: Record<string, z.infer<typeof AgentBehaviorTemplateSchema>> = {
  director: {
    role: 'director',
    baseParameters: {
      perceptionRadius: 100,
      separationWeight: 1.5,  // Classic boids separation
      alignmentWeight: 1.0,   // Classic boids alignment
      cohesionWeight: 1.0,    // Classic boids cohesion
      maxSpeed: 80.0,         // High speed for dynamic flocking
      maxForce: 4.0,          // Strong turning for responsive movement
      wanderStrength: 2.0,    // Light wandering to keep moving
      centerAttraction: 0.0,  // No center attraction for pure boids
      stateMultipliers: {
        idle: 1.0,
        thinking: 1.0,
        working: 1.0,
        communicating: 1.0,
        integrating: 1.0,
        blocked: 1.0        // Keep agents moving even when blocked
      }
    },
    visualProperties: {
      color: '#89dceb',
      size: 2.5,
      glowIntensity: 0.7,
      trailLength: 20,
      opacity: 1.0,
      pulseRate: 0.5,
      iconType: 'crown'
    },
    stateOverrides: {
      working: {
        parameters: { maxSpeed: 15.0, wanderStrength: 0.1 },
        visualProperties: { glowIntensity: 1.0, pulseRate: 1.0 }
      },
      communicating: {
        parameters: { perceptionRadius: 500 },
        visualProperties: { color: '#a6e3a1', glowIntensity: 0.9 }
      }
    },
    interactions: {
      attractToRoles: [],
      repelFromRoles: [],
      communicationRadius: 600,
      messagePassingDuration: 1500
    }
  },
  
  'terminal-core': {
    role: 'terminal-core',
    baseParameters: {
      perceptionRadius: 100,
      separationWeight: 1.5,
      alignmentWeight: 1.0,
      cohesionWeight: 1.0,
      maxSpeed: 75.0,         // High speed
      maxForce: 4.0,          // Strong turning
      wanderStrength: 2.0,
      centerAttraction: 0.0,
      orbitRadius: 100,
      orbitSpeed: 1.5,
      stateMultipliers: {
        idle: 1.0,
        thinking: 1.0,
        working: 1.0,
        communicating: 1.0,
        integrating: 1.0,
        blocked: 1.0
      }
    },
    visualProperties: {
      color: '#f9e2af',
      size: 1.8,
      glowIntensity: 0.5,
      trailLength: 15,
      opacity: 0.95,
      pulseRate: 0,
      iconType: 'terminal'
    },
    stateOverrides: {
      working: {
        parameters: { orbitSpeed: 0.5, maxSpeed: 18.0 },
        visualProperties: { color: '#fab387', glowIntensity: 0.8 }
      },
      blocked: {
        parameters: { maxSpeed: 6.0, wanderStrength: 3.0 },
        visualProperties: { color: '#f38ba8', pulseRate: 3.0 }
      }
    }
  },
  
  'ui-frontend': {
    role: 'ui-frontend',
    baseParameters: {
      perceptionRadius: 100,
      separationWeight: 1.5,
      alignmentWeight: 1.0,
      cohesionWeight: 1.0,
      maxSpeed: 85.0,         // Fast UI agents
      maxForce: 4.0,
      wanderStrength: 2.0,
      centerAttraction: 0.0,
      orbitRadius: 150,
      orbitSpeed: 2.0,
      stateMultipliers: {
        idle: 1.0,
        thinking: 1.0,
        working: 1.0,
        communicating: 1.0,
        integrating: 1.0,
        blocked: 1.0
      }
    },
    visualProperties: {
      color: '#89b4fa',
      size: 2.0,
      glowIntensity: 0.6,
      trailLength: 25,
      opacity: 0.9,
      pulseRate: 0,
      iconType: 'layers'
    },
    stateOverrides: {
      working: {
        parameters: { alignmentWeight: 3.0 },
        visualProperties: { glowIntensity: 0.9, trailLength: 30 }
      },
      integrating: {
        parameters: { cohesionWeight: 5.0, maxSpeed: 22.5 }, // Tripled from 7.5
        visualProperties: { color: '#a6e3a1' }
      }
    }
  },
  
  'agent-system': {
    role: 'agent-system',
    baseParameters: {
      perceptionRadius: 100,
      separationWeight: 1.5,
      alignmentWeight: 1.0,
      cohesionWeight: 1.0,
      maxSpeed: 90.0,         // Fastest agents
      maxForce: 4.0,
      wanderStrength: 2.0,
      centerAttraction: 0.0,
      orbitRadius: 120,
      orbitSpeed: 2.5,
      stateMultipliers: {
        idle: 1.0,
        thinking: 1.0,
        working: 1.0,
        communicating: 1.0,
        integrating: 1.0,
        blocked: 1.0
      }
    },
    visualProperties: {
      color: '#cba6f7',
      size: 1.9,
      glowIntensity: 0.6,
      trailLength: 18,
      opacity: 0.95,
      pulseRate: 0.3,
      iconType: 'network'
    }
  },
  
  'context-bridge': {
    role: 'context-bridge',
    baseParameters: {
      perceptionRadius: 100,
      separationWeight: 1.5,
      alignmentWeight: 1.0,
      cohesionWeight: 1.0,
      maxSpeed: 85.0,
      maxForce: 4.0,
      wanderStrength: 2.0,
      centerAttraction: 0.0,
      stateMultipliers: {
        idle: 1.0,
        thinking: 1.0,
        working: 1.0,
        communicating: 1.0,
        integrating: 1.0,
        blocked: 1.0
      }
    },
    visualProperties: {
      color: '#a6e3a1',
      size: 1.7,
      glowIntensity: 0.5,
      trailLength: 20,
      opacity: 0.85,
      pulseRate: 0.8,
      iconType: 'link'
    },
    stateOverrides: {
      communicating: {
        parameters: { maxSpeed: 27.0, alignmentWeight: 6.0 }, // Tripled from 9.0
        visualProperties: { glowIntensity: 1.0, size: 2.0 }
      }
    },
    interactions: {
      attractToRoles: ['agent-system', 'ui-frontend'],
      repelFromRoles: [],
      communicationRadius: 400,
      messagePassingDuration: 1000
    }
  },
  
  integration: {
    role: 'integration',
    baseParameters: {
      perceptionRadius: 100,
      separationWeight: 1.5,
      alignmentWeight: 1.0,
      cohesionWeight: 1.0,
      maxSpeed: 95.0,         // Fastest agents
      maxForce: 4.0,
      wanderStrength: 2.0,
      centerAttraction: 0.0,
      stateMultipliers: {
        idle: 1.0,
        thinking: 1.0,
        working: 1.0,
        communicating: 1.0,
        integrating: 1.0,
        blocked: 1.0
      }
    },
    visualProperties: {
      color: '#fab387',
      size: 2.2,
      glowIntensity: 0.7,
      trailLength: 30,
      opacity: 0.9,
      pulseRate: 1.0,
      iconType: 'merge'
    },
    stateOverrides: {
      integrating: {
        parameters: { cohesionWeight: 1.2, maxSpeed: 95.0 },
        visualProperties: { glowIntensity: 1.0, size: 2.5 }
      }
    },
    interactions: {
      attractToRoles: ['terminal-core', 'ui-frontend', 'agent-system'],
      repelFromRoles: [],
      communicationRadius: 500,
      messagePassingDuration: 2000
    }
  },
  
  // Remora mini-agents - tighter orbiting, helper-like behavior
  remora: {
    role: 'remora',
    baseParameters: {
      perceptionRadius: 80,      // Smaller perception for tighter groups
      separationWeight: 2.0,     // Higher separation to avoid clustering
      alignmentWeight: 1.5,      // Strong alignment with nearby remoras
      cohesionWeight: 8.0,       // Very high cohesion to stay close to parent
      maxSpeed: 120.0,           // Faster than parent agents
      maxForce: 6.0,             // Agile turning
      wanderStrength: 0.5,       // Low wander - stay focused
      centerAttraction: 0.0,
      orbitRadius: 40,           // Tight orbit around parent
      orbitSpeed: 3.0,           // Fast orbital movement
      stateMultipliers: {
        idle: 1.0,
        thinking: 1.2,
        working: 1.5,
        communicating: 1.0,
        integrating: 1.0,
        blocked: 0.5
      }
    },
    visualProperties: {
      color: '#4ECDC4',          // Default cyan - will be overridden by type
      size: 1.2,                 // 50% of normal agent size
      glowIntensity: 0.4,
      trailLength: 10,           // Short trails
      opacity: 0.9,
      pulseRate: 0,
      iconType: 'helper'
    },
    stateOverrides: {
      working: {
        parameters: { maxSpeed: 150.0, orbitSpeed: 5.0 },
        visualProperties: { glowIntensity: 0.8, pulseRate: 2.0 }
      }
    },
    interactions: {
      attractToRoles: ['director'],  // Always attracted to director
      repelFromRoles: [],
      communicationRadius: 200,
      messagePassingDuration: 500
    }
  },
  
  // Oracle mini-agents - predictive positioning, wider orbits
  oracle: {
    role: 'oracle',
    baseParameters: {
      perceptionRadius: 150,     // Larger perception for predictive behavior
      separationWeight: 2.5,     // Strong separation for distinct positioning
      alignmentWeight: 0.5,      // Low alignment - independent movement
      cohesionWeight: 5.0,       // Moderate cohesion to parent
      maxSpeed: 100.0,           // Moderate speed
      maxForce: 4.0,
      wanderStrength: 3.0,       // Higher wander for scanning behavior
      centerAttraction: 0.0,
      orbitRadius: 80,           // Wider orbit for better view
      orbitSpeed: 1.5,           // Slower, more deliberate movement
      stateMultipliers: {
        idle: 1.0,
        thinking: 2.0,           // Much faster when thinking/predicting
        working: 1.2,
        communicating: 1.5,
        integrating: 1.0,
        blocked: 0.8
      }
    },
    visualProperties: {
      color: '#9B59B6',          // Default purple - will be overridden by type
      size: 1.5,                 // Slightly larger than remoras
      glowIntensity: 0.6,
      trailLength: 20,           // Longer trails for prediction paths
      opacity: 0.8,
      pulseRate: 0.5,            // Gentle pulsing
      iconType: 'oracle'
    },
    stateOverrides: {
      thinking: {
        parameters: { maxSpeed: 150.0, wanderStrength: 5.0 },
        visualProperties: { glowIntensity: 1.0, size: 2.0 }
      }
    },
    interactions: {
      attractToRoles: ['director'],  // Moderate attraction to director
      repelFromRoles: ['oracle'],    // Avoid other oracles for spacing
      communicationRadius: 300,
      messagePassingDuration: 1000
    }
  }
}

// Default swarm configuration
export const DEFAULT_SWARM_CONFIG: z.infer<typeof SwarmConfigSchema> = {
  global: {
    updateRate: 60,
    maxAgents: 50,
    boundaryType: 'bounce',
    boundarySize: {
      width: 1200,
      height: 800,
      depth: 600
    },
    gravityCenter: true,
    gravityStrength: 0.05
  },
  
  roleTemplates: DEFAULT_ROLE_TEMPLATES,
  
  performance: {
    neighborUpdateInterval: 200,
    spatialHashCellSize: 150,
    lodDistances: [200, 400, 800],
    enableTrails: true,
    enableGlow: true
  },
  
  accessibility: {
    reduceMotion: false,
    highContrast: false,
    showLabels: true,
    minimumAgentSize: 1.5
  }
}

// Example scenario configurations
export const SCENARIO_CONFIGS = {
  // High-performance mode for many agents
  performance: {
    ...DEFAULT_SWARM_CONFIG,
    performance: {
      ...DEFAULT_SWARM_CONFIG.performance,
      neighborUpdateInterval: 500,
      spatialHashCellSize: 200,
      enableTrails: false,
      enableGlow: false
    }
  },
  
  // Focused task delegation
  delegation: {
    ...DEFAULT_SWARM_CONFIG,
    roleTemplates: {
      ...DEFAULT_ROLE_TEMPLATES,
      director: {
        ...DEFAULT_ROLE_TEMPLATES.director,
        baseParameters: {
          ...DEFAULT_ROLE_TEMPLATES.director.baseParameters,
          centerAttraction: 5.0,
          perceptionRadius: 600
        }
      }
    }
  },
  
  // Integration phase
  integration: {
    ...DEFAULT_SWARM_CONFIG,
    roleTemplates: Object.fromEntries(
      Object.entries(DEFAULT_ROLE_TEMPLATES).map(([key, template]) => [
        key,
        {
          ...template,
          baseParameters: {
            ...template.baseParameters,
            cohesionWeight: template.baseParameters.cohesionWeight * 3,
            alignmentWeight: template.baseParameters.alignmentWeight * 2,
            maxSpeed: template.baseParameters.maxSpeed * 0.7
          }
        }
      ])
    )
  },
  
  // Error/blocked state
  errorState: {
    ...DEFAULT_SWARM_CONFIG,
    global: {
      ...DEFAULT_SWARM_CONFIG.global,
      gravityStrength: 0.2
    },
    roleTemplates: Object.fromEntries(
      Object.entries(DEFAULT_ROLE_TEMPLATES).map(([key, template]) => [
        key,
        {
          ...template,
          baseParameters: {
            ...template.baseParameters,
            wanderStrength: template.baseParameters.wanderStrength * 3,
            maxSpeed: template.baseParameters.maxSpeed * 0.3
          },
          visualProperties: {
            ...template.visualProperties,
            pulseRate: 2.0
          }
        }
      ])
    )
  }
}

// Parameter validation ranges - optimized for high-speed boids
export const PARAMETER_RANGES = {
  perceptionRadius: { min: 50, max: 200, step: 10 },
  separationWeight: { min: 0.5, max: 3.0, step: 0.1 },
  alignmentWeight: { min: 0.5, max: 2.0, step: 0.1 },
  cohesionWeight: { min: 0.5, max: 2.0, step: 0.1 },
  maxSpeed: { min: 30, max: 150, step: 5 },
  maxForce: { min: 2.0, max: 8.0, step: 0.1 },
  wanderStrength: { min: 1.0, max: 5.0, step: 0.1 },
  centerAttraction: { min: 0, max: 1.0, step: 0.05 },
  orbitRadius: { min: 50, max: 300, step: 10 },
  orbitSpeed: { min: 0.5, max: 5, step: 0.1 }
}

// Visual property ranges
export const VISUAL_RANGES = {
  size: { min: 0.5, max: 5, step: 0.1 },
  glowIntensity: { min: 0, max: 1, step: 0.05 },
  trailLength: { min: 0, max: 50, step: 1 },
  opacity: { min: 0.1, max: 1, step: 0.05 },
  pulseRate: { min: 0, max: 5, step: 0.1 }
}