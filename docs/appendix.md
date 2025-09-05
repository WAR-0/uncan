## Appendix V: Integrating the Liminal Space (V5 Physics & Visualization)

### 1.0 Introduction & Rationale

This appendix outlines the architectural evolution of the Uncan.AI V7 project, integrating the core philosophical and technical concepts from the Uncan.AI V5 Whitepaper. The goal is to transition from a direct, command-based RTS model to a more sophisticated, physics-driven governance layer.

This upgrade replaces the simple V7 model of direct agent control with the V5 concepts of the **Liminal Space** and **Intention Persistence**. The physics engine will no longer be a simple tool for movement and collision but will become the **primary governor of all agent behavior**, creating a richer, more emergent, and economically viable system for coordinating AI agent swarms.

This guide is intended for a senior developer or an advanced coding assistant to refactor the existing V7 codebase.

### 2.0 Core Architectural Shift: From RTS to Physics Governance

The fundamental data flow of the application will change.

**V7 (Current) Architecture:**
`User Input (Right Click) → Create Command Object → Agent receives Command → Agent executes pathfinding → Agent moves.`

**V5 (New) Architecture:**
`User/AI Input → Set/Modify AgentIntention Object → Physics Engine continuously executes Intention via forces → Emergent agent behavior → Interrupt condition met → Agent "thinks" (LLM call) → New Intention set.`

This **Temporal Decoupling** is the key. The visualization runs at 60Hz, the physics simulation at 10Hz, and the expensive AI "thinking" at ~0.05Hz.

### 3.0 Physics Engine Upgrade: Simulating V5 Dynamics in Rapier2D

We will retain `Rapier2D` for its efficient collision detection and rigid body solver but will implement the V5 field dynamics as a layer of custom forces and behaviors applied to agents each physics step.

#### 3.1 Agent Physics Properties

Update the `Agent` class to include new physics properties based on V5.

```typescript
// src/agents/agent.ts (or similar)

import RAPIER from '@dimforge/rapier2d-compat';

export class Agent {
  // ... existing properties like id, body, sprite
  
  // V5 Physics Properties
  public mass: number;          // Represents task size/importance
  public mass_base: number;       // The "rest" mass of the agent
  public screening_kappa: number; // How much this agent ignores/shields from the field
  public intention: AgentIntention; // The persistent behavioral parameters

  constructor(config: AgentConfig) {
    // ...
    this.mass_base = config.mass_base || 5.0;
    this.mass = this.mass_base;
    this.screening_kappa = config.screening_kappa || 2.0;
    this.intention = new AgentIntention(); // Default intention
  }
}
```

#### 3.2 Implementing Field Dynamics (The "Gravity" Well)

The Screened Poisson Equation (`∇²φ - κ²φ = αρ`) describes a gravitational-like potential with a falloff distance. A full FFT solver is too complex for this phase. We will approximate it with a particle-to-particle force calculation that is computationally cheaper.

**Implementation Strategy:**
In the main physics loop, for each pair of agents, calculate a force based on their masses and distance, modulated by the screening parameter.

```typescript
// src/physics/engine.ts

// Inside the main physics update() loop
const agents = Array.from(this.agents.values());

for (let i = 0; i < agents.length; i++) {
  const agentA = agents[i];
  const forceOnA = { x: 0, y: 0 };

  for (let j = 0; j < agents.length; j++) {
    if (i === j) continue;
    const agentB = agents[j];

    const vec = { 
      x: agentB.body.translation().x - agentA.body.translation().x,
      y: agentB.body.translation().y - agentA.body.translation().y
    };
    const distSq = vec.x * vec.x + vec.y * vec.y;
    if (distSq === 0) continue;
    
    const dist = Math.sqrt(distSq);

    // V5 Physics Approximation
    // 1. Gravitational Force (softened to prevent singularities)
    const COUPLING_ALPHA = 1.0;
    const SOFTENING_EPSILON = 0.008; // V5: 2 * grid_spacing
    const forceMag = COUPLING_ALPHA * (agentA.mass * agentB.mass) / (distSq + SOFTENING_EPSILON);
    
    // 2. Screening (Exponential Decay)
    // The force is screened by the *target's* kappa
    const screeningFactor = Math.exp(-agentB.screening_kappa * dist);

    forceOnA.x += forceMag * (vec.x / dist) * screeningFactor;
    forceOnA.y += forceMag * (vec.y / dist) * screeningFactor;
  }
  
  // Apply the total calculated force to the agent's rigid body
  agentA.body.resetForces(true);
  agentA.body.addForce(forceOnA, true);
}
```

