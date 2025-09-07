# Quick Reference

## Where Things Live

| Component | Location | Worktree | Purpose |
|-----------|----------|----------|---------|
| Agent behaviors | `src/agents/` | agent-design | Movement patterns, flocking, roles |
| RTS controls | `src/ui/`, `src/simulation/` | director | Selection, commands, groups |
| Heat visualization | `src/renderer/layers/` | heat-render | Activity heat maps |
| Physics engine | `src/physics/` | layout-physics | Rapier2D integration |
| Territory system | `src/territories/` | territories | Filesystem mapping |
| Rendering pipeline | `src/renderer/` | topology-render | PixiJS rendering |

## Common Tasks

### Add New Agent Type
1. Define role in `agent-design/src/agents/types.ts`
2. Create behavior in `agent-design/src/agents/behaviors/`
3. Add visual style in `agent-design/src/renderer/styles.ts`
4. Register in `director/src/agents/factory.ts`

### Modify RTS Controls
1. Edit `director/src/ui/controls/RTSController.tsx`
2. Update keybindings in `director/src/ui/hooks/useKeyboard.ts`
3. Add UI feedback in `director/src/ui/components/`

### Adjust Physics
1. Config in `layout-physics/src/physics/config.ts`
2. Engine settings in `layout-physics/src/physics/engine.ts`
3. Collision groups in `layout-physics/src/physics/collisions.ts`

### Change Visual Effects
1. Layer config in `topology-render/src/renderer/layers/`
2. Shaders in `topology-render/src/effects/shaders/`
3. Particles in `topology-render/src/effects/particles/`

### Update Territory Mapping
1. Layout algorithm in `territories/src/layout/treemap.ts`
2. Metadata in `territories/src/filesystem/scanner.ts`
3. Visual style in `territories/src/renderer/territory-renderer.ts`

## Running the System

### Individual Worktrees
```bash
cd worktrees/[name]
npm install
npm run dev
# Usually opens at http://localhost:5173
```

### Full System (Director)
```bash
cd worktrees/director
npm install
npm run dev
# Integrates all components
```

## Key Files

### Configuration
- `.uncan/config.yaml` - Runtime settings
- `vite.config.ts` - Build configuration
- `tsconfig.json` - TypeScript settings

### Entry Points
- `main.ts` or `main.tsx` - Application bootstrap
- `index.html` - HTML entry
- Test harnesses: `*-test.html` files

## Keyboard Shortcuts

### Universal
- `Space` - Pause/resume
- `Tab` - Toggle UI panels
- `F12` - DevTools

### Camera
- `WASD` - Move camera
- `Scroll` - Zoom
- `Shift+Drag` - Pan

### Selection
- `Click` - Select one
- `Drag` - Box select
- `Ctrl+A` - Select all
- `Ctrl+Click` - Add to selection

### Control Groups
- `Ctrl+1-9` - Create group
- `1-9` - Select group
- `Shift+1-9` - Add to group

### Commands
- `Right-click` - Move/claim
- `Delete` - Remove agents
- `Escape` - Clear selection

## Performance Monitoring

### Browser DevTools
```javascript
// In console
performance.mark('start');
// ... operation ...
performance.mark('end');
performance.measure('operation', 'start', 'end');
```

### Built-in Metrics
- FPS counter in status bar
- Physics timing in UI
- Agent count display

## Debugging Tips

### Physics Issues
1. Enable debug renderer: `VITE_PHYSICS_DEBUG=true`
2. Check collision groups
3. Verify time step (should be 1/60)

### Rendering Problems
1. Check layer order
2. Verify viewport bounds
3. Inspect WebGL context

### Agent Behavior
1. Enable agent state display
2. Check behavior trees
3. Log decision pipeline

## Common Patterns

### Adding a New Feature
1. Create feature branch
2. Implement in appropriate worktree
3. Add test harness if visual
4. Update integration in director
5. Document in worktree README

### Testing Visual Changes
1. Create HTML test file
2. Import minimal dependencies
3. Focus on single behavior
4. Use simple controls

### Performance Optimization
1. Profile with DevTools
2. Check physics step time
3. Optimize render calls
4. Reduce agent count if needed

## Dependencies

### Core
- `@dimforge/rapier2d-compat` - Physics
- `pixi.js` - Rendering
- `react` - UI framework
- `typescript` - Language

### Utilities
- `chokidar` - File watching
- `zustand` - State management
- `vite` - Build tool
- `vitest` - Testing

## Troubleshooting

### "Cannot find module"
```bash
rm -rf node_modules package-lock.json
npm install
```

### Port already in use
Vite auto-increments to next available port

### TypeScript errors
```bash
npx tsc --noEmit
```

### Slow performance
- Reduce agent count
- Disable effects
- Check for memory leaks

## Git Worktrees

### List worktrees
```bash
git worktree list
```

### Add new worktree
```bash
git worktree add worktrees/[name] -b [branch]
```

### Remove worktree
```bash
git worktree remove worktrees/[name]
```