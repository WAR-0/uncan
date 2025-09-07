# [SYSTEM] Runbook 7.1: Project Health & Corrected Git Workflow

## Mission

This is a high-priority, project-wide runbook to fix the critical health issues identified in the Director's code review report. It corrects and supersedes Runbook 7.0. The goal is to fix all compilation errors, synchronize dependencies, and establish the **correct, Orchestrator-led Git workflow** for integrating changes from territories.

--- 

## Part 1: Fix Core Errors in `main` Branch (Implementer Task)

**Location:** Project Root (`/Users/grey/War/projects/uncan`)
**Branch:** `main`

This part of the runbook is to be executed by the **Implementer** (the user) as it involves direct modification of the core project files.

### Turn 7.1.1: Dependency Synchronization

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

### Turn 7.1.2: Fix TypeScript Compilation Errors

Apply the following fixes to the files in the `main` branch.

1.  **File:** `src/camera/controller.ts` (Comment out `lastMousePos`)
    ```typescript
    // private lastMousePos: { x: number; y: number } | null = null;
    ```

2.  **File:** `src/controls/rts-controller.ts` (Add a check for `selected`)
    ```typescript
    const selected = this.selectionManager.getSelected();
    if (selected.length > 0) {
      const agent = this.simulation.getAgent(selected[0].id);
      // ... existing logic
    }
    ```

3.  **File:** `src/main.ts` (Add a null check for `rootElement`)
    ```typescript
    const rootElement = document.getElementById('root');
    if (rootElement) {
      const root = ReactDOM.createRoot(rootElement);
      root.render(/*...*/);
    }
    ```

4.  **File:** `src/renderer/jellyfish-agent.ts` (Update `lineStyle` to use the object API)
    ```typescript
    this.gfx.lineStyle({ width: this.lineWidth, color: color, alpha: 1, cap: PIXI.LINE_CAP.ROUND, join: PIXI.LINE_JOIN.ROUND });
    ```

### Turn 7.1.3: Verify and Commit

1.  **Verify Build:** Run `npm run build` and ensure it completes with 0 errors.
2.  **Commit Changes:**
    ```bash
    git add .
git commit -m "fix(system): resolve all TS errors and sync dependencies in main"
    ```

--- 

## Part 2: Orchestrator's Git Workflow for Integration

This part of the runbook is to be executed by the **Orchestrator** (Gemini) to properly review and integrate a feature branch.

### Turn 7.1.4: Fetch and Rebase Feature Branch

**Location:** `worktrees/director`

**Action:** The Orchestrator will execute the following commands.

```bash
# Fetch the latest state of all branches
git fetch --all

# Checkout the feature branch to be reviewed
git checkout feature/heat-render

# Rebase the feature branch on top of the clean main branch
git rebase main
```

### Turn 7.1.5: Verify Feature Branch Health

**Location:** `worktrees/director`

**Action:** After the rebase, the Orchestrator will verify that the feature branch is now healthy.

```bash
# Install dependencies in the worktree
npm install

# Run the build to check for errors
npm run build
```

### Turn 7.1.6: Report and Plan Next Steps

**Action:** The Orchestrator will now be in a position to properly assess the `heat-render` component, as it will be in a compilable state. The Orchestrator will then:

1.  Review the actual logic of the `HeatLayer` component.
2.  Update the `code-review-report.md` with the new status.
3.  Create the next runbook, which will focus on integrating the now-healthy `HeatLayer` component into the main application (e.g., connecting it to a data source and the main render loop).

### Final Success Criteria

-   [ ] The `main` branch is clean and builds successfully.
-   [ ] The Orchestrator can successfully check out and rebase a feature branch in the `director` territory.
-   [ ] The rebased feature branch also builds successfully, making it ready for a proper code review.
