# [TOPOLOGY] Runbook 5.0: Static Graph Rendering

## Mission

This runbook covers the creation of the **Topology Rendering** component. The goal is to create a reusable PixiJS component that can render a network of nodes and links from a static, pre-calculated dataset. This component will be responsible for the aesthetic representation of the filesystem graph, including its "gravitational wells" and connections.

This work is to be done in the `topology-render` territory. This component will be pure rendering logic and will have no knowledge of the physics simulation that will eventually drive it.

--- 

### Turn 5.0.1: Territory Setup and Dependencies

Prepare the `topology-render` territory with the necessary dependencies.

**Location:** `worktrees/topology-render`

1.  **Create `package.json`** (if it doesn't exist):

    ```bash
    # Run from worktrees/topology-render directory
    npm init -y
    ```

2.  **Install Dependencies**:

    ```bash
    npm install pixi.js
    npm install -D typescript
    ```

3.  **Create `tsconfig.json`**:

    ```json
    {
      "compilerOptions": {
        "target": "ES2020",
        "module": "ESNext",
        "moduleResolution": "node",
        "strict": true,
        "esModuleInterop": true
      }
    }
    ```

### Turn 5.0.2: Scaffolding the `TopologyLayer`

Create the primary file for our rendering component.

**Action:** Create the file `src/index.ts` in the `topology-render` territory.

```
topology-render/
└── src/
    └── index.ts
```

### Turn 5.0.3: Implementing the `TopologyLayer`

This class will extend `PIXI.Container` and be responsible for drawing the nodes and links.

**File:** `src/index.ts`

```typescript
import * as PIXI from 'pixi.js';

// Define the data structures this component expects
export interface NodeData {
  id: string;
  x: number;
  y: number;
  radius: number;
}

export interface LinkData {
  source: NodeData;
  target: NodeData;
}

export interface TopologyStyleOptions {
  nodeColor?: number;
  linkColor?: number;
  linkWidth?: number;
  nodeBlur?: number;
}

/**
 * Renders a static graph of nodes and links.
 * This component is purely for visual representation.
 */
export class TopologyLayer extends PIXI.Container {
  private linkGraphics: PIXI.Graphics;
  private nodeContainer: PIXI.Container;
  private options: Required<TopologyStyleOptions>;

  constructor(options: TopologyStyleOptions = {}) {
    super();

    this.options = {
      nodeColor: options.nodeColor ?? 0x0088FF,
      linkColor: options.linkColor ?? 0x0088FF,
      linkWidth: options.linkWidth ?? 0.5,
      nodeBlur: options.nodeBlur ?? 4,
    };

    this.linkGraphics = new PIXI.Graphics();
    this.nodeContainer = new PIXI.Container();

    this.addChild(this.linkGraphics, this.nodeContainer);
  }

  public renderGraph(nodes: NodeData[], links: LinkData[]) {
    this.clearGraph();

    // Draw links first, so they are behind nodes
    this.linkGraphics.lineStyle(this.options.linkWidth, this.options.linkColor, 0.4);
    links.forEach(link => {
      this.linkGraphics.moveTo(link.source.x, link.source.y);
      this.linkGraphics.lineTo(link.target.x, link.target.y);
    });

    // Draw nodes
    nodes.forEach(node => {
      const nodeGraphic = new PIXI.Graphics();

      // Draw the "gravitational well" effect
      const levels = 3;
      for (let i = levels; i > 0; i--) {
        const radius = node.radius * (i / levels) * 2;
        const alpha = 0.1 * (1 / i);
        nodeGraphic.beginFill(this.options.nodeColor, alpha * 0.5);
        nodeGraphic.drawCircle(0, 0, radius);
        nodeGraphic.endFill();
      }

      nodeGraphic.filters = [new PIXI.BlurFilter(this.options.nodeBlur)];
      nodeGraphic.position.set(node.x, node.y);
      this.nodeContainer.addChild(nodeGraphic);
    });
  }

  public clearGraph() {
    this.linkGraphics.clear();
    // Remove all children from the container
    while (this.nodeContainer.children.length > 0) {
      this.nodeContainer.removeChildAt(0).destroy();
    }
  }
}
```

### Turn 5.0.4: Creating a Test Harness

We will create a test harness to display our `TopologyLayer` with some sample data.

**Action:** Create a new file `src/test-harness.html`.

**File:** `src/test-harness.html`

```html
<!DOCTYPE html>
<html>
<head>
  <title>TopologyLayer Showcase</title>
  <style>body { margin: 0; background-color: #10101a; }</style>
</head>
<body>
  <script src="https://pixijs.download/v8.12.0/pixi.js"></script>
  <script type="module">
    import { TopologyLayer } from './index.ts';

    const app = new PIXI.Application();
    await app.init({ width: 800, height: 600, background: 0x10101a });
    document.body.appendChild(app.view);

    // --- Test Data ---
    const nodes = [
      { id: 'a', x: 200, y: 300, radius: 20 },
      { id: 'b', x: 400, y: 300, radius: 15 },
      { id: 'c', x: 600, y: 300, radius: 10 },
      { id: 'd', x: 400, y: 150, radius: 12 },
    ];

    const links = [
      { source: nodes[0], target: nodes[1] },
      { source: nodes[1], target: nodes[2] },
      { source: nodes[1], target: nodes[3] },
    ];

    // --- Create and Render Layer ---
    const topologyLayer = new TopologyLayer({
      nodeColor: 0x00ffff, // Use a different color for testing
      linkColor: 0xcccccc,
    });
    app.stage.addChild(topologyLayer);

    topologyLayer.renderGraph(nodes, links);

  </script>
</body>
</html>
```

### Turn 5.0.5: Running the Test Harness

Serve your project directory with a simple HTTP server to view the `test-harness.html` file.

### Success Criteria

-   [ ] The `TopologyLayer` class is created in `src/index.ts`.
-   [ ] When you open `test-harness.html` in a browser, you see a static graph of nodes and links.
-   [ ] Nodes are rendered as blurred, concentric circles, creating a "gravitational well" effect.
-   [ ] Links are rendered as lines connecting the nodes.
-   [ ] The component is self-contained and renders correctly from the provided static data.
