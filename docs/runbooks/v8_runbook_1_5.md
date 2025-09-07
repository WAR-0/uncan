# Uncan.AI V8 Runbook 1.5: Visual Refinement & Treemap Layout

## Mission

This runbook addresses the cluttered UI and dependency issues from Milestone 1. We will replace the simple, overlapping spatial mapping with a proper treemap layout for a clear, organized, and visually compelling "Living Filesystem." We will also update to the correct PixiJS version, a critical step for future GPU integration.

## Milestone 1.5: Refined Heatmap Visualization

### Turn 1.5.1: Update Dependencies (30 minutes)

First, we'll install `d3-hierarchy` for the treemap layout and upgrade `pixi.js` to the required version.

1.  **Modify `package.json`:**

    Open your `package.json` and make the following changes:

    ```json
    "dependencies": {
      "pixi.js": "^8.12.0",
      "d3-hierarchy": "^3.1.2",
      "chokidar": "^4.0.0",
      "react": "^18.2.0",
      "react-dom": "^18.2.0"
    },
    "devDependencies": {
      "@types/d3-hierarchy": "^3.1.6",
      ...
    }
    ```

2.  **Install the new dependencies:**

    ```bash
    npm install
    ```

### Turn 1.5.2: Implement Treemap Layout in `FilesystemHeatmap` (1.5 hours)

We will now modify `src/core/heatmap.ts` to use `d3-hierarchy` to create a treemap layout of the filesystem.

**File:** `src/core/heatmap.ts`

```typescript
import { watch, FSWatcher } from 'chokidar';
import { EventEmitter } from 'events';
import { hierarchy, treemap, HierarchyNode } from 'd3-hierarchy';
import * as fs from 'fs';
import * as path from 'path';

export interface HeatPoint {
  path: string;
  intensity: number;
  timestamp: number;
}

export interface LayoutNode extends HierarchyNode<any> {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export class FilesystemHeatmap extends EventEmitter {
  private heat = new Map<string, HeatPoint>();
  private watcher: FSWatcher;
  private decayRate = 0.95;
  private sandboxPath = '/Users/grey/War/projects/uncan/sandbox';
  private root: HierarchyNode<any> | null = null;

  constructor(rootPath: string = this.sandboxPath) {
    super();

    console.log(`Monitoring sandbox: ${rootPath}`);

    this.watcher = watch(rootPath, {
      persistent: true,
      ignoreInitial: true,
      ignored: /(^|[\])\\..|node_modules/,
    });

    this.watcher
      .on('add', (p) => this.addHeat(p, 0.5))
      .on('change', (p) => this.addHeat(p, 1.0))
      .on('unlink', (p) => this.removeHeat(p));

    setInterval(() => this.decay(), 100);
    this.updateLayout();
  }

  private addHeat(filePath: string, intensity: number) {
    const point: HeatPoint = {
      path: filePath,
      intensity,
      timestamp: Date.now(),
    };
    this.heat.set(filePath, point);
    this.emit('heat', point);
    this.updateLayout();
  }

  private removeHeat(filePath: string) {
    this.heat.delete(filePath);
    this.updateLayout();
  }

  private decay() {
    let hasChanges = false;
    this.heat.forEach((point, path) => {
      point.intensity *= this.decayRate;
      if (point.intensity < 0.01) {
        this.heat.delete(path);
      }
      hasChanges = true;
    });

    if (hasChanges) {
      this.emit('decay', Array.from(this.heat.values()));
    }
  }

  private buildFileTree(filePath: string) {
    const stats = fs.statSync(filePath);
    const name = path.basename(filePath);
    const data = { name, path: filePath, value: stats.size };

    if (stats.isDirectory()) {
      const children = fs.readdirSync(filePath)
        .map(child => this.buildFileTree(path.join(filePath, child)))
        .filter(c => c !== null);
      if (children.length > 0) {
        data['children'] = children;
      }
    }
    return data;
  }

  public updateLayout() {
    const fileTree = this.buildFileTree(this.sandboxPath);
    this.root = hierarchy(fileTree)
      .sum((d) => d.value)
      .sort((a, b) => b.value! - a.value!);

    const treemapLayout = treemap().size([window.innerWidth, window.innerHeight]).padding(1);
    treemapLayout(this.root);

    this.emit('layout', this.root);
  }
}
```

