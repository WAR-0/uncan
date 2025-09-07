# Uncan.AI V7 Architecture

## Core Philosophy

**ONE APPLICATION - EVERYTHING VISUAL - PHYSICS IS TRUTH**

Uncan.AI V7 is a single, self-contained application where AI agents navigate and modify code in a visual universe. There are no external development tools, no separate coordination platforms, and no hidden complexity.

## System Architecture

```
┌─────────────────────────────────────────┐
│          User Interface (React)          │
│    • RTS Controls                        │
│    • Visual Feedback                     │
│    • HUD & Metrics                       │
└────────────────┬────────────────────────┘
                 │
                 ↓
┌─────────────────────────────────────────┐
│         Physics Engine (Rapier2D)        │
│    • Single Source of Truth              │
│    • 60 FPS Update Loop                  │
│    • Collision Detection                 │
│    • Spatial Queries                     │
└────────────────┬────────────────────────┘
                 │
                 ↓
┌─────────────────────────────────────────┐
│         Renderer (PixiJS 8.5)           │
│    • WebGL Acceleration                  │
│    • Particle Systems                    │
│    • Visual Effects                      │
│    • Efficient Batching                  │
└─────────────────────────────────────────┘
```

## Data Flow

All changes flow through physics:

```
User Input → Physics Update → State Change → Visual Update → User Sees Result
```

Never:
```
User Input → Direct UI Change (❌ WRONG)
```

## Core Components

### 1. Physics Engine (Rapier2D)
The absolute truth of the system. All agent positions, movements, and collisions are handled by the physics engine.

```typescript
interface PhysicsEngine {
  world: World;
  update(deltaTime: number): void;
  addAgent(position: Vector2): RigidBody;
  removeAgent(body: RigidBody): void;
  queryArea(center: Vector2, radius: number): RigidBody[];
}
```

### 2. Universe Renderer (PixiJS)
Translates physics state into beautiful visuals.

```typescript
interface Renderer {
  app: PIXI.Application;
  stage: PIXI.Container;
  viewport: Viewport;
  renderFrame(physicsState: PhysicsState): void;
  addVisualEffect(effect: Effect): void;
}
```

### 3. Agent System
Autonomous entities that navigate the universe.

```typescript
interface Agent {
  id: string;
  body: RigidBody;        // Physics representation
  sprite: PIXI.Sprite;    // Visual representation
  brain: AIBrain;         // Decision making
  role: AgentRole;        // explorer|builder|reviewer|coordinator|guardian
  
  update(deltaTime: number): void;
  executeTask(task: Task): Promise<void>;
}
```

### 4. Territory System
Maps filesystem to spatial regions.

```typescript
interface Territory {
  path: string;           // File/directory path
  bounds: Rectangle;      // Space coordinates
  owner?: Agent;          // Current lease holder
  children: Territory[];  // Subdirectories/files
  
  visualize(): PIXI.Graphics;
  contains(point: Vector2): boolean;
}
```

### 5. Communication Layer
Inter-agent messaging within the universe.

```typescript
interface Communication {
  sendMessage(from: Agent, to: Agent, content: Message): void;
  broadcast(from: Agent, content: Message): void;
  negotiate(agents: Agent[], resource: Territory): Agreement;
  
  // Visual representation
  renderBeam(from: Vector2, to: Vector2): void;
}
```

## No External Systems

This architecture explicitly excludes:

- ❌ Separate development servers
- ❌ External coordination platforms  
- ❌ Multi-agent orchestration tools
- ❌ Build-time lease protocols
- ❌ Hidden background processes

Everything runs in one process, visible to the user.

## Performance Targets

```typescript
interface PerformanceMetrics {
  fps: 60;                    // Consistent 60 FPS
  agentCount: 10;             // Smooth with 10 agents
  stressTest: 500;            // Functional with 500
  renderTime: <16ms;          // Per frame budget
  physicsTime: <8ms;          // Physics update budget
  memoryUsage: <500MB;        // Chrome tab limit
}
```

## Technology Stack

```json
{
  "physics": "@dimforge/rapier2d-compat@0.12.0",
  "renderer": "pixi.js@8.5.0",
  "ui": "react@19.0.0",
  "framework": "@tauri-apps/api@2.0.0",
  "language": "typescript@5.5.0",
  "bundler": "vite@5.0.0",
  "ai": "@anthropic-ai/sdk@0.27.0"
}
```

## State Management

Single source of truth pattern:

```typescript
class UniverseState {
  private physics: PhysicsEngine;
  private agents: Map<string, Agent>;
  private territories: Map<string, Territory>;
  
  // All state changes go through physics
  update(deltaTime: number) {
    this.physics.update(deltaTime);
    this.syncAgentsWithPhysics();
    this.updateTerritories();
    this.processMessages();
  }
  
  // Never modify state directly
  getReadOnlyState(): ReadonlyState {
    return Object.freeze({...});
  }
}
```

## Visual-First Design

Every system action must be visible:

- **Agent Movement**: Smooth interpolation with trails
- **File Access**: Glowing territories
- **Communication**: Beam effects between agents
- **Conflicts**: Red pulsing boundaries
- **Success**: Green particle bursts
- **Processing**: Spinning indicators

## Scalability Approach

Start with PixiJS, optimize as needed:

1. **Turn 1-2**: PixiJS with physics, basic rendering
2. **Turn 3-4**: Territories and controls
3. **Turn 5-6**: Leases and communication
4. **Turn 7**: AI integration and optimization

## Security Model

Sandboxed execution:

```typescript
interface SecurityBoundary {
  // Agents cannot access system outside app
  filesystem: VirtualFilesystem;
  
  // No network requests except LLM
  network: RestrictedNetwork;
  
  // Resource limits
  limits: {
    memory: '500MB',
    cpu: '50%',
    disk: '100MB'
  };
}
```

## Extension Points

Design for future growth:

```typescript
interface ExtensionAPI {
  // Add custom agent types
  registerAgentType(type: AgentType): void;
  
  // Custom visualizations
  addVisualizationLayer(layer: Layer): void;
  
  // New command types
  registerCommand(command: Command): void;
  
  // But NO external platforms
  // Everything stays in-app
}
```

## Architecture Principles

1. **Physics First**: Every change flows through physics engine
2. **Visual Everything**: If you can't see it, it doesn't exist
3. **Single Process**: No distributed systems, everything local
4. **User Control**: RTS-style direct manipulation
5. **Performance**: 60 FPS is non-negotiable
6. **Simplicity**: Fewer moving parts = fewer bugs

## Common Anti-Patterns to Avoid

❌ **Direct State Modification**: Always go through physics
❌ **Hidden Complexity**: Everything must be visual
❌ **External Tools**: The app is self-contained
❌ **Synchronization Issues**: Physics is single source of truth
❌ **Over-Engineering**: Ship simple, optimize later

## Summary

Uncan.AI V7 is a monolithic, visual application where:
- Physics drives everything
- Users see everything
- Agents live in the app
- No external dependencies
- Performance is paramount

Think of it as EVE Online meets Visual Studio Code, except the code editor IS the game, and the game IS the editor. One unified experience.