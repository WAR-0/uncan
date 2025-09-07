# Heat Render Worktree

## Purpose
Visualizes filesystem activity as heat maps, showing where code changes are happening in real-time.

## Key Components

### Source Structure
- `src/renderer/layers/`: Rendering layers
  - Heat map layer implementation
  - Activity intensity calculations
  - Color gradient mapping

- `src/filesystem/`: File monitoring
  - chokidar integration
  - Change event aggregation
  - Activity metrics

## Current Implementation

### Heat Map Visualization
- Color intensity based on file change frequency
- Temporal decay for older changes
- Aggregation at directory level
- Smooth transitions between states

### Activity Tracking
- File creation/deletion events
- Content modification tracking
- Save frequency monitoring
- Directory-level activity rollup

### Visual Encoding
- Red: High recent activity
- Yellow: Moderate activity
- Blue: Low/old activity
- Transparent: No recent changes

## Running Heat Render
```bash
cd worktrees/heat-render
npm install
npm run dev
```

## Integration Points
- **Monitors**: Filesystem through chokidar
- **Overlays on**: Territory boundaries
- **Renders through**: topology-render layer system
- **Coordinates with**: director for display toggles

## Configuration
- Heat decay rate
- Color gradient stops
- Activity threshold levels
- Update frequency

## Development Status
- ✅ Basic heat map rendering
- ✅ File change detection
- ✅ Activity aggregation
- ✅ Color gradient mapping
- 🚧 Historical playback
- 🚧 Activity patterns analysis
- 🚧 Predictive hot spots