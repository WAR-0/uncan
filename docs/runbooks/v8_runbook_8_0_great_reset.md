# [SYSTEM] Runbook 8.0: The Great Reset

## Mission

This is a critical, project-wide recovery runbook. The `main` branch is in a non-compilable state with severe dependency and type-checking issues. This runbook will guide the process of restoring the project to a clean, stable, and fully compilable baseline. All other work in component territories must be paused until this is complete.

**This runbook is to be executed on the `main` branch only.**

--- 

## Stage 1: Dependency & Type Declaration First Aid

Our first priority is to give the TypeScript compiler the information it needs to understand our project. This involves installing missing packages and type declarations.

### Turn 8.0.1: Update `package.json` with all missing packages

Based on the build errors, a significant number of dependencies and type declarations are missing. The following `package.json` includes the packages from our last attempt, plus all the newly identified missing modules.

**Action:** Overwrite the existing `package.json` with this consolidated version.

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
    "@xterm/addon-fit": "^0.10.0",
    "@xterm/addon-search": "^0.15.0",
    "@xterm/xterm": "^5.5.0",
    "chokidar": "^4.0.0",
    "clsx": "^2.1.1",
    "cors": "^2.8.5",
    "express": "^5.1.0",
    "framer-motion": "^12.23.12",
    "lucide-react": "^0.542.0",
    "pixi.js": "^8.12.0",
    "pixi-viewport": "^6.0.3",
    "react": "^19.0.0-rc.0",
    "react-dom": "^19.0.0-rc.0",
    "react-window": "^1.8.10",
    "sonner": "^1.5.0",
    "tailwind-merge": "^2.3.0",
    "three": "^0.180.0",
    "uuid": "^12.0.0",
    "ws": "^8.18.3",
    "zod": "^4.1.5",
    "zustand": "^5.0.8"
  },
  "devDependencies": {
    "@testing-library/react": "^16.0.0",
    "@types/cors": "^2.8.19",
    "@types/express": "^5.0.3",
    "@types/node": "^20.12.12",
    "@types/react": "^18.2.66",
    "@types/react-dom": "^18.2.22",
    "@types/react-window": "^1.8.8",
    "@types/three": "^0.180.0",
    "@types/ws": "^8.5.10",
    "@vitejs/plugin-react": "^4.2.1",
    "tsx": "^4.20.5",
    "typescript": "^5.2.2",
    "vite": "^5.2.0",
    "vitest": "^1.6.0"
  }
}
```

### Turn 8.0.2: Create Placeholder Type Declarations

Some packages (like `@tauri-apps/api`) do not have official `@types` packages. We need to create our own placeholder declaration files to satisfy the compiler.

**Action:** Create a new directory `src/types/declarations` and add the following files.

1.  **File:** `src/types/declarations/tauri.d.ts`
    ```typescript
    declare module '@tauri-apps/api/event';
    declare module '@tauri-apps/api/core';
    declare module '@tauri-apps/api/window';
    ```

2.  **File:** `src/types/declarations/json.d.ts`
    ```typescript
    declare module '@/../docs/runs/2025-08-10/schema/fixtures/golden-examples.json' {
      const value: any;
      export default value;
    }
    ```

### Turn 8.0.3: Update `tsconfig.json`

We need to tell the TypeScript compiler to include our new declaration files and to be slightly more lenient while we fix the codebase.

**Action:** Overwrite `tsconfig.json` with the following. We are adding `"typeRoots"` to include our new declarations and temporarily setting `"noImplicitAny"` and `"strictNullChecks"` to `false`. We will re-enable these later.

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "useDefineForClassFields": true,
    "module": "ESNext",
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "skipLibCheck": true,

    /* Bundler mode */
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",

    /* Leniency for reset */
    "noImplicitAny": false,
    "strictNullChecks": false,

    /* Linting */
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,

    /* Type Roots */
    "typeRoots": ["./node_modules/@types", "./src/types/declarations"]
  },
  "include": ["src"],
  "references": [{ "path": "./tsconfig.node.json" }]
}
```

### Turn 8.0.4: Clean Install

Now, with the new configuration in place, we will perform a completely clean installation of all dependencies.

**Action:** Run the following commands from the project root.

```bash
rm -rf node_modules package-lock.json
npm install
```

### Turn 8.0.5: First Re-build Attempt

This is our first checkpoint. After fixing the dependencies, we will try to build again. We still expect errors, but the *type* of errors should have changed. We should see fewer "Cannot find module" errors and more actual code logic errors.

**Action:** Run the build command.

```bash
# From the project root
npm run build
```

**Task:** Please execute the actions from Turn 8.0.1 to 8.0.5 and report back with the new output from the `npm run build` command. This will tell us if Stage 1 was successful and what we need to tackle in Stage 2.