### Turn 1.5.3: Update `HeatmapLayer` to Render the Treemap (1.5 hours)

Now, let's update `src/renderer/heat-layer.ts` to draw the treemap layout.

**File:** `src/renderer/heat-layer.ts`

```typescript
import * as PIXI from 'pixi.js';
import { HeatPoint } from '../core/heatmap';
import { HierarchyNode } from 'd3-hierarchy';

export interface LayoutNode extends HierarchyNode<any> {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export class HeatmapLayer extends PIXI.Container {
  private heatSprites = new Map<string, PIXI.Graphics>();

  updateHeat(points: HeatPoint[]) {
    points.forEach(point => {
      const sprite = this.heatSprites.get(point.path);
      if (sprite) {
        const color = this.intensityToColor(point.intensity);
        sprite.tint = color;
        sprite.alpha = point.intensity;
      }
    });
  }

  drawLayout(root: LayoutNode) {
    this.removeChildren();
    this.heatSprites.clear();

    root.leaves().forEach(leaf => {
      const sprite = new PIXI.Graphics();
      sprite.beginFill(0x333333); // Default color
      sprite.drawRect(leaf.x0, leaf.y0, leaf.x1 - leaf.x0, leaf.y1 - leaf.y0);
      sprite.endFill();

      this.addChild(sprite);
      this.heatSprites.set(leaf.data.path, sprite);
    });
  }

  private intensityToColor(intensity: number): number {
    if (intensity < 0.33) return 0x440000;
    if (intensity < 0.66) return 0xFF4400;
    if (intensity < 0.90) return 0xFFFF00;
    return 0xFFFFFF;
  }
}
```

### Turn 1.5.4: Update `main.tsx` to Use the New Layout (30 minutes)

Finally, update `src/main.tsx` to drive the new layout-based rendering.

**File:** `src/main.tsx`

```typescript
import { useEffect, useRef } from 'react';
import * as PIXI from 'pixi.js';
import { FilesystemHeatmap, LayoutNode } from './core/heatmap';
import { HeatmapLayer } from './renderer/heat-layer';

function App() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const app = new PIXI.Application({
      width: window.innerWidth,
      height: window.innerHeight,
      background: 0x0a0a0a,
      antialias: true,
    });

    containerRef.current.appendChild(app.view as HTMLCanvasElement);

    const heatLayer = new HeatmapLayer();
    app.stage.addChild(heatLayer);

    const heatmap = new FilesystemHeatmap('/Users/grey/War/projects/uncan/sandbox');

    heatmap.on('layout', (root: LayoutNode) => {
      heatLayer.drawLayout(root);
    });

    heatmap.on('decay', (points) => {
      heatLayer.updateHeat(points);
    });

    const text = new PIXI.Text(
      'Modify files in the sandbox directory to see heat',
      { fill: 0x00FF00, fontSize: 14 }
    );
    text.position.set(10, 10);
    app.stage.addChild(text);

    return () => {
      app.destroy(true, { children: true, texture: true, baseTexture: true });
    };
  }, []);

  return <div ref={containerRef} style={{ width: '100vw', height: '100vh' }} />;
}

export default App;
```

### Success Criteria

-   [ ] The file system is now rendered as a treemap, with files represented as rectangles that fill the screen.
-   [ ] There are no overlapping artifacts. The layout is clean and organized.
-   [ ] When a file is modified, the corresponding rectangle in the treemap flashes with color, and the intensity of the color is proportional to the heat.
-   [ ] The heat decays smoothly over time, with the colors fading back to the default.
-   [ ] The application uses `pixi.js` version `8.12.0` or higher.
-   [ ] Performance remains at 60 FPS.

This runbook provides a clear path to a much-improved visual experience, laying a solid foundation for the subsequent milestones.
