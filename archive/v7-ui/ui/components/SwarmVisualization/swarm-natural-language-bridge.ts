// natural-language-bridge.ts
// Bridge between CLAUDE.md style directives and swarm behaviors

import { 
  AgentState,
  DirectiveMapping,
  BehaviorParametersSchema,
  VisualPropertiesSchema
} from './swarm-behavior-types'
import { z } from 'zod'

// Extended directive patterns for Uncan.AI
export const UNCAN_DIRECTIVE_PATTERNS: DirectiveMapping[] = [
  // Turn-based orchestration
  {
    pattern: /TURN-START Turn (\d+)/i,
    behaviorModifiers: {
      cohesionWeight: 0.2,
      separationWeight: 5.0,
      maxSpeed: 15.0
    },
    visualModifiers: {
      glowIntensity: 1.0,
      pulseRate: 2.0
    },
    duration: 3000
  },
  
  // Task delegation patterns
  {
    pattern: /delegat(e|ing) to (\w+[-\w]*) specialist/i,
    behaviorModifiers: {
      perceptionRadius: 500,
      maxSpeed: 20.0,
      alignmentWeight: 0.1
    },
    visualModifiers: {
      trailLength: 30
    },
    duration: 2000
  },
  
  // Complex orchestration
  {
    pattern: /break(?:ing)? down into (?:technical )?tasks/i,
    behaviorModifiers: {
      separationWeight: 8.0,
      wanderStrength: 0.1,
      centerAttraction: 3.0
    },
    visualModifiers: {
      size: 3.0,
      color: '#89dceb'
    }
  },
  
  // Parallel execution
  {
    pattern: /work(?:ing)? in parallel/i,
    behaviorModifiers: {
      separationWeight: 6.0,
      alignmentWeight: 1.0,
      cohesionWeight: 0.5
    },
    visualModifiers: {
      opacity: 0.8
    }
  },
  
  // Integration phase
  {
    pattern: /integrat(e|ing) (?:components|work)/i,
    behaviorModifiers: {
      cohesionWeight: 10.0,
      alignmentWeight: 7.0,
      separationWeight: 0.2,
      maxSpeed: 25.0
    },
    visualModifiers: {
      color: '#a6e3a1',
      glowIntensity: 1.0,
      size: 2.5
    }
  },
  
  // Error handling
  {
    pattern: /(?:agent )?blocked|error|fail(?:ed|ure)/i,
    behaviorModifiers: {
      maxSpeed: 2.0,
      wanderStrength: 5.0,
      separationWeight: 10.0
    },
    visualModifiers: {
      color: '#f38ba8',
      pulseRate: 4.0,
      glowIntensity: 1.0
    }
  },
  
  // Status checking
  {
    pattern: /check(?:ing)? (?:agent )?status/i,
    behaviorModifiers: {
      perceptionRadius: 600,
      alignmentWeight: 3.0
    },
    visualModifiers: {
      trailLength: 40,
      opacity: 0.7
    },
    duration: 1500
  },
  
  // Communication patterns
  {
    pattern: /communicat(?:e|ing) with (\w+[-\w]*)/i,
    behaviorModifiers: {
      cohesionWeight: 5.0,
      maxSpeed: 18.0
    },
    visualModifiers: {
      glowIntensity: 0.8
    },
    duration: 2000
  },
  
  // Build/Create patterns
  {
    pattern: /build(?:ing)? (?:a )?REST API/i,
    behaviorModifiers: {
      orbitRadius: 200,
      orbitSpeed: 1.5,
      cohesionWeight: 2.0
    },
    visualModifiers: {
      color: '#fab387'
    }
  },
  
  // Review patterns
  {
    pattern: /(?:code )?review|inspect(?:ing)?/i,
    behaviorModifiers: {
      perceptionRadius: 400,
      alignmentWeight: 5.0,
      maxSpeed: 8.0,
      orbitRadius: 100,
      orbitSpeed: 0.5
    },
    visualModifiers: {
      trailLength: 50
    }
  }
]

