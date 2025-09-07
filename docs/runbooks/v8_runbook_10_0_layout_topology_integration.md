# [INTEGRATION] Runbook 10.0: Layout & Topology

## Mission

This is our first integration runbook. The goal is to combine the `layout-physics` and `topology-render` components to create our first dynamic, visible feature: a force-directed graph of a filesystem. This runbook will be executed in the `director` territory, our designated integration environment.

--- 

## Part 1: Preparing the `director` Territory

First, we need to prepare the `director` worktree by pulling in the code from the two feature branches.

**Location:** `worktrees/director`

### Turn 10.0.1: Fetch and Merge Feature Branches

We will merge the completed feature branches into our `dev/director` branch. We use `--no-ff` to create a merge commit, which clearly marks the integration of a feature.

**Action:** Execute the following commands from within the `worktrees/director` directory.

```bash
# Ensure we are on the correct branch
git checkout dev/director

# Pull the latest main to ensure our base is up-to-date
git pull origin main

# Merge the layout physics component
git merge --no-ff feature/layout-physics -m "feat(director): integrate layout-physics component"

# Merge the topology rendering component
git merge --no-ff feature/topology-render -m "feat(director): integrate topology-render component"

# Install dependencies from both branches
npm install
```

### Turn 10.0.2: Verify the Integrated Build

After merging, we must ensure that the combined code still builds correctly.

**Action:**

```bash
# From worktrees/director
npm run build
```

**Success Criterion:** The build must complete with 0 errors.

--- 

## Part 2: Creating the Graph Manager

Now we will create a new manager class that orchestrates the simulation and the renderer.

### Turn 10.0.3: Create the `GraphManager`

This class will be responsible for creating instances of the `LayoutSimulator` and the `TopologyLayer` and connecting them.

**Action:** Create a new file `src/simulation/graph-manager.ts` in the `director` territory.

**File:** `src/simulation/graph-manager.ts`

```typescript
import * as PIXI from 'pixi.js';
import { LayoutSimulator, LayoutNode, LayoutLink } from './layout'; // Assuming layout files are moved to src/simulation/layout.ts
import { TopologyLayer, NodeData, LinkData } from '../view/topology'; // Assuming topology files are moved to src/view/topology.ts

// A simple utility to generate a graph from a file-like structure
function createGraphFromStructure(structure: any, parentPath = '') {
  const nodes: LayoutNode[] = [];
  const links: LayoutLink[] = [];

  function traverse(obj: any, parent: string | null) {
    const id = parent ? `${parent}/${obj.name}` : obj.name;
    nodes.push({ id });

    if (parent) {
      links.push({ source: parent, target: id });
    }

    if (obj.children) {
      obj.children.forEach((child: any) => traverse(child, id));
    }
  }

  traverse(structure, null);
  return { nodes, links };
}

export class GraphManager {
  private simulator: LayoutSimulator;
  public view: TopologyLayer;

  constructor(app: PIXI.Application) {
    // 1. Create Mock Data
    const fileStructure = {
      name: 'root',
      children: [
        { name: 'src', children: [{ name: 'index.ts' }, { name: 'App.tsx' }] },
        { name: 'docs', children: [{ name: 'README.md' }] },
        { name: 'package.json' },
      ],
    };
    const { nodes, links } = createGraphFromStructure(fileStructure);

    // 2. Create the Renderer
    this.view = new TopologyLayer();

    // 3. Create the Simulator
    this.simulator = new LayoutSimulator(nodes, links, {
      width: app.screen.width,
      height: app.screen.height,
    });

    // 4. Connect them: on each tick of the simulation, render the graph
    this.simulator.on('tick', (layoutNodes: LayoutNode[]) => {
      // The simulator only gives us `id`, `x`, and `y`.
      // We need to map this to the data structure the renderer expects.
      const renderNodes: NodeData[] = layoutNodes.map(n => ({ ...n, radius: 5 }));
      const renderLinks: LinkData[] = links.map(l => ({
        source: renderNodes.find(n => n.id === l.source)!,
        target: renderNodes.find(n => n.id === l.target)!,
      }));

      this.view.renderGraph(renderNodes, renderLinks);
    });
  }
}
```

### Turn 10.0.4: Update the Main Application

Finally, we will update the main application entry point to use our new `GraphManager`.

**Action:** Modify `src/main.tsx` in the `director` territory.

```typescript
// src/main.tsx
import React, { useEffect, useRef } from 'react';
import * as PIXI from 'pixi.js';
import { GraphManager } from './simulation/graph-manager';

function App() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const app = new PIXI.Application();
    app.init({ resizeTo: window, background: 0x10101a });
    containerRef.current.appendChild(app.view as HTMLCanvasElement);

    // Create the Graph Manager, which handles everything
    const graphManager = new GraphManager(app);

    // Add its view to the stage
    app.stage.addChild(graphManager.view);

    return () => {
      app.destroy(true, { children: true, texture: true, baseTexture: true });
    };
  }, []);

  return <div ref={containerRef} style={{ width: '100vw', height: '100vh' }} />;
}

export default App;
```

--- 

## Part 3: Final Verification

### Turn 10.0.5: Run the Integrated Application

Now, when you run the application, you should see the combined result of both components.

**Action:**

```bash
# From worktrees/director
npm run dev
```

### Success Criteria

-   [ ] The application runs without errors.
-   [ ] You see a graph of nodes and links on the screen.
-   [ ] The nodes are not static; they are moving and spreading out as the force-directed simulation runs.
-   [ ] The graph eventually settles into a stable, aesthetically pleasing layout.
-   [ ] The `GraphManager` successfully orchestrates the `LayoutSimulator` and the `TopologyLayer`.

This turn represents a major milestone: the first successful integration of two independent components into a single, dynamic feature. This validates our modular, territory-based approach.
