# Uncan.AI V7 - Visual Development Universe

## Current Status: Turn 5 Complete ✅

An EVE Online-inspired visual development environment where AI agents navigate and modify code in a physics-driven universe.

## Project Vision

A single application where AI agents exist as physical entities navigating through territories (filesystem visualizations), claiming resources (files), and collaborating through visual interactions - all rendered at 60fps with real physics simulation.

## What This Is

- **Physics-Driven Universe**: Rapier2D physics engine drives all agent movement and interactions
- **Visual Territory System**: Filesystem mapped as spatial territories with treemap layout
- **RTS Controls**: StarCraft-style unit selection and commanding
- **Lease System**: Visual ownership and conflict resolution for territories
- **Single Application**: Everything happens INSIDE the application

## What This Is NOT

- NOT a multi-agent orchestration platform
- NOT separate development tools  
- NOT external coordination systems
- NOT a traditional IDE

## Quick Start

```bash
npm install
npm run dev
# Open http://localhost:5173
```

## Controls

### Camera
- **Scroll**: Zoom in/out
- **Shift + Drag**: Pan camera
- **WASD**: Move camera

### RTS Controls
- **Left Click**: Select agent
- **Right Click**: Command move/claim territory
- **Drag**: Box select multiple agents
- **Ctrl + 1-9**: Create control groups
- **1-9**: Select control groups

### Lease System
- **Right Click File**: Command agents to claim territory
- **Ctrl + L**: Start competition scenario (testing)
- **Ctrl + P**: Start patrol scenario (testing)

## Current Implementation (Turns 1-5)

### ✅ Turn 1-2: Core Physics & Rendering
- Rapier2D physics engine at 60fps
- PixiJS visual rendering
- Agent entities with physics bodies
- Smooth camera controls with zoom/pan

### ✅ Turn 3: Territory Mapping
- Filesystem visualized as spatial territories
- Treemap layout algorithm
- Color-coded by file type
- Interactive territory highlighting

### ✅ Turn 4: RTS Controls
- Box selection
- Multi-unit commanding
- Control groups (1-9)
- Command indicators
- Selection visualization

### ✅ Turn 5: Visual Lease System
- Territory ownership visualization
- Animated lease boundaries
- Conflict detection and indicators
- Priority-based negotiation
- Automatic lease expiration
- Real-time statistics display

## Architecture

```
Physics Engine (Rapier2D) - Source of Truth
    ↓
Agent States & Positions
    ↓
Territory Interactions & Leases
    ↓
Visual Renderer (PixiJS) - 60fps Display
    ↓
RTS Controller - User Input
```

### Key Components

- **`src/physics/engine.ts`**: Core physics simulation with Rapier2D
- **`src/renderer/universe.ts`**: PixiJS visual rendering
- **`src/territories/mapper.ts`**: Filesystem to spatial mapping
- **`src/territories/lease-manager.ts`**: Territory ownership system
- **`src/controls/rts-controller.ts`**: RTS-style controls
- **`src/agents/agent.ts`**: Agent behaviors and states
- **`src/camera/controller.ts`**: Camera movement and zoom
- **`src/main.ts`**: Application orchestration

## Agent System

### Agent Roles
- **Explorer** (Cyan): Scouts and discovers territories
- **Builder** (Green): Creates and modifies code
- **Reviewer** (Yellow): Analyzes and validates changes
- **Coordinator** (Magenta): Orchestrates team activities
- **Guardian** (Red): Protects and monitors resources

### Agent States
- `idle`: Waiting for commands
- `moving`: Navigating to target
- `working`: Processing territory
- `claiming`: Acquiring territory lease
- `negotiating`: Resolving conflicts
- `communicating`: Inter-agent coordination

## Lease System Features

### Visual Indicators
- **Dashed Borders**: Active leases with agent colors
- **Pulse Animation**: Contested territories
- **Warning Triangles**: Active conflicts
- **Fade Effect**: Expiring leases
- **Corner Markers**: Ownership indicators

### Conflict Resolution
- Priority-based negotiation
- Visual conflict indicators
- Automatic expiration (5 seconds)
- Queue system for pending claims

## Next Steps (Turn 6+)

### Planned Features
- [ ] Enhanced physics interactions (collision responses)
- [ ] Agent communication visualizations
- [ ] Code modification through territory interaction
- [ ] Swarm intelligence behaviors
- [ ] Performance optimizations for 100+ agents
- [ ] LLM integration for agent intelligence
- [ ] Persistent state management

### Documentation Updates Needed
- [ ] Physics engine migration guide
- [ ] Implementation guide updates
- [ ] API documentation
- [ ] Performance benchmarks
- [ ] Testing strategies

## Development

### Project Structure
```
/src
  /agents         - Agent logic and behaviors
  /camera         - Camera controls
  /controls       - RTS input handling
  /physics        - Rapier2D physics engine
  /renderer       - PixiJS visualization
  /territories    - Filesystem mapping and leases
  main.ts         - Application entry point

/sandbox         - Safe testing environment
/worktrees       - Git worktree experiments
/.uncan          - Configuration
/docs           - Documentation (needs update)
```

### Configuration
- `.uncan/config.yaml`: Runtime configuration
- `.env`: API keys for future LLM integration

### Testing
The `/sandbox` directory provides a safe environment for agent testing without affecting the main codebase.

## Performance Metrics

- **Target FPS**: 60
- **Current Agents**: 10
- **Physics Step**: ~2ms
- **Render Time**: ~3ms
- **Territory Count**: Dynamic based on filesystem

## Contributing

This is an experimental project exploring visual programming paradigms. The focus is on creating a living, breathing representation of code as a navigable universe.

## License

[Project License Information]

---

**Note**: Documentation in `/docs` is being updated to reflect the new physics engine and implementation changes. The next development phase will focus on aligning documentation with the current implementation.