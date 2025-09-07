# Uncan.AI V8 Runbook 2.0: Code Hygiene and Component Scaffolding

## Mission

This runbook addresses the request for a codebase hygiene check. We will reset the current implementation, removing the problematic layout and rendering logic that is causing a cluttered UI. This will establish a clean, stable baseline and scaffold the new modular directory structure, preparing the project for parallel development of its core components.

This is the essential first step before work can begin on the isolated `Filesystem`, `Layout`, `Topology`, and `Heatmap` runbooks.

---


### Turn 2.0.1: Dependency Cleanup (15 minutes)

First, let's ensure our dependencies are clean and correct. We will ensure `pixi.js` is on the correct version and remove the layout libraries we added previously. They will be re-introduced in their own dedicated runbooks.

1.  **Edit `package.json`**:

    ```json
    "dependencies": {
      "react": "^18.2.0",
      "react-dom": "^18.2.0",
      "pixi.js": "^8.12.0",
      "chokidar": "^4.0.0"
    },
    "devDependencies": {
      "@types/node": "^20.12.12",
      ...
    }
    ```

    *Action: Ensure `d3-force`, `d3-hierarchy`, and any related `@types` are **removed** for now. Ensure `pixi.js` is `^8.12.0` or higher.*

2.  **Run Install**:

    ```bash
    npm install
    ```

### Turn 2.0.2: Simplify `heatmap.ts` to a Raw Event Emitter (30 minutes)

We will strip `src/core/heatmap.ts` down to its essential function: watching the filesystem and emitting raw activity events. All layout, decay, and complex state management will be removed.

**File:** `src/core/heatmap.ts`

```typescript
import { watch, FSWatcher } from 'chokidar';
import { EventEmitter } from 'events';

export type FileActivityType = 'add' | 'change' | 'unlink';

export interface FileActivityEvent {
  type: FileActivityType;
  path: string;
}

/**
 * FilesystemMonitor is a simple wrapper around chokidar.
 * Its sole responsibility is to watch a directory and emit raw file activity events.
 * It holds no state about heat, layout, or hierarchy.
 */
export class FilesystemMonitor extends EventEmitter {
  private watcher: FSWatcher;
  private sandboxPath = '/Users/grey/War/projects/uncan/sandbox';

  constructor(rootPath: string = this.sandboxPath) {
    super();

    console.log(`Initializing filesystem monitor for: ${rootPath}`);

    this.watcher = watch(rootPath, {
      persistent: true,
      ignoreInitial: true,
      ignored: /(^|[\])\\..|node_modules|dist/,
      depth: 10, // Limit recursion depth for performance
    });

    this.watcher
      .on('add', (path) => this.emitActivity('add', path))
      .on('change', (path) => this.emitActivity('change', path))
      .on('unlink', (path) => this.emitActivity('unlink', path))
      .on('error', (error) => console.error(`Watcher error: ${error}`))
      .on('ready', () => console.log('Filesystem monitor is ready.'));
  }

  private emitActivity(type: FileActivityType, path: string) {
    const event: FileActivityEvent = { type, path };
    this.emit('activity', event);
  }

  public stop() {
    this.watcher.close();
  }
}
```

### Turn 2.0.3: Delete Obsolete Rendering Logic (10 minutes)

To eliminate the source of the UI clutter, we will delete the old rendering files. They will be replaced by new, modular components in subsequent runbooks.

**Action:** Delete the following files:

*   `src/renderer/heat-layer.ts`
*   `src/renderer/topology-layer.ts`
*   `src/agents/simple-agent.ts` (if it exists)

If the `src/renderer` or `src/agents` directories are now empty, you can remove them as well.

### Turn 2.0.4: Scaffold New Modular Directory Structure (15 minutes)

Let's create a clean, logical home for our new components. This structure separates data processing (`simulation`) from rendering (`view`).

**Action:** Create the following directory structure inside `src/`:

```
src/
├── simulation/       # For data processing, physics, layout
│   ├── files.ts      # Future home of filesystem graph logic
│   └── layout.ts     # Future home of force-directed layout
└── view/             # For PixiJS rendering components
    ├── topology.ts   # Future home of the topology layer
    └── heat.ts       # Future home of the heat layer
```

*You can create these files empty for now. We are just setting up the structure.*

### Turn 2.0.5: Reset `main.tsx` to a Clean Slate (15 minutes)

Finally, we will simplify `src/main.tsx` to be a minimal PixiJS host. This ensures we have a clean, working canvas to which we will add our new modular components one by one.

**File:** `src/main.tsx`

```typescript
import React, { useEffect, useRef } from 'react';
import * as PIXI from 'pixi.js';
import { FilesystemMonitor, FileActivityEvent } from './core/heatmap';

function App() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    // 1. Initialize a clean PixiJS Application
    const app = new PIXI.Application({
      width: window.innerWidth,
      height: window.innerHeight,
      background: 0x10101a, // A dark blue-ish background
      antialias: true,
      resizeTo: window,
    });
    containerRef.current.appendChild(app.view as HTMLCanvasElement);

    // 2. Add a simple status text
    const statusText = new PIXI.Text('Uncan V8 - Awaiting Components', {
      fill: 0x445577,
      fontSize: 18,
      fontFamily: 'monospace',
    });
    statusText.anchor.set(0.5);
    statusText.position.set(app.screen.width / 2, app.screen.height / 2);
    app.stage.addChild(statusText);

    // 3. Initialize the simplified FilesystemMonitor
    const fsMonitor = new FilesystemMonitor();

    // 4. Log file activity to the console (for now)
    fsMonitor.on('activity', (event: FileActivityEvent) => {
      console.log(`File Activity: ${event.type} - ${event.path}`);
      // In the future, this will feed our simulation components
    });

    // Cleanup function
    return () => {
      fsMonitor.stop();
      app.destroy(true, { children: true, texture: true, baseTexture: true });
    };
  }, []);

  return <div ref={containerRef} style={{ width: '100vw', height: '100vh', overflow: 'hidden' }} />;
}

export default App;
```

### Success Criteria

-   [ ] The application runs without errors.
-   [ ] The screen is a solid dark blue-ish color with the text "Uncan V8 - Awaiting Components" in the center.
-   [ ] There are no visual artifacts, no graphs, and no heatmaps.
-   [ ] When you modify a file in the `/Users/grey/War/projects/uncan/sandbox` directory, a `File Activity:` message is logged to the browser's developer console.
-   [ ] The project's file structure now includes the new `src/simulation` and `src/view` directories.

Once you have completed these steps, the codebase will be in a clean, stable state, ready for the parallel implementation of the individual components as outlined in our new strategy. Report back when you have successfully reached this state, and I will provide the first of the new modular runbooks.