// Parse AGENT_THREAD.json style messages
export interface AgentThreadMessage {
  from: string
  to: string | string[]
  turn?: number
  delegation?: {
    summary: string
    context: string
    breakdown: string[]
    success_criteria: string[]
    expected_outputs: string[]
  }
  k?: string[] // Compact format keys
  x?: string[] // Compact format expected outputs
}

export class NaturalLanguageBridge {
  private directiveHistory: Map<string, { pattern: DirectiveMapping, timestamp: number }> = new Map()
  // private activeModifiers: Map<string, any> = new Map()
  
  // Parse CLAUDE.md style directive
  parseDirective(text: string): {
    agents: string[]
    behaviors: Partial<z.infer<typeof BehaviorParametersSchema>>
    visuals: Partial<z.infer<typeof VisualPropertiesSchema>>
    duration?: number
  } | null {
    // Check all patterns
    for (const mapping of [...UNCAN_DIRECTIVE_PATTERNS, ...UNCAN_DIRECTIVE_PATTERNS]) {
      const match = text.match(mapping.pattern)
      if (match) {
        // Extract agent names
        const agents = this.extractAgentNames(text, match)
        
        return {
          agents,
          behaviors: mapping.behaviorModifiers,
          visuals: mapping.visualModifiers || {},
          duration: mapping.duration
        }
      }
    }
    
    return null
  }
  
  // Extract agent names from directive
  private extractAgentNames(text: string, _match: RegExpMatchArray): string[] {
    const agents: string[] = []
    
    // Look for specific agent mentions
    const agentPatterns = [
      /to (\w+[-\w]*) specialist/gi,
      /(\w+[-\w]*) agent/gi,
      /delegate to (\w+[-\w]*)/gi,
      /(\w+[-\w]*) working/gi
    ]
    
    agentPatterns.forEach(pattern => {
      const matches = text.matchAll(pattern)
      for (const m of matches) {
        if (m[1]) agents.push(m[1].toLowerCase())
      }
    })
    
    // If no specific agents, check for role keywords
    if (agents.length === 0) {
      const roleKeywords = {
        'terminal': 'terminal-core',
        'ui': 'ui-frontend',
        'frontend': 'ui-frontend',
        'agent': 'agent-system',
        'context': 'context-bridge',
        'integration': 'integration',
        'director': 'director'
      }
      
      Object.entries(roleKeywords).forEach(([keyword, role]) => {
        if (text.toLowerCase().includes(keyword)) {
          agents.push(role)
        }
      })
    }
    
    // Default to all agents if none specified
    return agents.length > 0 ? agents : ['all']
  }
  
  // Parse AGENT_THREAD.json message
  parseAgentThread(message: AgentThreadMessage): {
    communications: Array<{
      from: string
      to: string
      type: 'delegation' | 'response' | 'coordination'
      duration: number
    }>
    stateChanges: Array<{
      agent: string
      state: AgentState
    }>
    behaviorModifiers: Array<{
      agent: string
      modifiers: any
    }>
  } {
    const result = {
      communications: [] as any[],
      stateChanges: [] as any[],
      behaviorModifiers: [] as any[]
    }
    
    // Handle delegation
    if (message.delegation || message.k) {
      const targets = Array.isArray(message.to) ? message.to : [message.to]
      
      targets.forEach(target => {
        // Create communication event
        result.communications.push({
          from: message.from.toLowerCase(),
          to: target.toLowerCase(),
          type: 'delegation' as const,
          duration: 2000
        })
        
        // Update agent states
        result.stateChanges.push({
          agent: target.toLowerCase(),
          state: 'thinking' as AgentState
        })
        
        // Apply task-specific behaviors
        const taskKeywords = message.delegation?.breakdown || message.k || []
        const behaviors = this.analyzeTasks(taskKeywords)
        
        if (behaviors) {
          result.behaviorModifiers.push({
            agent: target.toLowerCase(),
            modifiers: behaviors
          })
        }
      })
      
      // Director state
      result.stateChanges.push({
        agent: message.from.toLowerCase(),
        state: 'working' as AgentState
      })
    }
    
    return result
  }
  
