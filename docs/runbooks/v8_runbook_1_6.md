# Uncan.AI V8 Runbook 1.6: Topographical Force-Directed Layout

## Mission

This runbook corrects the course from 1.5. We are abandoning the generic treemap in favor of a **force-directed layout**, which is far more aligned with the project's core vision of a physics-governed universe. This will create the novel, organic, and topographical visualization of the filesystem we are aiming for.

## Milestone 1.6: The Living Topography

### Turn 1.6.1: Update Dependencies (15 minutes)

We will add `d3-force` to our project.

1.  **Modify `package.json`:**

    If you added `d3-hierarchy` in the previous runbook, replace it with `d3-force`. If not, just add `d3-force`.

    ```json
    "dependencies": {
      "pixi.js": "^8.12.0",
      "d3-force": "^3.0.0",
      "chokidar": "^4.0.0",
      "react": "^18.2.0",
      "react-dom": "^18.2.0"
    },
    "devDependencies": {
      "@types/d3-force": "^3.0.9",
      ...
    }
    ```

2.  **Install the new dependencies:**

    ```bash
    npm install
    ```

### Turn 1.6.2: Create the Force Layout Simulator (2 hours)

Create a new file `src/physics/cpu/force-layout.ts`. This will manage the physics simulation for the layout.

**File:** `src/physics/cpu/force-layout.ts`

```typescript
import { forceSimulation, forceLink, forceManyBody, forceCenter, Simulation, HierarchyNode } from 'd3-force';
import { EventEmitter } from 'events';

export interface Node {
  id: string;
  path: string;
  radius: number;
  x?: number;
  y?: number;
}

export interface Link {
  source: string;
  target: string;
}

export class ForceLayout extends EventEmitter {
  private simulation: Simulation<Node, Link>;

  constructor(nodes: Node[], links: Link[], width: number, height: number) {
    super();

    this.simulation = forceSimulation(nodes)
      .force('link', forceLink(links).id((d: any) => d.id).distance(20).strength(0.5))
      .force('charge', forceManyBody().strength(-150))
      .force('center', forceCenter(width / 2, height / 2));

    this.simulation.on('tick', () => {
      this.emit('tick', this.simulation.nodes());
    });
  }

  public updateNodes(nodes: Node[]) {
    this.simulation.nodes(nodes);
    this.simulation.alpha(1).restart();
  }
}

```

### Turn 1.6.3: Simplify `heatmap.ts` and Prepare Data for the Simulation (1 hour)

`FilesystemHeatmap` will no longer calculate layout. It will only be responsible for building the file hierarchy and emitting the data for the force simulation.

**File:** `src/core/heatmap.ts`

```typescript
import { watch, FSWatcher } from 'chokidar';
import { EventEmitter } from 'events';
import * as fs from 'fs';
import * as path from 'path';
import { Node, Link } from '../physics/cpu/force-layout';

export interface HeatPoint {
  path: string;
  intensity: number;
}

export class FilesystemHeatmap extends EventEmitter {
  private heat = new Map<string, HeatPoint>();
  private watcher: FSWatcher;
  private decayRate = 0.95;
  private sandboxPath = '/Users/grey/War/projects/uncan/sandbox';

  constructor(rootPath: string = this.sandboxPath) {
    super();

    this.watcher = watch(rootPath, {
      persistent: true,
      ignoreInitial: true,
      ignored: /(^|[\]\/])\. |node_modules/, // Corrected: escaped backslash for regex
    });

    this.watcher
      .on('add', (p) => this.addHeat(p, 0.5))
      .on('change', (p) => this.addHeat(p, 1.0))
      .on('unlink', (p) => this.removeHeat(p));

    setInterval(() => this.decay(), 100);
    this.buildAndEmitGraph();
  }

  private addHeat(filePath: string, intensity: number) {
    this.heat.set(filePath, { path: filePath, intensity });
    this.emit('heat', Array.from(this.heat.values()));
  }

  private removeHeat(filePath: string) {
    this.heat.delete(filePath);
    this.buildAndEmitGraph();
  }

  private decay() {
    this.heat.forEach((point, path) => {
      point.intensity *= this.decayRate;
      if (point.intensity < 0.01) {
        this.heat.delete(path);
      }
    });
    this.emit('heat', Array.from(this.heat.values()));
  }

  public buildAndEmitGraph() {
    const nodes: Node[] = [];
    const links: Link[] = [];
    this.buildGraph(this.sandboxPath, nodes, links);
    this.emit('graph', { nodes, links });
  }

  private buildGraph(filePath: string, nodes: Node[], links: Link[], parent?: Node) {
    const stats = fs.statSync(filePath);
    const radius = Math.log(stats.size + 1) + 1;
    const node: Node = { id: filePath, path: filePath, radius };
    nodes.push(node);

    if (parent) {
      links.push({ source: parent.id, target: node.id });
    }

    if (stats.isDirectory()) {
      fs.readdirSync(filePath).forEach(child => {
        const childPath = path.join(filePath, child);
        if (!/node_modules|\.git/.test(childPath)) { // Corrected: escaped backslash for regex
            this.buildGraph(childPath, nodes, links, node);
        }
      });
    }
  }
}
```

