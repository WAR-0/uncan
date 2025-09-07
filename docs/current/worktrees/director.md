# Director Worktree

## Purpose
Orchestrates RTS-style controls, agent management, and overall system coordination for the Uncan.AI environment.

## Key Components

### Source Structure
- `src/ui/`: React-based UI components
  - Control panels and toolbars
  - Selection interfaces
  - Command palette
  - Status displays

- `src/simulation/`: Core simulation loop
  - Frame timing and updates
  - System orchestration
  - State synchronization

- `src/territories/`: Territory management
  - Filesystem mapping
  - Spatial allocation
  - Boundary visualization

## Current Implementation

### RTS Controls
- Click-to-select agents
- Box selection for multiple agents
- Control groups (Ctrl+1-9 to create, 1-9 to select)
- Right-click to issue movement commands
- Camera panning and zooming

### UI Components
- Top menu bar with mode selection
- Status bar showing FPS, agent count, GPU timing
- Side panels for detailed controls
- Command palette for quick actions
- Territory overlay toggles

### System Coordination
- Manages all worktree integrations
- Coordinates physics updates with rendering
- Handles user input routing
- Maintains global application state

## Running the Director
```bash
cd worktrees/director
npm install
npm run dev
# Opens at http://localhost:5173
```

## Integration Points
- **Coordinates**: All other worktrees
- **Imports**: Agent systems from agent-design
- **Uses**: Physics from layout-physics
- **Displays**: Heat maps from heat-render
- **Renders**: Through topology-render

## Keyboard Shortcuts
- `Space`: Pause/resume simulation
- `F1-F3`: Switch physics modes
- `Tab`: Toggle UI panels
- `Ctrl+A`: Select all agents
- `Delete`: Remove selected agents
- `G`: Toggle grid display

## Development Status
- ✅ Basic RTS controls
- ✅ Agent selection and grouping
- ✅ UI framework integration
- ✅ Camera controls
- 🚧 Advanced command system
- 🚧 Multi-agent coordination
- 🚧 Replay system