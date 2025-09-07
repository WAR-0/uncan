# Uncan.AI V7 Director Prompt

## Mission Statement

Create Uncan.AI V7: An EVE Online-inspired development environment where AI agents navigate and modify code in a visual universe. This is a SINGLE APPLICATION with NO SEPARATE development tools or orchestration platforms.

## Critical Distinction

**THE APPLICATION IS THE DEVELOPMENT ENVIRONMENT**
- We are NOT building separate coordination tools for development
- We are NOT creating multi-agent orchestration platforms
- We ARE building ONE application where development happens visually
- The agents IN the application coordinate through the application itself

## Project Structure

```
/Users/grey/War/projects/uncan/          # Fresh start, clean root
├── docs/                                # V7 documentation suite
│   ├── uncan_quickstart_v7.md         # 15-minute setup guide
│   ├── uncan_architecture_v7.md       # Core architecture
│   ├── uncan_implementation_v7.md     # 7-turn implementation
│   ├── uncan_interface_v7.md          # RTS controls & UI
│   └── uncan_api_v7.md                # Agent API reference
├── src/                                # Main application source
├── worktrees/                          # Parallel development branches
│   ├── physics/                       # Physics engine work
│   ├── renderer/                      # PixiJS visualization
│   ├── communication/                 # Agent messaging
│   └── interface/                     # UI components
└── .git/                               # Proper git management
```

## Reference Materials

### V6 Documentation (Study but Simplify)
- `/Users/grey/War/projects/uncan-ai/docs/uncan_whitepaper_v6.md` - Extract tech stack choices
- `/Users/grey/War/projects/uncan-ai/docs/uncan_trm_v6.md` - Reference technical details
- `/Users/grey/War/projects/uncan-ai/docs/uncan_lease_appendix_v6.md` - Simplify lease protocol
- `/Users/grey/War/projects/uncan-ai/docs/uncan_guide_v6.md` - Reduce from 40 to 7 turns

### V2 Components to Port
- `/Users/grey/War/projects/uncan-ai/archive/uncan-v2-analysis-report.md` - UI/UX patterns
- `/Users/grey/War/projects/uncan-ai/archive/uncan.ai.v2/worktrees/react-ui/src/components/`
  - DirectorChat - Clean chat interface
  - SwarmVisualization - 2D agent rendering
  - SystemStatus - Performance monitoring
  - AgentChat - Communication UI

### NEXUS Discoveries to Include
- `/Users/grey/War/projects/nexus/UNCAN_AI_UNIFIED_APPROACH.md` - Patterns validated today
- Physics as single source of truth
- Canvas test harness before PixiJS
- Always visible performance metrics
- Simple agent roles (explorer, builder, reviewer, coordinator, guardian)

## Core Requirements

### 1. Single-Shard Universe (EVE Online Model)
```typescript
interface Universe {
  // One persistent world
  filesystem: Map<string, Territory>
  agents: Map<string, Agent>
  physics: PhysicsEngine  // Rapier2D at 60fps
  renderer: Renderer      // PixiJS WebGL
  
  // No external coordination
  // Everything happens IN the universe
}
```

### 2. RTS Interface (StarCraft-like Controls)
```typescript
interface RTSControls {
  leftClick: SelectAgent
  rightClick: IssueCommand
  dragSelect: MultiSelect
  hotkeys: {
    '1-9': ControlGroups
    'A': AttackMove
    'S': Stop
    'H': Hold
  }
  minimap: NavigateUniverse
}
```

### 3. Integrated Lease System (No External Platform)
```typescript
interface LeaseSystem {
  // Built INTO the application
  acquire(file: string, agent: Agent): Promise<Lease>
  release(lease: Lease): void
  
  // Visual in the universe
  showLeaseBoundary(file: Territory): void
  animateLeaseConflict(agents: Agent[]): void
}
```

### 4. Inter-Agent Communication (In-Universe)
```typescript
interface AgentCommunication {
  // Agents talk THROUGH the universe
  sendMessage(from: Agent, to: Agent, msg: Message): void
  negotiate(agents: Agent[], resource: Territory): Agreement
  
  // Visible as beams/effects
  renderCommunication(from: Position, to: Position): void
}
```

### 5. Tech Stack (Proven Components)
```toml
# Core Technologies
rapier2d = "0.21.0"        # 2D physics engine
pixi-js = "8.5.0"          # WebGL rendering
tauri = "2.0.0"            # Desktop framework
postgresql = "16.3"        # Persistence
typescript = "5.5"         # Type safety
react = "19.0"             # UI framework

# NO separate orchestration tools
# NO external coordination platforms
# Everything runs IN the application
```

## Implementation Approach

### Git Workflow
```bash
# Initialize clean repository
cd /Users/grey/War/projects/uncan
git init
git add .gitignore README.md
git commit -m "Initial commit: Uncan.AI V7"

# Create worktrees for parallel development
git worktree add worktrees/physics -b feature/physics
git worktree add worktrees/renderer -b feature/renderer
git worktree add worktrees/communication -b feature/communication
git worktree add worktrees/interface -b feature/interface

# Each worktree can be developed independently
# Merge back to main when ready
```