### Turn 1.6.4: Update Rendering Layers (2 hours)

Update `TopologyLayer` and `HeatmapLayer` to use the new force-directed layout data.

**File:** `src/renderer/topology-layer.ts`

```typescript
import * as PIXI from 'pixi.js';
import { Node, Link } from '../physics/cpu/force-layout';

export class TopologyLayer extends PIXI.Container {
  private linkGraphics = new PIXI.Graphics();
  private nodeSprites = new Map<string, PIXI.Graphics>();

  constructor() {
    super();
    this.addChild(this.linkGraphics);
  }

  public update(nodes: Node[], links: Link[]) {
    this.linkGraphics.clear();
    this.linkGraphics.lineStyle(0.5, 0x888888, 0.5);
    links.forEach(link => {
      const source = link.source as any as Node;
      const target = link.target as any as Node;
      if (source.x !== undefined && target.x !== undefined) {
        this.linkGraphics.moveTo(source.x, source.y);
        this.linkGraphics.lineTo(target.x, target.y);
      }
    });

    nodes.forEach(node => {
      let sprite = this.nodeSprites.get(node.id);
      if (!sprite) {
        sprite = new PIXI.Graphics();
        sprite.beginFill(0x0044AA, 0.5);
        sprite.drawCircle(0, 0, node.radius);
        sprite.endFill();
        this.nodeSprites.set(node.id, sprite);
        this.addChild(sprite);
      }
      sprite.x = node.x;
      sprite.y = node.y;
    });
  }
}
```

**File:** `src/renderer/heat-layer.ts`

```typescript
import * as PIXI from 'pixi.js';
import { Node } from '../physics/cpu/force-layout';
import { HeatPoint } from '../core/heatmap';

export class HeatmapLayer extends PIXI.Container {
  private heatSprites = new Map<string, PIXI.Graphics>();

  public updateNodePositions(nodes: Node[]) {
    nodes.forEach(node => {
      let sprite = this.heatSprites.get(node.id);
      if (!sprite) {
        sprite = new PIXI.Graphics();
        this.heatSprites.set(node.id, sprite);
        this.addChild(sprite);
      }
      sprite.x = node.x;
      sprite.y = node.y;
    });
  }

  public updateHeat(heatPoints: HeatPoint[]) {
    this.heatSprites.forEach(sprite => sprite.clear());

    heatPoints.forEach(point => {
      const sprite = this.heatSprites.get(point.path);
      if (sprite) {
        const color = this.intensityToColor(point.intensity);
        const radius = 10 + point.intensity * 20;
        sprite.beginFill(color, 0.8);
        sprite.drawCircle(0, 0, radius);
        sprite.endFill();
      }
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

### Turn 1.6.5: Orchestrate in `main.tsx` (1 hour)

Finally, tie everything together in `src/main.tsx`.

**File:** `src/main.tsx`

```typescript
import React, { useEffect, useRef } from 'react';
import * as PIXI from 'pixi.js';
import { FilesystemHeatmap, HeatPoint } from './core/heatmap';
import { TopologyLayer } from './renderer/topology-layer';
import { HeatmapLayer } from './renderer/heat-layer';
import { ForceLayout, Node, Link } from './physics/cpu/force-layout';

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

    const topologyLayer = new TopologyLayer();
    const heatLayer = new HeatmapLayer();
    app.stage.addChild(topologyLayer);
    app.stage.addChild(heatLayer);

    let forceLayout: ForceLayout;

    const heatmap = new FilesystemHeatmap('/Users/grey/War/projects/uncan/sandbox');

    heatmap.on('graph', ({ nodes, links }: { nodes: Node[], links: Link[] }) => {
      if (!forceLayout) {
        forceLayout = new ForceLayout(nodes, links, window.innerWidth, window.innerHeight);
        forceLayout.on('tick', (tickedNodes: Node[]) => {
          topologyLayer.update(tickedNodes, links);
          heatLayer.updateNodePositions(tickedNodes);
        });
      } else {
        forceLayout.updateNodes(nodes);
      }
    });

    heatmap.on('heat', (heatPoints: HeatPoint[]) => {
      heatLayer.updateHeat(heatPoints);
    });

    return () => {
      app.destroy(true, { children: true, texture: true, baseTexture: true });
    };
  }, []);

  return <div ref={containerRef} style={{ width: '100vw', height: '100vh' }} />;
}

export default App;

```

### Success Criteria

-   [ ] The filesystem is now rendered as a dynamic, force-directed graph.
-   [ ] Files and directories (nodes) are connected by lines (links), representing the hierarchy.
-   [ ] Nodes spread out to avoid overlapping, creating an organic, topographical map.
-   [ ] When a file is modified, a heat effect appears on the corresponding node.
-   [ ] The entire graph gently moves and settles as the simulation runs.
-   [ ] Performance remains at 60 FPS.

This runbook gets us back on track to fulfilling the core vision of Uncan.AI. The result will be a truly novel and engaging interface for interacting with code. I look forward to seeing the results.
