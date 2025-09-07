# [HEAT] Runbook 6.0: Heat Overlay Rendering

## Mission

This runbook focuses on creating the **Heat Rendering** component. The goal is to build a self-contained PixiJS layer that can render "heat" effects at given coordinates. This component will be responsible for the visual representation of file activity, translating an intensity value into a glowing, colored graphic.

This work is to be done in the `heat-render` territory and will be developed in isolation from any physics or topology logic.

--- 

### Turn 6.0.1: Territory Setup and Dependencies

Prepare the `heat-render` territory with the necessary dependencies.

**Location:** `worktrees/heat-render`

1.  **Create `package.json`** (if it doesn't exist):

    ```bash
    # Run from worktrees/heat-render directory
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

### Turn 6.0.2: Scaffolding the `HeatLayer`

Create the primary file for our rendering component.

**Action:** Create the file `src/index.ts` in the `heat-render` territory.

```
heat-render/
└── src/
    └── index.ts
```

### Turn 6.0.3: Implementing the `HeatLayer`

This class will extend `PIXI.Container` and be responsible for drawing the heat glows.

**File:** `src/index.ts`

```typescript
import * as PIXI from 'pixi.js';

// Define the data structure this component expects
export interface HeatPoint {
  id: string; // A unique identifier for the point
  x: number;
  y: number;
  intensity: number; // A value from 0.0 to 1.0
}

/**
 * Renders heat effects at given locations.
 * This component is purely for visual representation.
 */
export class HeatLayer extends PIXI.Container {
  private heatSprites = new Map<string, PIXI.Graphics>();

  /**
   * Updates the heat display based on a new set of points.
   * It intelligently creates, removes, or updates sprites as needed.
   */
  public update(points: HeatPoint[]) {
    const activeIds = new Set(points.map(p => p.id));

    // Remove sprites that are no longer active
    this.heatSprites.forEach((sprite, id) => {
      if (!activeIds.has(id)) {
        sprite.destroy();
        this.heatSprites.delete(id);
      }
    });

    // Create or update sprites
    points.forEach(point => {
      let sprite = this.heatSprites.get(point.id);

      if (!sprite) {
        sprite = new PIXI.Graphics();
        this.heatSprites.set(point.id, sprite);
        this.addChild(sprite);
      }

      this.drawHeat(sprite, point);
    });
  }

  private drawHeat(sprite: PIXI.Graphics, point: HeatPoint) {
    sprite.clear();

    if (point.intensity <= 0.01) {
      return; // Don't draw if intensity is negligible
    }

    const radius = 5 + point.intensity * 25;
    const color = this.intensityToColor(point.intensity);

    sprite.beginFill(color, 0.7);
    sprite.drawCircle(0, 0, radius);
    sprite.endFill();

    sprite.filters = [new PIXI.BlurFilter(radius * 0.8)];
    sprite.position.set(point.x, point.y);
    sprite.alpha = point.intensity;
  }

  private intensityToColor(intensity: number): number {
    if (intensity < 0.33) return 0x550000; // Deep red
    if (intensity < 0.66) return 0xFF4400; // Orange
    if (intensity < 0.90) return 0xFFFF00; // Yellow
    return 0xFFFFFF; // White hot
  }
}
```

### Turn 6.0.4: Creating a Test Harness

We will create a test harness to display our `HeatLayer` and test its behavior.

**Action:** Create a new file `src/test-harness.html`.

**File:** `src/test-harness.html`

```html
<!DOCTYPE html>
<html>
<head>
  <title>HeatLayer Showcase</title>
  <style>body { margin: 0; background-color: #10101a; }</style>
</head>
<body>
  <script src="https://pixijs.download/v8.12.0/pixi.js"></script>
  <script type="module">
    import { HeatLayer } from './index.ts';

    const app = new PIXI.Application();
    await app.init({ width: 800, height: 600, background: 0x10101a });
    document.body.appendChild(app.view);

    // --- Test Data ---
    const heatPoints = [
      { id: 'a', x: 150, y: 300, intensity: 0.95 },
      { id: 'b', x: 400, y: 200, intensity: 0.5 },
      { id: 'c', x: 650, y: 400, intensity: 0.2 },
    ];

    // --- Create and Render Layer ---
    const heatLayer = new HeatLayer();
    app.stage.addChild(heatLayer);

    // Initial render
    heatLayer.update(heatPoints);

    // --- Animate the heat decay ---
    app.ticker.add(() => {
      let hasChanges = false;
      heatPoints.forEach(p => {
        p.intensity *= 0.99; // Simulate decay
        if (p.intensity > 0.01) hasChanges = true;
      });

      if (hasChanges) {
        heatLayer.update(heatPoints);
      } else {
        // Reset for continuous demo
        heatPoints.forEach(p => p.intensity = Math.random());
      }
    });

  </script>
</body>
</html>
```

### Turn 6.0.5: Running the Test Harness

Serve your project directory with a simple HTTP server to view the `test-harness.html` file.

### Success Criteria

-   [ ] The `HeatLayer` class is created in `src/index.ts`.
-   [ ] When you open `test-harness.html`, you see three glowing heat points of different sizes and colors.
-   [ ] The heat points smoothly fade over time as their intensity decreases.
-   [ ] Once faded, the heat points reappear with new random intensities, demonstrating the update loop.
-   [ ] The component is self-contained and renders correctly from the provided static data.