#### 3.3 Implementing Other V5 Dynamics

Add these as forces or direct property manipulations in the physics loop.

*   **Density-Dependent Drag:**
    1.  For each agent, calculate the local density `ρ` by counting nearby agents within a radius.
    2.  Calculate the drag `γ(ρ) = γ₀(1 + ηρ̂)`.
    3.  Apply a force opposite to the agent's velocity: `F_drag = -γ * v`. Rapier2D's `body.setLinvelDamping(γ)` is perfect for this.

*   **Mass Decay Dynamics:**
    1.  `dm/dt = -(m - m_base)/τ` translates to a simple per-step update.
    2.  `agent.mass -= (agent.mass - agent.mass_base) / agent.intention.decay_tau;`
    3.  This will cause agents to naturally return to a "rest" state after completing a high-mass task.

### 4.0 The Liminal Visualization: A Multi-Layer PixiJS Renderer

Refactor `UniverseRenderer` to support a layered rendering approach. The final image will be a composite of these layers, which can be faded in and out based on the zoom level.

```typescript
// src/renderer/universe.ts

export class UniverseRenderer {
  // ... PIXI.Application, stage, etc.
  
  private layers: {
    topology: PIXI.Container,
    heatmap: PIXI.Container,
    vectors: PIXI.Container,
    overlays: PIXI.Container,
    agents: PIXI.Container
  };

  constructor() {
    // ... setup
    this.layers = {
      topology: new PIXI.Container(),
      heatmap: new PIXI.Container(),
      vectors: new PIXI.Container(),
      overlays: new PIXI.Container(),
      agents: new PIXI.Container() // Agents render on top
    };
    this.app.stage.addChild(...Object.values(this.layers));
  }

  public renderFrame(universeState: UniverseState) {
    // Update each layer based on the current state and zoom level
    this.updateTopologyLayer(universeState);
    this.updateHeatmapLayer(universeState);
    this.updateVectorLayer(universeState);
    this.updateAgentSprites(universeState);
    this.handleZoomLOD();
  }

  private handleZoomLOD() {
    const zoom = this.viewport.scale.x;
    // Example: Fade in vector fields only when zoomed in
    this.layers.vectors.alpha = Math.max(0, (zoom - 2.0) / 3.0);
    // Heatmap is more visible when zoomed out
    this.layers.heatmap.alpha = Math.min(1.0, 1.5 - zoom / 4.0);
  }
}
```

#### 4.1 Layer 1: Topological Foundation

*   **Purpose:** Show the "gravity" of the filesystem structure.
*   **Data Source:** The `mass` of files/directories.
*   **PixiJS Implementation:**
    1.  Create a texture for a soft, glowing circle.
    2.  For each directory/file, create a `PIXI.Sprite` with this texture.
    3.  Set the `sprite.scale` and `sprite.alpha` proportional to the object's `mass`.
    4.  To create the contour-like effect, use a `BlurFilter` (`@pixi/filter-blur`) on the entire `topology` container. This will cause the glows from massive objects to blend together, creating a visual potential field.

#### 4.2 Layer 2: Energy Heatmap

*   **Purpose:** Show real-time activity (commits, file saves).
*   **Data Source:** A filesystem watcher (like `chokidar`) and git log monitoring.
*   **PixiJS Implementation:**
    1.  This is best done with a custom shader using `PIXI.Filter`.
    2.  Create a separate data texture (`PIXI.Texture`) the size of the screen.
    3.  When a file event occurs, "splat" a point of color onto this data texture at the file's location. The color's intensity should decay over time.
    4.  The custom fragment shader reads from this data texture and applies a colormap (e.g., black -> red -> yellow -> white) to render the final heatmap.

#### 4.3 Layer 3: Vector Fields

