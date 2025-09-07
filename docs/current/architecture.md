# Uncan.AI Architecture - Current Implementation

## Overview
Uncan.AI uses a CPU-based physics simulation with Rapier2D and PixiJS rendering to create a visual environment where agents navigate code territories.

## Core Technology Stack

### Physics Engine
- **@dimforge/rapier2d-compat**: CPU-based 2D physics simulation
- Runs at 60fps target framerate
- Handles agent movement, collision detection, and spatial relationships
- No GPU acceleration in current implementation

### Rendering Pipeline
- **pixi.js 8.x**: WebGL-accelerated 2D rendering
- **pixi-viewport**: Camera controls and viewport management
- Layered rendering system for visual effects

### Framework & Build
- **TypeScript 5.5**: Strong typing throughout
- **Vite 5.0**: Fast HMR development and optimized production builds
- **React 19 RC**: UI components and state management
- **Zustand**: Global state management

## System Architecture

### Directory Structure
```
src/
├── agents/           # Agent behaviors and movement
├── physics/          # Rapier2D physics engine integration
├── renderer/         # PixiJS rendering pipeline
├── simulation/       # Core simulation loop
├── territories/      # Filesystem-to-spatial mapping
├── ui/              # React UI components
└── types/           # TypeScript type definitions
```

### Core Components

#### 1. Physics System (`src/physics/`)
- Initializes Rapier2D world with gravity settings
- Creates rigid bodies for agents
- Manages collision detection and response
- Updates agent positions at 60Hz

#### 2. Agent System (`src/agents/`)
- Agent base class with Rapier2D rigid body
- Role-based behaviors (Explorer, Builder, Analyzer, etc.)
- Movement patterns and flocking algorithms
- Visual representations (organic/geometric forms)

#### 3. Territory System (`src/territories/`)
- Maps filesystem directories to spatial regions
- Treemap algorithm for space allocation
- Visual boundaries and territory ownership
- File change detection via chokidar

#### 4. Rendering System (`src/renderer/`)
- PixiJS application initialization
- Layered rendering:
  - Background grid/field
  - Territory boundaries
  - Agents and effects
  - UI overlays
- Camera controls via pixi-viewport

#### 5. Simulation Loop (`src/simulation/`)
- Main update loop at 60fps
- Physics step integration
- Agent behavior updates
- Rendering synchronization

#### 6. UI Layer (`src/ui/`)
- React components for controls
- RTS-style selection and commands
- Status displays and metrics
- Command palette and shortcuts

## Data Flow

1. **Filesystem Changes** → chokidar detects → Territory system updates
2. **User Input** → React UI → Command dispatch → Agent behavior
3. **Physics Update** → Rapier2D step → Agent positions → Renderer
4. **Frame Loop** → Physics → Behaviors → Rendering → Display

## Performance Characteristics

- **Target**: 60fps with 100+ agents
- **Current**: Stable 60fps with ~50 agents
- **Bottlenecks**: CPU physics calculations, no GPU offload
- **Optimization**: Spatial partitioning, LOD rendering

## Integration Points

### Between Worktrees
- **agent-design** → Provides agent classes and behaviors
- **layout-physics** → Manages physics engine
- **territories** → Handles filesystem mapping
- **heat-render** → Visualizes activity
- **topology-render** → Field effects and backgrounds
- **director** → Orchestrates all components

### External APIs
- Filesystem monitoring via chokidar
- Future: LLM integration for agent intelligence
- Future: WebSocket for multi-user support

## State Management

### Global State (Zustand)
- Agent positions and states
- Territory ownership
- Selection and control groups
- UI preferences

### Local State (React)
- Component-specific UI state
- Form inputs and modals
- Transient animations

## Current Limitations

1. **CPU-only physics** - No GPU acceleration
2. **Single-threaded** - All computation on main thread
3. **Local filesystem only** - No remote repositories
4. **No persistence** - State lost on reload
5. **No AI integration** - Agents follow programmed behaviors

## Next Steps (Turn 6)

- Integrate LLM for agent decision-making
- Add intention layer above physics
- Implement agent communication protocols
- Create visual feedback for AI decisions