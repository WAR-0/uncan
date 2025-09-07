# Uncan V8 Testing Strategy Guide

## 1. Philosophy: Test in Isolation

Our territory-based development model requires a testing strategy that respects component boundaries. Each component must be verifiable in complete isolation before it is integrated into the main application. This ensures that we can develop components in parallel and that each piece is robust and correct on its own.

This guide outlines the standard procedures for testing components within their respective territories.

## 2. The Test Harness

The primary tool for isolated testing is the **Test Harness**. A test harness is a small, self-contained application whose only job is to instantiate and interact with the component being developed.

-   For **visual components** (anything that renders with PixiJS), the harness is an `.html` file.
-   For **logic-only components** (anything that only processes data), the harness is a `.ts` file designed to be run with `ts-node`.

## 3. Testing Visual Components

This applies to territories like `agent-design`, `topology-render`, and `heat-render`.

### 3.1. The HTML Harness Template

The runbook for each visual component will instruct you to create a test harness file, typically named `src/test-harness.html` or `[component]-showcase.html`. This file should follow this template:

```html
<!DOCTYPE html>
<html>
<head>
  <title>[Component Name] Showcase</title>
  <style>body { margin: 0; background-color: #10101a; }</style>
</head>
<body>
  <!-- Include PixiJS from a CDN to avoid local dependency hassles -->
  <script src="https://pixijs.download/v8.12.0/pixi.js"></script>
  
  <!-- Import your component as a module -->
  <script type="module">
    // 1. Import the component class
    import { [ComponentClass] } from './index.ts';

    // 2. Setup a PixiJS Application
    const app = new PIXI.Application();
    await app.init({ width: 800, height: 600, background: 0x10101a });
    document.body.appendChild(app.view);

    // 3. Create mock data for your component
    const mockData = { /* ... */ };

    // 4. Instantiate your component
    const myComponent = new [ComponentClass](mockData);
    app.stage.addChild(myComponent);

    // 5. (Optional) Add a ticker to test animations
    app.ticker.add(() => {
      myComponent.tick(); // Assuming your component has a tick method
    });

  </script>
</body>
</html>
```

### 3.2. Running the Visual Harness

To view the `.html` harness, you need to serve the component's directory. The recommended way is to use Vite's built-in preview server.

1.  **Add a `preview` script** to the component's `package.json`:

    ```json
    "scripts": {
      "test:visual": "vite preview"
    }
    ```

2.  **Create a minimal `vite.config.ts`** in the component's root:

    ```typescript
    import { defineConfig } from 'vite';
    export default defineConfig({});
    ```

3.  **Run the server**:

    ```bash
    # From the component's territory directory (e.g., worktrees/agent-design)
    npm run test:visual
    ```

    This will start a server and provide a URL (e.g., `http://localhost:4173`) where you can open your `test-harness.html` file.

## 4. Testing Logic-Only Components

This applies to territories like `layout-physics`.

### 4.1. The TypeScript Harness Template

The runbook for a logic component will instruct you to create a `src/test-harness.ts` file.

```typescript
// 1. Import the component class
import { [ComponentClass] } from './index';

console.log('--- [Component Name] Test Harness ---');

// 2. Create Mock Data
const mockNodes = [/* ... */];
const mockLinks = [/* ... */];

// 3. Instantiate the component
const myComponent = new [ComponentClass](mockNodes, mockLinks, { /* options */ });

// 4. Listen for events and log output
myComponent.on('tick', (updatedData) => {
  console.log('Component ticked:', updatedData);
});

myComponent.on('end', (finalData) => {
  console.log('Component finished:', finalData);
});

// 5. (Optional) Stop the component after a timeout
setTimeout(() => myComponent.stop(), 5000);
```

### 4.2. Running the Logic Harness

1.  **Add a `test:logic` script** to the component's `package.json`:

    ```json
    "scripts": {
      "test:logic": "ts-node src/test-harness.ts"
    }
    ```

2.  **Run the test**:

    ```bash
    # From the component's territory directory (e.g., worktrees/layout-physics)
    npm run test:logic
    ```

    The output of your component will be logged directly to your terminal.

## 5. The Goal: Confidence

The purpose of this strategy is to have high confidence in each component's correctness, appearance, and performance *before* it ever touches the `main` branch. A successful test in isolation is a prerequisite for creating an integration runbook.