*   **Purpose:** Show dependencies and agent intentions.
*   **Data Source:** Agent `intention.goal_vector`, dependency graph.
*   **PixiJS Implementation:**
    1.  Use `PIXI.Graphics` to draw lines or arrows for each vector.
    2.  For agent velocity/intention, draw a short line or a "comet trail" originating from the agent sprite. `PIXI.SimpleRope` with a gradient texture is excellent for trails.
    3.  For dependencies, draw static, fainter lines between file territories.

### 5.0 Intention Persistence: The New Control System

This is the core of the V5 architecture. Direct commands are replaced by setting an `Intention`.

#### 5.1 The `AgentIntention` Class

Create a new file defining the intention data structure.

```typescript
// src/agents/intention.ts
import { Vec2 } from 'some-vector-library';

// Translated from V5 Python spec
export class AgentIntention {
  // Movement
  goal_vector: Vec2 | null = null;
  velocity_preference: number = 0.5; // 0.0 to 1.0
  orbital_preference: 'binary' | 'solo' | 'swarm' = 'solo';

  // Mass Dynamics
  mass_strategy: 'accumulate' | 'stable' | 'dissipate' = 'stable';
  decay_tau: number = 50; // In physics steps

  // Field Interaction
  gradient_following: number = 0.5; // 0.0 (ignore) to 1.0 (strict)

  // Interrupt Conditions (in seconds)
  interrupt_timer: number = 30.0;
  
  // Internal state for timer
  private _timeSinceLastThink: number = 0;
  
  public shouldInterrupt(dt: number): boolean {
    this._timeSinceLastThink += dt;
    if (this._timeSinceLastThink >= this.interrupt_timer) {
        this._timeSinceLastThink = 0;
        return true;
    }
    // TODO: Add other conditions (priority_spike, collision_imminent)
    return false;
  }
}
```

#### 5.2 Modifying Agent Behavior

The agent's update loop is now governed by its `intention`.

```typescript
// In the physics update loop, after calculating the base gravity force

const intention = agent.intention;
let intentionalForce = { x: 0, y: 0 };

// 1. Follow Goal Vector
if (intention.goal_vector) {
  const dir = normalize(intention.goal_vector);
  intentionalForce.x += dir.x * intention.velocity_preference * 10.0; // Scale factor
  intentionalForce.y += dir.y * intention.velocity_preference * 10.0;
}

// 2. Follow Field Gradient
if (intention.gradient_following > 0) {
  // The 'forceOnA' is our field gradient
  const grad = normalize(forceOnA); 
  intentionalForce.x += grad.x * intention.gradient_following * 5.0; // Scale factor
  intentionalForce.y += grad.y * intention.gradient_following * 5.0;
}

// Add this intentional force to the base physics force
agent.body.addForce({x: forceOnA.x + intentionalForce.x, y: forceOnA.y + intentionalForce.y}, true);

// Check for interrupts
if (intention.shouldInterrupt(deltaTime)) {
    agent.think(); // Trigger the async LLM call
}```

### 6.0 Phased Implementation Plan

Do not attempt to implement all of this at once. Follow this phased approach.

1.  **Phase 1: Static Physics:**
    *   Add `mass` properties to files/directories based on size.
    *   Implement the Layer 1 `Topology` renderer.
    *   Result: A static but beautiful "galaxy" view of the filesystem.

2.  **Phase 2: Agent Gravity:**
    *   Add `mass` to agents.
    *   Implement the V5 gravity force approximation.
    *   Result: Agents will now naturally orbit and cluster around massive directories and each other.

3.  **Phase 3: Intentions & Basic Control:**
    *   Implement the `AgentIntention` class.
    *   Modify the user's right-click command to set `intention.goal_vector` instead of directly moving the agent.
    *   Implement the goal-following force.
    *   Result: Agents move towards goals via physics, not pathfinding. They will be affected by gravity on their way.

4.  **Phase 4: Dynamic Layers:**
    *   Implement the Layer 2 `Heatmap` using a file watcher.
    *   Implement the Layer 3 `Vector Fields` for agent intentions.
    *   Result: The workspace becomes a living visualization that reflects real-time work.

5.  **Phase 5: Full Emergence:**
    *   Implement Density Drag and Mass Decay.
    *   Implement the interrupt system and connect it to a real LLM call to get new intentions.
    *   Result: A fully realized V5 system with emergent behavior and autonomous agents.
```