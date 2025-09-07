# Uncan.AI V8 Agent API Reference

## Overview

The V8 Agent API maintains full backward compatibility with V7 while introducing physics-governed behavior through the Intention system. Direct commands are automatically translated to high-priority intentions, allowing both RTS-style control and emergent physics-based governance.

## Core Agent Class

```typescript
class Agent {
  // Identification (V7 Compatible)
  readonly id: string;
  readonly name: string;
  readonly role: AgentRole;
  readonly color: number;
  
  // Physical Properties (Rapier2D)
  readonly body: RigidBody;
  position: Vector2;
  velocity: Vector2;
  
  // V8 Physics Properties
  mass: number;                    // Task importance/size
  mass_base: number;               // Rest mass
  screening_kappa: number;         // Field shielding factor
  intention: AgentIntention;       // Persistent behavior (NEW)
  
  // Visual Properties (PixiJS)
  readonly sprite: PIXI.Container;
  readonly effects: ParticleSystem;
  
  // AI Brain
  brain?: AIBrain;
  
  // State
  status: AgentStatus;
  health: number;
  energy: number;
  
  // Methods
  constructor(config: AgentConfig);
  update(deltaTime: number): void;
  destroy(): void;
  
  // V8 Physics Methods (NEW)
  setIntention(intention: AgentIntention): void;
  getFieldForce(): Vector2;
  updateMass(delta: number): void;
}
```

## AgentIntention API (NEW)

### Intention Class

```typescript
class AgentIntention {
  // Movement Preferences
  goal_vector: Vector2 | null = null;
  velocity_preference: number = 0.5;      // 0.0 to 1.0
  orbital_preference: 'binary' | 'solo' | 'swarm' = 'solo';
  
  // Mass Dynamics
  mass_strategy: 'accumulate' | 'stable' | 'dissipate' = 'stable';
  decay_tau: number = 50;                 // Physics steps
  
  // Field Interaction
  gradient_following: number = 0.5;       // 0.0 (ignore) to 1.0 (strict)
  screening_adaptive: boolean = false;    // Adjust kappa based on density
  
  // Interrupt Conditions
  interrupt_timer: number = 30.0;         // Seconds
  interrupt_on_collision: boolean = true;
  interrupt_on_priority: boolean = true;
  
  // Methods
  shouldInterrupt(dt: number, context: AgentContext): boolean;
  merge(other: AgentIntention): AgentIntention;
  clone(): AgentIntention;
}
```

### Setting Intentions

```typescript
// Direct intention setting (V8 style)
agent.setIntention({
  goal_vector: { x: 500, y: 300 },
  velocity_preference: 0.8,
  gradient_following: 0.3,
  mass_strategy: 'accumulate'
});

// Temporary high-priority intention
agent.setIntention({
  goal_vector: target,
  velocity_preference: 1.0,
  interrupt_timer: 5.0  // Short duration
});
```

## Movement API (V7 Compatible + V8 Enhanced)

### Legacy Movement (Translated to Intentions)

```typescript
// V7 API - Still works, creates high-priority intention internally
await agent.moveTo({ x: 500, y: 300 });

// Internally becomes:
// The Promise resolves when the agent ARRIVES, not after a timer
agent._movePromise = new Promise((resolve) => {
  agent.setIntention({
    goal_vector: { x: 500, y: 300 },
    velocity_preference: 1.0,
    gradient_following: 0.0,  // Ignore field for direct commands
    interrupt_on_arrival: true // Triggers 'arrive' event
  });
  agent.once('arrive', resolve);
});
return agent._movePromise;

// Stop command halts all movement immediately
agent.stop();  // Sets goal_vector to null, velocity to zero, and temporarily disables field following

// Internally:
agent.body.setLinvel({ x: 0, y: 0 }, true);
agent.setIntention({
  goal_vector: null,
  velocity_preference: 0.0,
  gradient_following: 0.0,  // Disable field drift
  interrupt_timer: 0.1      // Reset quickly
});
```

### Physics-Governed Movement (V8)

```typescript
// Let agent follow field gradients
agent.setIntention({
  goal_vector: null,               // No specific target
  gradient_following: 0.9,         // Strong field following
  orbital_preference: 'binary'     // Orbit massive objects
});

// Blend direct control with field influence
agent.setIntention({
  goal_vector: target,
  velocity_preference: 0.6,        // 60% toward goal
  gradient_following: 0.4          // 40% field influence
});
```

