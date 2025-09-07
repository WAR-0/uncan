# Uncan.AI V7 Interface Specification

## Control Philosophy

Uncan.AI uses RTS (Real-Time Strategy) controls similar to StarCraft, Command & Conquer, and EVE Online. You command AI agents like military units in a strategy game.

## Mouse Controls

### Primary Actions

| Action | Input | Effect | Visual Feedback |
|--------|-------|--------|-----------------|
| **Select Single** | Left Click | Select one agent | Bright glow around agent |
| **Add to Selection** | Shift + Left Click | Add agent to current selection | Additional glow |
| **Toggle Selection** | Ctrl + Left Click | Add/remove from selection | Glow toggles |
| **Box Select** | Left Drag | Select all agents in rectangle | Green selection box |
| **Issue Command** | Right Click | Move selected agents to position | Green target marker |
| **Attack Move** | A + Right Click | Move and engage enemies | Red target marker |
| **Camera Pan** | Middle Mouse Drag | Move camera view | Smooth scrolling |
| **Camera Zoom** | Scroll Wheel | Zoom in/out | Smooth scaling |

### Advanced Mouse Controls

| Action | Input | Effect |
|--------|-------|--------|
| **Context Menu** | Right Click on Territory | Open file operations menu |
| **Quick Info** | Hover over Agent | Show agent status tooltip |
| **Force Move** | Shift + Right Click | Ignore collisions/enemies |
| **Queue Command** | Shift + Right Click | Add to command queue |
| **Area Command** | Ctrl + Right Drag | Spread agents in area |

## Keyboard Shortcuts

### Selection Management

| Key | Action | Description |
|-----|--------|-------------|
| **1-9** | Select Control Group | Instantly select saved group |
| **Ctrl+1-9** | Create Control Group | Save current selection |
| **Shift+1-9** | Add to Control Group | Add selection to existing group |
| **Ctrl+A** | Select All | Select all visible agents |
| **Tab** | Cycle Selection | Cycle through agents |
| **\`** | Select Idle | Select idle agents |

### Agent Commands

| Key | Action | Description |
|-----|--------|-------------|
| **A** | Attack Move | Move and engage |
| **S** | Stop | Cancel current action |
| **H** | Hold Position | Stay in place |
| **P** | Patrol | Patrol between points |
| **G** | Guard | Follow and protect |
| **D** | Scatter | Spread out |
| **Delete** | Destroy | Remove selected agents |

### Camera Controls

| Key | Action | Description |
|-----|--------|-------------|
| **WASD** | Pan Camera | Move view in direction |
| **Space** | Center on Selection | Focus camera on selected |
| **F1-F4** | Camera Bookmarks | Jump to saved locations |
| **Ctrl+F1-F4** | Save Camera Position | Bookmark current view |
| **Home** | Reset Camera | Return to default view |
| **+/-** | Zoom In/Out | Adjust zoom level |

### Special Functions

| Key | Action | Description |
|-----|--------|-------------|
| **F5** | Quick Save | Save current state |
| **F9** | Quick Load | Load last save |
| **Esc** | Cancel/Deselect | Cancel action or deselect |
| **Enter** | Open Chat | Type command or message |
| **Ctrl+Shift+D** | Debug Mode | Toggle debug overlay |
| **F11** | Fullscreen | Toggle fullscreen mode |

## Visual Feedback System

### Agent States

```typescript
interface AgentVisualStates {
  // Selection States
  unselected: {
    glow: 'none',
    opacity: 0.8,
    scale: 1.0
  },
  selected: {
    glow: 'bright yellow',
    opacity: 1.0,
    scale: 1.1
  },
  hover: {
    glow: 'soft white',
    opacity: 0.9,
    scale: 1.05
  },
  
  // Activity States
  idle: {
    animation: 'gentle bob',
    particles: 'none'
  },
  moving: {
    animation: 'thrust',
    particles: 'engine trail'
  },
  working: {
    animation: 'pulse',
    particles: 'work sparkles'
  },
  fighting: {
    animation: 'aggressive bob',
    particles: 'weapon fire'
  },
  
  // Status Effects
  damaged: {
    overlay: 'red tint',
    particles: 'smoke'
  },
  blocked: {
    overlay: 'red pulse',
    particles: 'warning'
  },
  communicating: {
    overlay: 'blue glow',
    particles: 'data stream'
  }
}
```

### Territory Indicators

```typescript
interface TerritoryVisuals {
  // Ownership
  unclaimed: {
    border: 'gray dotted',
    fill: 'transparent'
  },
  owned: {
    border: 'solid color',
    fill: '10% opacity color'
  },
  contested: {
    border: 'red pulsing',
    fill: 'red 20% opacity'
  },
  
