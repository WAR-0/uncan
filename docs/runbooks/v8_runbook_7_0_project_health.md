# [SYSTEM] Runbook 7.0: Project Health & Dependency Synchronization

## Mission

This is a high-priority, project-wide runbook to fix the critical health issues identified in the Director's code review report. The goal is to eliminate all TypeScript compilation errors, synchronize dependencies across all territories, and establish a clean, stable, and compilable baseline for all future development.

**This runbook must be executed on the `main` branch first, and then its changes must be propagated to all other territories.**

--- 

## Part 1: Fix Core Errors in `main` Branch

**Location:** Project Root (`/Users/grey/War/projects/uncan`)
**Branch:** `main`

### Turn 7.0.1: Dependency Synchronization

First, we will update the `package.json` in the `main` branch to include all missing dependencies and correct any version conflicts.

**Action:** Overwrite the existing `package.json` with the following content:

```json
{
  "name": "uncan-v8",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "@react-three/drei": "^10.7.4",
    "@react-three/fiber": "^9.3.0",
    "@types/cors": "^2.8.19",
    "@types/express": "^5.0.3",
    "@types/three": "^0.180.0",
    "chokidar": "^4.0.0",
    "cors": "^2.8.5",
    "express": "^5.1.0",
    "framer-motion": "^12.23.12",
    "lucide-react": "^0.542.0",
    "pixi.js": "^8.12.0",
    "pixi-viewport": "^6.0.3",
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "three": "^0.180.0",
    "uuid": "^12.0.0",
    "ws": "^8.18.3",
    "zod": "^4.1.5",
    "zustand": "^5.0.8"
  },
  "devDependencies": {
    "@types/node": "^20.12.12",
    "@types/react": "^18.2.66",
    "@types/react-dom": "^18.2.22",
    "@vitejs/plugin-react": "^4.2.1",
    "tsx": "^4.20.5",
    "typescript": "^5.2.2",
    "vite": "^5.2.0"
  }
}
```

**Action:** Run `npm install` to apply the changes.

```bash
# From the project root
npm install
```

### Turn 7.0.2: Fix TypeScript Compilation Errors

We will now address the specific TypeScript errors mentioned in the report. These fixes will be applied to the files in the `main` branch.

**1. Fix `src/camera/controller.ts`**

*   **Error:** `TS6133: 'lastMousePos' is declared but its value is never read.`
*   **Action:** This is a warning about an unused variable. For now, we will comment it out to silence the error. A future runbook for the camera controls will address this properly.
*   **File:** `src/camera/controller.ts`

    ```typescript
    // ... inside the RTSController class
    // private lastMousePos: { x: number; y: number } | null = null;
    ```

**2. Fix `src/controls/rts-controller.ts`**

*   **Error:** `TS2339: Property 'id' does not exist on type 'never'.`
*   **Action:** This error suggests that `this.selectionManager.getSelected()` can return an empty array, and accessing the first element is unsafe. We need to add a check.
*   **File:** `src/controls/rts-controller.ts`

    ```typescript
    // Find this line:
    // const agent = this.simulation.getAgent(this.selectionManager.getSelected()[0].id);

    // Replace with:
    const selected = this.selectionManager.getSelected();
    if (selected.length > 0) {
      const agent = this.simulation.getAgent(selected[0].id);
      // ... the rest of the logic that uses the agent
    }
    ```

**3. Fix `src/main.ts`**

*   **Error:** `TS2531: Object is possibly 'null'.` referring to `root.render(...)`
*   **Action:** The `document.getElementById('root')` can return null. We need to add a null check.
*   **File:** `src/main.ts`

    ```typescript
    // Find this line:
    // const root = ReactDOM.createRoot(document.getElementById('root'));

    // Replace with:
    const rootElement = document.getElementById('root');
    if (rootElement) {
      const root = ReactDOM.createRoot(rootElement);
      root.render(
        <React.StrictMode>
          <App />
        </React.StrictMode>
      );
    } else {
      console.error('Root element not found');
    }
    ```

**4. Fix `src/renderer/jellyfish-agent.ts`**

*   **Error:** `TS2345: Argument of type '{...}' is not assignable to parameter of type 'number'.`
*   **Action:** The `lineStyle` method in newer PixiJS versions takes an object instead of separate arguments. The code needs to be updated to the new API.
*   **File:** `src/renderer/jellyfish-agent.ts`

    ```typescript
    // Find this line:
    // this.gfx.lineStyle(this.lineWidth, color, 1, 0.5, true);

    // Replace with:
    this.gfx.lineStyle({ 
      width: this.lineWidth, 
      color: color, 
      alpha: 1, 
      cap: PIXI.LINE_CAP.ROUND, 
      join: PIXI.LINE_JOIN.ROUND 
    });
    ```

### Turn 7.0.3: Verify the Build

After applying the fixes, run the build command in the `main` branch to ensure all compilation errors are resolved.

**Action:**

```bash
# From the project root
npm run build
```

**Success Criterion:** The build must complete with **0 errors**.

--- 

## Part 2: Propagate Fixes to All Territories

Now that `main` is clean, we must update our feature branches to inherit these fixes.

### Turn 7.0.4: Commit the Fixes to `main`

**Action:** Commit the changes to the `main` branch.

```bash
# From the project root
git add .
git commit -m "fix(system): resolve typescript errors and synchronize dependencies"
```

### Turn 7.0.5: Rebase Each Territory Branch

For each territory, we will check out its branch and rebase it on top of the newly fixed `main` branch. This will apply our fixes while preserving the feature work done in the territory.

**Action:** Execute the following commands from the project root for **each** territory branch.

```bash
# Example for agent-design
git checkout feature/agent-design
git rebase main
# You may need to resolve merge conflicts if the same files were edited.
# If conflicts occur, resolve them, then run `git add .` and `git rebase --continue`.

# Repeat for all other feature branches:
git checkout feature/layout-physics
git rebase main

git checkout feature/topology-render
git rebase main

git checkout feature/heat-render
git rebase main

# Finally, return to the main branch
git checkout main
```

### Final Success Criteria

-   [ ] `npm run build` succeeds with 0 errors on the `main` branch.
-   [ ] `npm run build` succeeds with 0 errors on **each** of the feature branches (`feature/agent-design`, `feature/heat-render`, etc.) after the rebase.

Once this runbook is complete, our entire project will be in a healthy, stable, and consistent state, ready for productive development in the next turn.
