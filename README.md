# Director Worktree

## Purpose
Orchestrates RTS-style controls, agent management, and system coordination for the Uncan.AI visual development environment.

## Implementation Focus
This worktree serves as the main control center:
- RTS-style selection and command system
- Multi-agent group management
- System-wide state coordination
- UI framework and controls
- Integration hub for all worktrees

## Quick Start
```bash
npm install
npm run dev
# Opens at http://localhost:5173
```

## RTS Control System

### Camera
- **Scroll**: Zoom in/out
- **Shift + Drag**: Pan camera
- **WASD**: Move camera

### Selection
- **Left Click**: Select single agent
- **Drag**: Box select multiple agents
- **Ctrl+Click**: Add to selection
- **Shift+Click**: Remove from selection
- **Double-click**: Select all of type

### Control Groups
- **Ctrl + 1-9**: Create control groups
- **1-9**: Select control groups
- **Shift + 1-9**: Add to control group

### Commands
- **Right Click**: Move to location or claim territory
- **Delete**: Remove selected agents
- **Space**: Pause/resume simulation
- **Tab**: Toggle UI panels
- **Ctrl+A**: Select all agents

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

## Integration Architecture

The Director worktree acts as the central hub:

```
Director (Orchestrator)
    ├── agent-design (behaviors)
    ├── layout-physics (physics)
    ├── territories (spatial mapping)
    ├── heat-render (activity viz)
    └── topology-render (rendering)
```

### Data Flow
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

### Source Structure
```
src/
├── agents/        - Agent control interfaces
├── physics/       - Physics engine coordination
├── renderer/      - Rendering pipeline management
├── simulation/    - Core simulation loop and timing
├── territories/   - Territory management and mapping
├── ui/           - React-based UI components
└── main.tsx      - Application entry point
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

## Performance Targets
- 60fps with 100+ agents
- <16ms frame time
- <100ms command response
- <50MB memory footprint

## Contributing
The Director worktree coordinates all other systems. When making changes:
1. Consider impact on other worktrees
2. Maintain 60fps performance target
3. Preserve RTS control conventions
4. Document integration points

## Architecture Decisions

### Why React for UI?
- Component reusability
- State management integration
- Rich ecosystem
- Developer familiarity

### Why Separate Worktrees?
- Parallel development
- Clear boundaries
- Independent testing
- Easier debugging