# Agent Design Worktree

## Purpose
Explores and implements agent visual representations, movement patterns, and behavior systems for the Uncan.AI universe.

## Implementation Focus
This worktree specializes in:
- Organic movement patterns (paramecium-style, tentacle physics)
- Flocking algorithms and swarm behaviors
- Agent role differentiation and visual encoding
- Physics-based movement with Rapier2D
- Trail effects and visual feedback systems

## Quick Start
```bash
npm install
npm run dev
# Open http://localhost:5173
# Or open specific test HTML files directly
```

## Key Files

### Core Implementation
- `src/agents/`: Agent classes and behavior systems
- `src/physics/`: Rapier2D physics integration
- `src/renderer/`: Visual representation and effects
- `src/view/`: Camera and viewport management

### Test Harnesses
Test files for experimenting with specific behaviors:
- `organic-flocking-agent-test.html`: Swarm behavior testing
- `paramecium-agent-preview.html`: Organic movement patterns  
- `tentacle-physics-test.html`: Experimental tentacle physics
- `flocking-agents-test.html`: Classic boid algorithms
- `advanced-behavior-test.html`: Complex agent interactions
- `agent-showcase.html`: Visual demonstration of all agent types

## Agent Types

### Current Roles
1. **Explorer** (Blue): Scouts and discovers territories
2. **Builder** (Green): Modifies and creates code
3. **Analyzer** (Yellow): Inspects patterns and quality
4. **Guardian** (Red): Protects critical areas
5. **Coordinator** (Purple): Manages agent groups

### Movement Systems
- Velocity-based physics movement
- Force-based steering behaviors
- Flocking (alignment, cohesion, separation)
- Organic undulation patterns
- Attraction/repulsion fields

## Development Status

### Completed (Turn 1-5)
- ✅ Basic agent physics with Rapier2D
- ✅ Role-based visual differentiation
- ✅ Flocking behavior implementation
- ✅ Organic movement patterns
- ✅ Trail and particle effects

### In Progress (Turn 6)
- 🚧 AI-driven decision making
- 🚧 Agent communication protocols
- 🚧 Learning and adaptation systems

## Integration Points
- **Exports**: Agent class and behaviors to other worktrees
- **Physics**: Uses Rapier2D from layout-physics worktree
- **Rendering**: Integrates with topology-render pipeline
- **Control**: Responds to director worktree commands

## Testing Individual Behaviors

### Flocking Test
```bash
npm run dev
# Open http://localhost:5173/flocking-agents-test.html
```

### Organic Movement
```bash
npm run dev  
# Open http://localhost:5173/paramecium-agent-preview.html
```

## Configuration
Agent behaviors can be tuned in `src/agents/config.ts`:
```typescript
{
  flocking: {
    alignmentRadius: 100,
    cohesionRadius: 150,
    separationRadius: 50
  },
  physics: {
    maxSpeed: 200,
    maxForce: 10,
    mass: 1.0
  }
}
```

## Contributing
This worktree focuses on agent behavior and visualization. When adding new behaviors:
1. Create a test harness HTML file
2. Implement behavior in `src/agents/behaviors/`
3. Add visual feedback in `src/renderer/effects/`
4. Document parameters and tuning options