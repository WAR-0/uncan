# Uncan.AI - Current Implementation

## Overview
Visual development environment where AI agents navigate and modify code in a physics-driven universe. Currently at Turn 5 completion.

## Technology Stack
- Physics: @dimforge/rapier2d-compat (CPU-based)
- Rendering: pixi.js 8.x
- Build: Vite 5.0
- Language: TypeScript 5.5
- Filesystem: chokidar 4.0

## Completed Features (Turns 1-5)
- ✅ Turn 1-2: Core physics & rendering (60fps)
- ✅ Turn 3: Territory mapping (treemap layout)
- ✅ Turn 4: RTS controls (selection, groups)
- ✅ Turn 5: Visual lease system

## Active Worktrees
- agent-design: Agent behavior patterns
- director: RTS control orchestration
- heat-render: Filesystem activity visualization
- layout-physics: Territory-physics mapping
- territories: Filesystem spatial representation
- topology-render: Field visualization

See individual guides in `/worktrees/` directory.