  // Activity
  reading: {
    effect: 'scan lines',
    color: 'blue'
  },
  writing: {
    effect: 'data flow',
    color: 'green'
  },
  locked: {
    effect: 'lock icon',
    color: 'yellow'
  }
}
```

## HUD Layout

```
┌─────────────────────────────────────────────────────────┐
│ Menu  File  View  Agents  Help       [FPS: 60] [CPU: 12%]│ <- Top Bar
├─────────────────────────────────────────────────────────┤
│ ┌─────────┐                                    ┌────────┐│
│ │ Agent   │                                    │ Mini   ││
│ │ List    │         Main Universe View         │ Map    ││
│ │         │                                    │        ││
│ │ - Exp1  │                                    └────────┘│
│ │ - Bld1  │                                              │
│ │ - Grd1  │                                    ┌────────┐│
│ └─────────┘                                    │ Task   ││
│                                                │ Queue  ││
│ ┌─────────────────────────────────────────────┐│        ││
│ │ Selection Info | Health | Status | Actions  │└────────┘│
│ └─────────────────────────────────────────────┘          │
│ [Chat/Command Input____________________________] [Send]  │ <- Bottom
└─────────────────────────────────────────────────────────┘
```

### HUD Components

#### Top Bar
- **Menu**: File operations, settings, help
- **Performance**: FPS, CPU, Memory usage
- **Time**: Simulation time, speed controls

#### Left Panel - Agent List
- All active agents
- Health/status indicators
- Quick selection buttons
- Role icons (Explorer/Builder/Guardian)

#### Right Panel - Mini Map
- Full universe overview
- Current viewport indicator
- Agent positions as dots
- Territory boundaries

#### Right Panel - Task Queue
- Pending tasks
- Active operations
- Completed recently
- Task assignment interface

#### Bottom Panel - Selection Info
- Selected agent(s) details
- Current action/state
- Health and energy
- Available commands

#### Command Line
- Direct text commands
- Agent communication
- System messages
- Debug commands

## Command Patterns

### Basic Movement Pattern
```
1. Left-click to select agent(s)
2. Right-click destination
3. Agent navigates using pathfinding
```

### Attack Pattern
```
1. Select combat agents
2. Press 'A' for attack mode
3. Right-click target area
4. Agents engage any enemies
```

### File Modification Pattern
```
1. Select builder agent
2. Right-click on file territory
3. Choose "Modify" from context menu
4. Agent acquires lease and works
```

### Group Coordination Pattern
```
1. Select multiple agents
2. Ctrl+1 to create group
3. Issue group command
4. Press 1 to reselect group instantly
```

## Visual Effects Library

### Selection Effects
- **Select Ring**: Yellow glowing circle
- **Multi-Select Box**: Green rectangular outline
- **Group Highlight**: Synchronized pulsing

### Command Feedback
- **Move Marker**: Green expanding ripple
- **Attack Marker**: Red crosshair animation
- **Waypoint**: Numbered flag markers

### Communication Visuals
- **Message Beam**: Cyan traveling particles
- **Negotiation**: Overlapping color fields
- **Broadcast**: Expanding radio waves

### Status Effects
- **Working**: Rotating gear icon
- **Blocked**: Red X overlay
- **Success**: Green checkmark burst
- **Failure**: Red error particles

## Accessibility Features

### Keyboard-Only Mode
- Tab through all elements
- Arrow keys for navigation
- Enter to activate
- Escape to cancel

### Visual Aids
- High contrast mode
- Colorblind-friendly palette
- Larger cursor option
- Screen reader support

### Customization
- Rebindable keys
- Adjustable UI scale
- Toggle effects on/off
- Speed controls

## Advanced Techniques

### Micro-Management
- Individual agent control during battles
- Precise positioning for efficiency
- Stutter-step movements
- Focus fire coordination

### Macro-Management
- Multiple control groups
- Camera hotkeys for map awareness
- Queue management
- Resource optimization

### Pro Tips
1. **Double-tap** number key to center camera on control group
2. **Shift-queue** multiple commands for complex paths
3. **Ctrl+Shift+Click** to select all agents of same type
4. **Alt+Drag** to move formation shape
5. **Spacebar spam** to track important events

## Performance Shortcuts

### Quick Actions
| Combo | Action |
|-------|--------|
| **Q+Click** | Quick explore |
| **W+Click** | Quick work |
| **E+Click** | Quick extract |
| **R+Click** | Quick return |

### Emergency Commands
| Key | Action |
|-----|--------|
| **Backspace** | Recall all agents |
| **Ctrl+S** | Emergency stop all |
| **Ctrl+Z** | Undo last command |
| **F1** | Help/Tutorial |

## Summary

The interface is designed for:
- **Speed**: Quick access to all functions
- **Clarity**: Visual feedback for everything
- **Power**: Complex operations possible
- **Familiarity**: RTS players feel at home
- **Accessibility**: Works for everyone

Master these controls and you'll command your AI agent swarm with precision and efficiency, turning your codebase into a living, visual universe under your complete control.