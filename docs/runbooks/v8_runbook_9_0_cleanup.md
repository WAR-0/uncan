# [SYSTEM] Runbook 9.0: Worktree Standardization & Cleanup

## Mission

To ensure a clean and consistent development environment across all component territories. This runbook provides a standardized checklist for removing boilerplate files, organizing the directory structure, and ensuring each territory is as minimal as possible. This cleanup should be applied to every component territory (`agent-design`, `layout-physics`, etc.).

--- 

## The Standard Territory Structure

After this cleanup, every territory should conform to the following minimal structure.

**For Visual Components (e.g., `agent-design`, `topology-render`, `heat-render`):**

```
[territory-name]/
├── src/
│   ├── index.ts          # Main component class export
│   └── test-harness.html # Isolated visual testbed
├── docs/
│   └── runbooks/
│       └── ...
├── package.json
├── tsconfig.json
└── vite.config.ts
```

**For Logic-Only Components (e.g., `layout-physics`):**

```
[territory-name]/
├── src/
│   ├── index.ts          # Main component class export
│   └── test-harness.ts   # Isolated logic testbed
├── docs/
│   └── runbooks/
│       └── ...
├── package.json
└── tsconfig.json
```

--- 

## Cleanup and Refactoring Checklist

This checklist should be executed from within each component territory's root directory (e.g., `cd worktrees/agent-design`).

### ☐ 1. Delete Vite Boilerplate Files

The initial project setup may have included files from the default Vite React template. These should be removed to avoid confusion.

**Action:** Delete the following files and directories if they exist.

```bash
# From within a territory directory
rm -f src/App.css src/index.css src/logo.svg
rm -f src/App.tsx src/main.tsx
rm -rf public/
```

### ☐ 2. Consolidate Source Code

Our component runbooks create the main component logic in `src/index.ts`. Ensure there are no other stray `.ts` or `.tsx` files in the `src` directory, unless they are part of a more complex component structure defined in a later runbook.

**Action:** Move any essential logic from deleted files (like `main.tsx`) into `src/index.ts` or the `test-harness` file as appropriate. For our current set of runbooks, all component logic should reside in `src/index.ts`.

### ☐ 3. Standardize `package.json` Scripts

Ensure the `scripts` section of each territory's `package.json` is minimal and consistent.

**Action:** Modify the `scripts` section of the `package.json` in each territory.

**For Visual Components:**
```json
"scripts": {
  "test:visual": "vite preview --outDir . --open src/test-harness.html",
  "build": "tsc"
}
```

**For Logic-Only Components:**
```json
"scripts": {
  "test:logic": "ts-node src/test-harness.ts",
  "build": "tsc"
}
```

*Note: The `vite preview` command is slightly adjusted to serve from the root of the territory and directly open the harness file, simplifying the testing process.*

### ☐ 4. Create a Minimal `vite.config.ts` (for Visual Components)

Visual component territories need a `vite.config.ts` to run the visual test harness. Logic-only territories do not.

**Action:** Ensure a minimal `vite.config.ts` exists in the root of each visual component's territory.

```typescript
// worktrees/[visual-territory]/vite.config.ts
import { defineConfig } from 'vite';

// This minimal config is sufficient to run the preview server for the test harness.
export default defineConfig({});
```

### ☐ 5. Verify the Cleanup

After performing these steps, the territory should be clean and the test harness should still be runnable.

**Action:** Run the appropriate test command from within the territory to confirm everything works.

```bash
# For a visual component
npm run test:visual

# For a logic component
npm run test:logic
```

--- 

## Execution Plan

This runbook should be applied to the following territories:

-   [ ] `worktrees/agent-design`
-   [ ] `worktrees/layout-physics`
-   [ ] `worktrees/topology-render`
-   [ ] `worktrees/heat-render`

Once this cleanup is complete for all territories, our development environment will be exceptionally clean and easy to navigate. This sets us up for success in the next turn of development.
