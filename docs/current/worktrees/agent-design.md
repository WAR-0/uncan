# Agent Design Worktree

## Purpose
Implements agent behaviors, movement patterns, and visual representations within the Uncan.AI physics universe.

## Key Components

### Source Structure
- `src/agents/`: Core agent implementations
  - Base agent class with Rapier2D rigid body
  - Agent role definitions (Explorer, Builder, Analyzer, Guardian, Coordinator)
  - Movement and behavior patterns
  
- `src/physics/`: Physics engine integration
  - Rapier2D world initialization
  - Force application and movement physics
  - Collision detection and response

- `src/renderer/`: Visual representation
  - Agent sprites and animations
  - Trail effects and visual feedback
  - Layer management

## Test Harnesses
The worktree includes numerous HTML test files for experimenting with agent behaviors:

- `advanced-behavior-test.html`: Complex agent interactions
- `organic-flocking-agent-test.html`: Swarm behavior testing
- `tentacle-physics-test.html`: Experimental physics simulations
- `paramecium-agent-preview.html`: Organic movement patterns
- `agent-showcase.html`: Visual demonstration of agent types
- `flocking-agents-test.html`: Boid-like flocking algorithms
- `organic-agents-test.html`: Natural movement patterns

## Current Implementation

### Agent Types
1. **Explorer**: Scouts territories, discovers new areas
2. **Builder**: Modifies code territories
3. **Analyzer**: Inspects code patterns
4. **Guardian**: Protects critical areas
5. **Coordinator**: Manages agent groups

### Movement Systems
- Basic velocity-based movement
- Flocking/swarm behaviors (alignment, cohesion, separation)
- Organic movement patterns (paramecium-style)
- Force-based steering behaviors

### Visual Styles
- Geometric forms for technical agents
- Organic shapes for exploration agents
- Color coding by role and state
- Trail effects for movement visualization

## Running Tests
```bash
cd worktrees/agent-design
npm install
npm run dev
# Open specific test HTML files in browser
```

## Integration Points
- **Exports**: Agent class and behavior systems to other worktrees
- **Consumes**: Physics engine configuration from layout-physics
- **Renders through**: topology-render pipeline
- **Controlled by**: director worktree's RTS system

## Development Status
- ✅ Basic agent movement
- ✅ Role-based behaviors
- ✅ Flocking algorithms
- ✅ Visual differentiation
- 🚧 AI-driven decision making (Turn 6)
- 🚧 Agent communication protocols
- 🚧 Learning and adaptation