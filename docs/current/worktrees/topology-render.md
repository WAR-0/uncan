# Topology Render Worktree

## Purpose
Handles the core rendering pipeline and visual field effects that create the universe's visual atmosphere.

## Key Components

### Source Structure
- `src/renderer/`: Core rendering system
  - PixiJS application setup
  - Layer management system
  - Render loop coordination
  - Camera/viewport control

- `src/effects/`: Visual effects
  - Field topology visualization
  - Grid and flow patterns
  - Particle systems
  - Shader effects

## Current Implementation

### Rendering Pipeline
1. **Background Layer**: Grid, field effects
2. **Territory Layer**: Boundaries and fills
3. **Agent Layer**: Entities and trails
4. **Effect Layer**: Particles, highlights
5. **UI Layer**: Overlays, tooltips

### Visual Effects
- **Field Topology**: Wave-like background patterns
- **Grid System**: Reference grid with adaptive density
- **Flow Fields**: Vector field visualization
- **Particle Trails**: Agent movement trails
- **Glow Effects**: Selection highlights

### Performance Optimizations
- Culling off-screen objects
- LOD (Level of Detail) system
- Texture atlasing
- Batch rendering
- Object pooling

## Running Topology Render
```bash
cd worktrees/topology-render
npm install
npm run dev
```

## PixiJS Configuration
```typescript
const app = new PIXI.Application({
  width: window.innerWidth,
  height: window.innerHeight,
  backgroundColor: 0x0a0a0a,
  resolution: window.devicePixelRatio,
  antialias: true,
  autoDensity: true
});
```

## Integration Points
- **Renders**: All visual elements from other worktrees
- **Receives**: Agent positions from agent-design
- **Displays**: Territory boundaries from territories
- **Shows**: Heat maps from heat-render
- **Controlled by**: director's camera system

## Shader Effects
- Custom GLSL shaders for field effects
- WebGL blend modes
- Post-processing pipeline
- Real-time deformation

## Development Status
- ✅ Multi-layer rendering
- ✅ Camera/viewport system
- ✅ Basic field effects
- ✅ Particle systems
- 🚧 Advanced shaders
- 🚧 3D elevation effects
- 🚧 Volumetric rendering