# [LAYOUT] Runbook 4.0: Force-Directed Physics

## Mission

This runbook details the creation of the **Layout Physics** component. The goal is to create a self-contained, CPU-based force-directed layout simulation using `d3-force`. This component will be responsible for taking a graph of nodes and links and calculating their positions over time.

This work is to be done in the `layout-physics` territory and must be completely isolated from rendering and filesystem logic.

--- 

### Turn 4.0.1: Territory Setup and Dependencies

First, prepare the `layout-physics` territory with the necessary dependencies.

**Location:** `worktrees/layout-physics`

1.  **Create `package.json`** (if it doesn't exist):

    ```bash
    # Run from worktrees/layout-physics directory
    npm init -y
    ```

2.  **Install Dependencies**:

    ```bash
    npm install d3-force
    npm install -D @types/d3-force typescript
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

### Turn 4.0.2: Scaffolding the `LayoutSimulator`

Create the primary file for our simulator.

**Action:** Create the file `src/index.ts` in the `layout-physics` territory.

```
layout-physics/
└── src/
    └── index.ts
```

### Turn 4.0.3: Implementing the `LayoutSimulator`

We will now implement the core logic for the force-directed simulation.

**File:** `src/index.ts`

```typescript
import { 
  forceSimulation, 
  forceLink, 
  forceManyBody, 
  forceCenter, 
  Simulation
} from 'd3-force';
import { EventEmitter } from 'events';

// Define the structure of our nodes and links
export interface LayoutNode {
  id: string;
  x?: number;
  y?: number;
}

export interface LayoutLink {
  source: string;
  target: string;
}

export interface LayoutSimulatorOptions {
  width: number;
  height: number;
  chargeStrength?: number;
  linkDistance?: number;
}

/**
 * Manages a D3 force-directed graph simulation.
 * It takes nodes and links, and emits 'tick' events with updated node positions.
 * This class is pure logic and has no knowledge of rendering.
 */
export class LayoutSimulator extends EventEmitter {
  private simulation: Simulation<LayoutNode, LayoutLink>;
  private nodes: LayoutNode[];

  constructor(nodes: LayoutNode[], links: LayoutLink[], options: LayoutSimulatorOptions) {
    super();
    this.nodes = nodes;

    this.simulation = forceSimulation(this.nodes)
      .force('link', forceLink(links).id((d: any) => d.id)
        .distance(options.linkDistance ?? 30)
        .strength(0.6))
      .force('charge', forceManyBody().strength(options.chargeStrength ?? -100))
      .force('center', forceCenter(options.width / 2, options.height / 2))
      .on('tick', () => {
        this.emit('tick', this.nodes);
      })
      .on('end', () => {
        console.log('Simulation ended.');
        this.emit('end', this.nodes);
      });
  }

  public stop() {
    this.simulation.stop();
  }
}
```

### Turn 4.0.4: Creating a Test Harness

To test our simulator in isolation, we will create a test harness that runs it with mock data and logs the results to the console.

**Action:** Create a new file `src/test-harness.ts`.

**File:** `src/test-harness.ts`

```typescript
import { LayoutSimulator, LayoutNode, LayoutLink } from './index';

console.log('--- Layout Simulator Test Harness ---');

// 1. Create Mock Data
const nodes: LayoutNode[] = [
  { id: 'root' },
  { id: 'child1' },
  { id: 'child2' },
  { id: 'child3' },
  { id: 'grandchild1A' },
  { id: 'grandchild1B' },
];

const links: LayoutLink[] = [
  { source: 'root', target: 'child1' },
  { source: 'root', target: 'child2' },
  { source: 'root', target: 'child3' },
  { source: 'child1', target: 'grandchild1A' },
  { source: 'child1', target: 'grandchild1B' },
];

// 2. Setup Simulation Options
const options = {
  width: 800,
  height: 600,
};

// 3. Create and Run the Simulator
const simulator = new LayoutSimulator(nodes, links, options);

console.log('Starting simulation...');

let tickCount = 0;

simulator.on('tick', (updatedNodes: LayoutNode[]) => {
  tickCount++;
  if (tickCount % 20 === 0) { // Log every 20 ticks to avoid spamming
    console.log(`Tick ${tickCount}:`);
    updatedNodes.forEach(node => {
      console.log(`  Node ${node.id}: x=${node.x?.toFixed(2)}, y=${node.y?.toFixed(2)}`);
    });
  }
});

simulator.on('end', (finalNodes: LayoutNode[]) => {
  console.log('--- Simulation Final Positions ---');
  finalNodes.forEach(node => {
      console.log(`  Node ${node.id}: x=${node.x?.toFixed(2)}, y=${node.y?.toFixed(2)}`);
    });
});

// The simulation runs automatically. To stop it after a while:
setTimeout(() => {
  console.log('Stopping simulation after 5 seconds.');
  simulator.stop();
}, 5000);

```

### Turn 4.0.5: Running the Test Harness

Finally, compile and run the test harness using `ts-node` or by compiling with `tsc` and running with `node`.

1.  **Install `ts-node`** (if you don't have it):

    ```bash
    npm install -g ts-node
    ```

2.  **Run the harness**:

    ```bash
    # From worktrees/layout-physics directory
    ts-node src/test-harness.ts
    ```

### Success Criteria

-   [ ] The `LayoutSimulator` class is created in `src/index.ts`.
-   [ ] The test harness runs without errors.
-   [ ] You see console output showing the `x` and `y` coordinates of the nodes being updated every 20 ticks.
-   [ ] After 5 seconds, the simulation stops, and the final node positions are logged to the console.
-   [ ] The component remains entirely self-contained, with no rendering or filesystem dependencies.

Once this component is validated, we will have a pure, reusable physics simulation for our UI layout, ready to be integrated with our other visual components in the future.