## Field Interaction API (NEW)

### Reading Field Values

```typescript
// Get field potential at agent position
const potential = agent.getFieldPotential();

// Get field gradient (force direction)
const gradient = agent.getFieldGradient();

// Query field in area
const fieldMap = universe.sampleField(
  agent.position,
  radius: 100,
  resolution: 16
);
```

### Mass Manipulation

```typescript
// Temporarily increase mass for important task
agent.beginTask({
  importance: 'critical',
  duration: 60
});
// Sets mass_strategy to 'accumulate'

// Mass decay back to baseline
agent.completeTask();
// Mass returns to mass_base over decay_tau
```

### Screening Control

```typescript
// Increase screening to ignore field
agent.screening_kappa = 5.0;  // High isolation

// Adaptive screening based on density
agent.intention.screening_adaptive = true;
// Automatically adjusts based on local crowding
```

## Path Navigation (V7 Compatible)

### Pathfinding Support

```typescript
// V7 pathfinding API preserved with physics adaptation
const path = await agent.findPath(targetPosition);
await agent.followPath(path);

// Implementation uses waypoint intentions
class Agent {
  async findPath(target: Vector2): Promise<Vector2[]> {
    // Simple waypoint generation avoiding obstacles
    // For complex paths, generates intermediate points
    return this.generateWaypoints(this.position, target);
  }
  
  async followPath(path: Vector2[]) {
    for (const waypoint of path) {
      await this.moveTo(waypoint);
    }
  }
}
```

## File Operations (V7 Compatible)

File operations remain unchanged from V7. The physics layer affects navigation to files but not the operations themselves.

```typescript
// Read file content (V7 compatible)
const content = await agent.readFile('/src/main.ts');

// Write to file (V7 compatible)
await agent.writeFile('/src/config.json', JSON.stringify(config));

// File navigation now influenced by field
agent.setIntention({
  goal_vector: fileTerritory.center,
  gradient_following: 0.5  // Let physics help navigation
});
```

## Negotiation Protocol (V7 Compatible)

### Resource Negotiation

```typescript
// V7 negotiation protocol fully preserved
const agreement = await agent.negotiate({
  resource: '/src/critical.ts',
  proposal: 'Need 5 minutes to refactor',
  priority: 'high'
});

// Event handling remains unchanged
agent.on('negotiation', async (request) => {
  if (request.priority === 'high') {
    return { accept: true, conditions: 'Be quick' };
  }
  return { accept: false, reason: 'Currently using' };
});
```

## Communication API (V7 Compatible)

Communication systems remain visually identical but can now be influenced by field dynamics.

```typescript
// Direct message (V7 compatible)
agent.sendMessage(targetAgent, {
  type: 'request',
  content: 'Need help with task',
  data: { taskId: '123' }
});

// V8: Messages follow field lines
// Beam effects curve along potential gradients
```

## Physics Properties API (NEW)

### Agent Physics Configuration

```typescript
interface AgentPhysicsConfig {
  // Mass properties
  mass_base: number;              // Default: 5.0
  mass_initial?: number;          // Starting mass
  mass_max?: number;              // Upper limit (default: 50.0)
  
  // Field interaction
  screening_kappa: number;        // Default: 2.0
  field_coupling: number;         // Strength multiplier (default: 1.0)
  
  // Dynamics
  drag_coefficient?: number;      // Base drag (default: 0.1)
  density_drag_factor?: number;   // Crowding penalty (default: 2.0)
}

// Create physics-aware agent
const agent = new Agent({
  name: 'FieldRunner-1',
  role: 'explorer',
  position: { x: 100, y: 100 },
  physics: {
    mass_base: 10,
    screening_kappa: 1.0,      // Strong field coupling
    field_coupling: 1.5
  }
});
```

### Runtime Physics Queries

```typescript
// Get current physics state
const state = agent.getPhysicsState();
/*
{
  mass: 12.5,
  screening: 1.0,
  fieldForce: { x: 10, y: -5 },
  localDensity: 3.2,
  potential: -15.3
}
*/

// Monitor field influence
agent.on('fieldPull', (force) => {
  console.log(`Being pulled by field: ${force.magnitude}`);
});
```

## Control Mode API (NEW)

### Switching Control Paradigms

