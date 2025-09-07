# Territories Worktree

## Purpose
Maps filesystem structure to spatial territories, creating the navigable code universe that agents explore.

## Key Components

### Source Structure
- `src/territories/`: Territory management
  - Territory class with boundaries
  - Filesystem scanning and mapping
  - Ownership and lease tracking
  - Visual representation

- `src/filesystem/`: File system interface
  - Directory traversal
  - File metadata collection
  - Change monitoring
  - Ignore patterns (.gitignore)

## Current Implementation

### Territory Mapping
- Each directory becomes a territory
- Size proportional to contents (files/LOC)
- Nested territories for subdirectories
- Color coding by file type/purpose

### Territory Properties
```typescript
interface Territory {
  id: string;
  path: string;
  bounds: Rectangle;
  owner?: AgentId;
  lease?: LeaseInfo;
  children: Territory[];
  metadata: {
    fileCount: number;
    totalSize: number;
    lastModified: Date;
    language?: string;
  };
}
```

### Lease System (Turn 5)
- Agents can claim territories
- Visual feedback for ownership
- Lease duration and renewal
- Exclusive access during lease

### Visual Representation
- Rectangular boundaries
- Depth-based transparency
- Type-based coloring:
  - Blue: Source code
  - Green: Tests
  - Yellow: Configuration
  - Red: Critical/system

## Running Territories
```bash
cd worktrees/territories
npm install
npm run dev
```

## Filesystem Monitoring
- Watches for changes via chokidar
- Updates territory sizes dynamically
- Triggers heat map updates
- Notifies agents of changes

## Integration Points
- **Scans**: Local filesystem
- **Provides**: Spatial boundaries to layout-physics
- **Notifies**: heat-render of changes
- **Used by**: agents for navigation targets

## Configuration
```yaml
territories:
  ignorePaths:
    - node_modules
    - .git
    - dist
    - build
  maxDepth: 5
  minSize: 100  # minimum pixels
```

## Development Status
- ✅ Filesystem to territory mapping
- ✅ Treemap layout integration
- ✅ Visual boundaries
- ✅ Lease system
- 🚧 Territory permissions
- 🚧 Multi-repository support
- 🚧 Remote filesystem integration