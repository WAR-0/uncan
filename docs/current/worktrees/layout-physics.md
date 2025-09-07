# Layout Physics Worktree

## Purpose
Manages the physics engine and spatial layout algorithms that map code territories to physical space.

## Key Components

### Source Structure
- `src/physics/`: Rapier2D engine
  - World initialization with gravity settings
  - Rigid body creation and management
  - Collision detection systems
  - Force and impulse application

- `src/layout/`: Spatial algorithms
  - Treemap layout for territories
  - Force-directed graph layouts
  - Spatial partitioning
  - Boundary calculations

## Current Implementation

### Physics Configuration
- **Engine**: Rapier2D (CPU-based)
- **Gravity**: Configurable (default: minimal)
- **Time step**: Fixed 60Hz
- **Collision groups**: Agents, boundaries, territories

### Layout Algorithms
1. **Treemap Layout**: Maps filesystem hierarchy to 2D space
   - Recursive subdivision
   - Size based on file count/LOC
   - Maintains aspect ratios

2. **Force-Directed**: For relationship visualization
   - Spring forces between connected nodes
   - Repulsion between all nodes
   - Damping for stability

3. **Grid Layout**: For uniform distributions
   - Fixed cell sizes
   - Snap-to-grid positioning

### Physics Bodies
- **Agents**: Dynamic rigid bodies with circle colliders
- **Boundaries**: Static bodies with box colliders
- **Territories**: Sensor bodies for overlap detection

## Running Layout Physics
```bash
cd worktrees/layout-physics
npm install
npm run dev
```

## Performance Metrics
- Physics step: ~2-3ms for 50 agents
- Layout calculation: ~10ms for 100 territories
- Collision detection: O(n log n) with spatial partitioning

## Integration Points
- **Provides**: Physics engine to all worktrees
- **Calculates**: Territory boundaries for territories worktree
- **Updates**: Agent positions for agent-design
- **Reports to**: director for performance metrics

## Configuration Options
```typescript
{
  gravity: { x: 0, y: 0.1 },
  timeStep: 1/60,
  maxVelocity: 500,
  damping: 0.1,
  restitution: 0.8
}
```

## Development Status
- ✅ Rapier2D integration
- ✅ Treemap layout algorithm
- ✅ Basic collision detection
- ✅ Force application system
- 🚧 Spatial indexing optimization
- 🚧 GPU physics research (future)
- 🚧 Advanced constraints