### 7-Turn Implementation (One Day)

#### Turn 1: Physics Foundation (1 hour)
```bash
cd worktrees/physics
# Port Rapier2D setup from v6
# Create Canvas test harness
# Verify 60fps with 10 agents
```

#### Turn 2: Universe Rendering (1 hour)
```bash
cd worktrees/renderer
# Setup PixiJS 8.5
# Create space background
# Render agents as ships
# Add glow effects
```

#### Turn 3: Filesystem Mapping (1 hour)
```bash
cd main
# Map directories to territories
# Create spatial layout
# Connect to physics engine
```

#### Turn 4: RTS Controls (1 hour)
```bash
cd worktrees/interface
# Implement click selection
# Add drag selection
# Right-click commands
# Control groups
```

#### Turn 5: Lease System (1 hour)
```bash
cd main
# Implement file locking
# Add visual boundaries
# Show lease conflicts
```

#### Turn 6: Agent Communication (1 hour)
```bash
cd worktrees/communication
# Message passing system
# Negotiation protocols
# Visual beams/effects
```

#### Turn 7: AI Integration (2 hours)
```bash
cd main
# Connect LLM providers
# Agent decision making
# Task execution
# Polish and test
```

## Documentation Requirements

### 1. uncan_quickstart_v7.md
```markdown
# 15 Minutes to Running Application
1. Clone and install
2. Start development server
3. See agents moving
4. Control with mouse
5. No complex setup
```

### 2. uncan_architecture_v7.md
```markdown
# Simple, Visual Architecture
- Physics drives everything
- No external tools
- Everything visible
- Single source of truth
```

### 3. uncan_implementation_v7.md
```markdown
# Build in One Day
- 7 practical turns
- Each adds visible feature
- Test at each step
- Ship today
```

### 4. uncan_interface_v7.md
```markdown
# RTS Controls
- Click, drag, command
- Like StarCraft/EVE
- Keyboard shortcuts
- Mini-map navigation
```

### 5. uncan_api_v7.md
```markdown
# Agent Programming
- Simple API
- Clear examples
- LLM integration
- No external platforms
```

## Critical Principles

### What This IS
1. **A Visual Development Environment** - Code development happens in a visual universe
2. **Self-Contained Application** - Everything needed is IN the application
3. **Single-Shard Universe** - One persistent world like EVE Online
4. **RTS Interface** - Control agents like StarCraft units
5. **Working Today** - Not theoretical, actual running code

### What This IS NOT
1. **NOT a Multi-Agent Orchestration Platform** - No separate coordination tools
2. **NOT a Development Framework** - It's an application, not a toolkit
3. **NOT Multiple Systems** - One integrated application
4. **NOT Abstract Architecture** - Concrete, visual, interactive
5. **NOT Future Planning** - Build what works now

## Code Hygiene Requirements

### Git Discipline
```bash
# Clear commit messages
git commit -m "feat(physics): Add Rapier2D integration"
git commit -m "fix(renderer): Resolve memory leak in PixiJS"
git commit -m "docs: Update quickstart guide"

# Feature branches via worktrees
# Never commit directly to main
# Pull requests for review
# Squash merge when complete
```

### Code Organization
```typescript
// Clear separation of concerns
src/
  physics/      // Physics ONLY
  renderer/     // Rendering ONLY
  communication/ // Messaging ONLY
  interface/    // UI ONLY
  agents/       // Agent logic ONLY
  
// No cross-contamination
// No mixing development tools with application
```

### Testing Strategy
```typescript
// Canvas test harness FIRST
function testPhysics() {
  // Simple canvas
  // Verify 60fps
  // Then add PixiJS
}

// Performance always visible
interface Metrics {
  fps: number
  agents: number
  memory: number
  // Display in corner
}
```

## Success Criteria

By end of day, you should have:
- [x] Application running at 60fps
- [x] Agents visible as ships in space
- [x] Filesystem mapped to territories
- [x] Click to select agents
- [x] Right-click to command
- [x] Agents negotiate for files visually
- [x] Performance metrics displayed
- [x] Clean git history
- [x] Complete documentation

## Starting Commands

```bash
# Begin fresh
cd /Users/grey/War/projects/uncan
git init
npm init -y

# Install core dependencies
npm install pixi.js@8.5.0
npm install @dimforge/rapier2d-compat
npm install @tauri-apps/api

# Create structure
mkdir -p src/{physics,renderer,communication,interface,agents}
mkdir -p docs
mkdir -p worktrees

# Start development
npm run dev  # Should work within 15 minutes
```

## Remember

**You are building ONE APPLICATION where development happens visually.**
- No separate tools for building the app
- No external orchestration platforms
- No confusion between dev tools and app features
- Everything the user sees is THE APPLICATION

The agents coordinate INSIDE the universe you're building, not through external tools.
Think: EVE Online where the pilots (agents) fly ships (navigate code) and fight over territories (files).

**Start now. Build fast. Ship today.**