```typescript
// Direct RTS mode (V7 style)
universe.setControlMode('direct');
// User commands create high-priority intentions

// Gardener mode (pure physics)
universe.setControlMode('gardener');
// User can only observe, agents follow field

// Hybrid mode (default)
universe.setControlMode('hybrid');
// Mix of direct control and field influence

// Query current mode
const mode = universe.getControlMode();
```

## Event System (V7 + V8 Extensions)

### V7 Events (All Maintained)

```typescript
// All V7 events still work
agent.on('spawn', () => {});
agent.on('move', (pos) => {});
agent.on('collision', (other) => {});
agent.on('arrive', () => {});  // Restored from V7
agent.on('negotiation', (req) => {});  // Preserved from V7
```

### V8 Physics Events (NEW)

```typescript
// Field events
agent.on('fieldChange', (potential) => {
  console.log(`Field potential: ${potential}`);
});

agent.on('massChange', (mass) => {
  console.log(`Mass updated: ${mass}`);
});

// Intention events
agent.on('intentionSet', (intention) => {
  console.log('New intention:', intention);
});

agent.on('intentionInterrupt', (reason) => {
  console.log(`Interrupted: ${reason}`);
});

// Orbital events
agent.on('orbitStart', (center) => {
  console.log(`Entering orbit around ${center}`);
});

agent.on('orbitBreak', () => {
  console.log('Breaking orbit');
});
```

## Backward Compatibility Matrix

| V7 Method | V8 Behavior | Breaking Change |
|-----------|------------|-----------------|
| `moveTo()` | Creates intention, Promise resolves on arrival | No |
| `stop()` | Halts movement, zeros velocity, disables field | No |
| `applyImpulse()` | Direct force (bypasses field) | No |
| `patrol()` | Sequential waypoint intentions | No |
| `findPath()` | Returns waypoints avoiding obstacles | No |
| `followPath()` | Executes waypoint sequence | No |
| `negotiate()` | Resource negotiation protocol | No |
| `readFile()` | Unchanged | No |
| `writeFile()` | Unchanged | No |
| `sendMessage()` | Beams follow field lines | No (visual only) |
| `acquireLease()` | Unchanged | No |

## Migration Guide

### Upgrading V7 Agents to V8

```typescript
// V7 Agent (still works)
const oldAgent = new Agent({
  name: 'Legacy-1',
  role: 'builder',
  position: { x: 100, y: 100 }
});

// V8 Agent (physics-aware)
const newAgent = new Agent({
  name: 'Modern-1',
  role: 'builder',
  position: { x: 100, y: 100 },
  physics: {
    mass_base: 8,
    screening_kappa: 1.5
  }
});

// Set initial intention
newAgent.setIntention({
  gradient_following: 0.7,
  orbital_preference: 'swarm'
});
```

### Combining V7 Commands with V8 Physics

```typescript
// Issue direct command (V7 style)
agent.moveTo(target);

// Then switch to field following
setTimeout(() => {
  agent.setIntention({
    goal_vector: null,
    gradient_following: 0.9
  });
}, 5000);
```

## Performance Considerations

```typescript
// V8 adds physics overhead
interface PerformanceProfile {
  visualization: 60,    // FPS (unchanged)
  physics: 10,         // Hz (GPU field solver)
  ai_thinking: 0.05,   // Hz (LLM calls)
  
  // Resource usage
  gpu_compute: '30%',  // Field calculations
  gpu_render: '40%',   // Visualization
  cpu: '20%',         // Rapier2D + logic
}
```

## Best Practices

1. **Use intentions for long-term behavior** rather than queuing commands
2. **Let physics assist navigation** by setting gradient_following > 0
3. **Adjust mass for task importance** to naturally attract helpers
4. **Monitor field strength** before placing agents
5. **Use screening for isolated work** when field interference unwanted
6. **Batch intention changes** to avoid oscillation
7. **Trust emergent behavior** in gardener mode

## API Versioning

Current version: **2.0.0**

Changes from V7 (1.0.0):
- Added: `AgentIntention` system
- Added: Physics properties and field API
- Added: Control mode switching
- Enhanced: Movement system (backward compatible)
- Maintained: All V7 methods still functional

---

**Remember**: V8 maintains everything visual from V7 while adding a physics governance layer. Direct commands still work but are now part of a richer, more emergent system where agents can think and act based on field dynamics.