  // Analyze task keywords for behavior modifiers
  private analyzeTasks(tasks: string[]): any {
    const modifiers: any = {
      behaviorModifiers: {},
      visualModifiers: {}
    }
    
    const taskPatterns = [
      { keywords: ['parse', 'analyze', 'process'], mods: { orbitRadius: 150, orbitSpeed: 1.0 } },
      { keywords: ['build', 'implement', 'create'], mods: { wanderStrength: 0.2, maxSpeed: 12.0 } },
      { keywords: ['integrate', 'connect', 'merge'], mods: { cohesionWeight: 8.0 } },
      { keywords: ['test', 'validate', 'check'], mods: { perceptionRadius: 300, alignmentWeight: 4.0 } },
      { keywords: ['optimize', 'refactor', 'improve'], mods: { orbitSpeed: 2.0, separationWeight: 3.0 } }
    ]
    
    tasks.forEach(task => {
      const taskLower = task.toLowerCase()
      taskPatterns.forEach(({ keywords, mods }) => {
        if (keywords.some(k => taskLower.includes(k))) {
          Object.assign(modifiers.behaviorModifiers, mods)
        }
      })
    })
    
    return modifiers
  }
  
  // Convert turn number to temporal behavior
  turnToBehavior(turnNumber: number): any {
    const phase = turnNumber % 4
    
    switch (phase) {
      case 0: // Planning phase
        return {
          behaviorModifiers: {
            cohesionWeight: 0.5,
            separationWeight: 4.0,
            wanderStrength: 2.0
          },
          visualModifiers: {
            pulseRate: 0.5
          }
        }
      
      case 1: // Delegation phase
        return {
          behaviorModifiers: {
            maxSpeed: 20.0,
            alignmentWeight: 0.2,
            perceptionRadius: 500
          },
          visualModifiers: {
            trailLength: 30
          }
        }
      
      case 2: // Execution phase
        return {
          behaviorModifiers: {
            orbitRadius: 200,
            orbitSpeed: 1.5,
            separationWeight: 5.0
          },
          visualModifiers: {
            glowIntensity: 0.7
          }
        }
      
      case 3: // Integration phase
        return {
          behaviorModifiers: {
            cohesionWeight: 10.0,
            alignmentWeight: 6.0,
            maxSpeed: 15.0
          },
          visualModifiers: {
            color: '#a6e3a1',
            glowIntensity: 1.0
          }
        }
      
      default:
        return {}
    }
  }
  
  // Apply directive with timeout
  applyDirective(
    agentId: string, 
    directive: string,
    engine: any // SwarmBehaviorEngine
  ): void {
    const parsed = this.parseDirective(directive)
    if (!parsed) return
    
    const shouldApply = parsed.agents.includes('all') || 
                       parsed.agents.includes(agentId)
    
    if (shouldApply) {
      const agent = engine.getAgent(agentId)
      if (!agent) return
      
      // Store original parameters
      const original = {
        parameters: { ...agent.parameters },
        visualProperties: { ...agent.visualProperties }
      }
      
      // Apply modifiers
      Object.assign(agent.parameters, parsed.behaviors)
      Object.assign(agent.visualProperties, parsed.visuals)
      
      // Revert after duration
      if (parsed.duration) {
        setTimeout(() => {
          Object.assign(agent.parameters, original.parameters)
          Object.assign(agent.visualProperties, original.visualProperties)
        }, parsed.duration)
      }
      
      // Track history
      this.directiveHistory.set(`${agentId}-${Date.now()}`, {
        pattern: parsed as any,
        timestamp: Date.now()
      })
    }
  }
  
  // Get current phase from directives
  getCurrentPhase(recentDirectives: string[]): string {
    const phases = {
      planning: /break.*down|analyz|understand/i,
      delegating: /delegat|assign|TURN-START/i,
      executing: /work|build|implement|process/i,
      integrating: /integrat|merg|combin|collect/i,
      reviewing: /review|check|validat|test/i
    }
    
    for (const directive of recentDirectives) {
      for (const [phase, pattern] of Object.entries(phases)) {
        if (pattern.test(directive)) {
          return phase
        }
      }
    }
    
    return 'idle'
  }
}