# V7 Documentation Creation Guide

## Your Task

Create 5 documentation files in `/Users/grey/War/projects/uncan/docs/` that enable building Uncan.AI V7 TODAY.

## File 1: uncan_quickstart_v7.md

### Purpose
Get anyone running the application in 15 minutes.

### Must Include
```markdown
# Prerequisites (30 seconds)
- Node.js 20+
- Git
- 4GB RAM

# Installation (2 minutes)
git clone [repo]
cd uncan
npm install

# First Run (1 minute)
npm run dev
# Opens at http://localhost:5173

# What You'll See
- Space universe with stars
- Agents as glowing ships
- Filesystem as territories
- Performance metrics (top-right)

# Basic Controls
- Left click: Select agent
- Right click: Issue command
- Drag: Multi-select
- Scroll: Zoom
- WASD: Pan camera

# Verify It Works
- [ ] 60 FPS displayed
- [ ] Agents moving smoothly
- [ ] Can select agents
- [ ] Can issue commands
```

## File 2: uncan_architecture_v7.md

### Purpose
Explain the simple, unified architecture.

### Must Include
```markdown
# Core Architecture

## Single Source of Truth
Physics Engine (Rapier2D)
    ↓
State Changes
    ↓
Visual Updates (PixiJS)
    ↓
User Sees Changes

## No External Systems
- Everything runs in one process
- No separate coordination servers
- No development platforms
- Just the application

## Key Components
1. Physics Engine - Controls all movement
2. Renderer - Shows the universe
3. Agents - Autonomous entities
4. Territories - Filesystem mapping
5. Communication - Inter-agent messaging

## Data Flow
User Input → Physics → State → Render → Display
Never: User Input → Direct UI Change
```

## File 3: uncan_implementation_v7.md

### Purpose
Build the entire system in 7 turns (8 hours).

### Must Include
```markdown
# 7-Turn Implementation

## Turn 1: Physics Test (1 hour)
- Create Canvas 2D test harness
- Add Rapier2D physics
- Spawn 10 test agents
- Verify 60fps
- Success: Dots moving on canvas

## Turn 2: Space Universe (1 hour)
- Add PixiJS renderer
- Create starfield background
- Render agents as glowing ships
- Add particle trails
- Success: Beautiful space scene

## Turn 3: Filesystem Territories (1 hour)
- Map directories to space regions
- Create territory boundaries
- Connect to physics engine
- Success: See your project as territories

## Turn 4: RTS Controls (1 hour)
- Mouse selection system
- Command issuing
- Control groups
- Mini-map
- Success: Can control agents like StarCraft

## Turn 5: Visual Leases (1 hour)
- File locking system
- Visual boundaries
- Conflict animations
- Success: See file ownership

## Turn 6: Agent Communication (1 hour)
- Message passing
- Visual beams between agents
- Negotiation UI
- Success: Agents talk visually

## Turn 7: AI Integration (2 hours)
- Connect to LLMs
- Task execution
- Performance optimization
- Success: Agents make intelligent decisions
```

## File 4: uncan_interface_v7.md

### Purpose
Define the RTS-like control scheme.

### Must Include
```markdown
# Interface Specification

## Mouse Controls
- Left Click: Select single agent
- Shift+Click: Add to selection
- Ctrl+Click: Toggle selection
- Right Click: Issue move command
- Right Click on File: Issue task
- Drag: Box select multiple agents
- Middle Mouse: Pan camera
- Scroll: Zoom in/out

## Keyboard Shortcuts
- 1-9: Control groups
- Ctrl+1-9: Create control group
- A: Attack move
- S: Stop
- H: Hold position
- Delete: Destroy selected
- Space: Center on selection
- Tab: Cycle through agents

## Visual Feedback
- Selected: Bright glow
- Hover: Soft highlight
- Moving: Trail effect
- Working: Pulsing
- Blocked: Red tint
- Communicating: Blue beams

## HUD Elements
- Top-Right: Performance metrics
- Bottom: Selected agent details
- Left: Agent list
- Right: Task queue
- Mini-map: Bottom-right
```

## File 5: uncan_api_v7.md

### Purpose
Simple API for agent programming.

### Must Include
```markdown
# Agent API

## Core Agent Class
```typescript
class Agent {
  // Movement
  moveTo(position: Vector2): Promise<void>
  stop(): void
  
  // Files
  readFile(path: string): Promise<string>
  writeFile(path: string, content: string): Promise<void>
  
  // Communication
  sendMessage(to: Agent, message: string): void
  broadcast(message: string): void
  
  // Negotiation
  requestLease(file: string): Promise<Lease>
  releaseLease(lease: Lease): void
}
```

## LLM Integration
```typescript
const agent = new Agent({
  brain: new ClaudeBrain(apiKey),
  role: 'builder',
  position: { x: 100, y: 100 }
})

agent.think() // LLM makes decision
agent.execute() // Carries out decision
```

## Event Handlers
```typescript
agent.on('collision', (other) => {
  agent.negotiate(other)
})

agent.on('taskComplete', () => {
  agent.reportSuccess()
})
```
```

## Important Patterns to Include

### From V2 Archive (Port These)
1. Chat interface design
2. Agent status indicators
3. Performance monitoring displays
4. WebSocket patterns (but internal only)

### From V6 (Simplify These)
1. Lease protocol (remove BTLP)
2. Physics integration
3. Tech stack choices

### From NEXUS (Include These)
1. Canvas test harness first
2. Always visible metrics
3. Physics as truth
4. Visual feedback for everything

## Code Hygiene Reminders

### 1. Git Commits
- `feat:` New features
- `fix:` Bug fixes
- `docs:` Documentation
- `refactor:` Code improvement
- `test:` Test changes

### 2. No Contamination
- Development happens IN the app
- No separate coordination tools
- No external platforms
- One unified application

### 3. Performance First
- Always show FPS
- Test with 10, stress with 500
- Canvas before PixiJS
- Measure everything

## Final Checklist

Your documentation should enable someone to:
- [x] Run the app in 15 minutes
- [x] Understand architecture in 5 minutes
- [x] Start coding immediately
- [x] Control agents with mouse
- [x] See everything happening visually
- [x] Add their own agents easily
- [x] Never confuse dev tools with app features

**Remember: ONE APPLICATION, NO EXTERNAL TOOLS, EVERYTHING VISUAL.**