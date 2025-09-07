# Uncan.AI V8 Runbook 2.1: Stylized Agent Representation

## Mission

This runbook focuses exclusively on creating a visually appealing, extensible, and stylized agent representation. The agent is the primary actor in the Uncan universe, and its design must be both iconic and informative. We will build the agent component in isolation, perfecting its look and feel before integrating it into the larger simulation.

This work can be done in parallel with other runbooks, in its own worktree or test file.

--- 

### Turn 2.1.1: Scaffolding the Agent Component

First, let's create a dedicated file for our new `Agent` class within the `view` module.

**Action:** Create the file `src/view/agent.ts`.

```
src/
└── view/
    └── agent.ts      # New file for our agent component
```

### Turn 2.1.2: Designing the `Agent` Class

We will design the `Agent` class to be a self-contained `PIXI.Container` with methods for updating its state and appearance.

**File:** `src/view/agent.ts`

```typescript
import * as PIXI from 'pixi.js';

export type AgentState = 'idle' | 'active' | 'error';

export interface AgentOptions {
  initialState?: AgentState;
  size?: number;
  baseColor?: number;
}

/**
 * Represents a single agent in the Uncan universe.
 * This class is responsible for its own visual representation and state.
 */
export class Agent extends PIXI.Container {
  private currentState: AgentState;
  private size: number;
  private baseColor: number;

  private body: PIXI.Graphics;
  private thruster: PIXI.Graphics;
  private aura: PIXI.Graphics;

  constructor(options: AgentOptions = {}) {
    super();

    this.currentState = options.initialState ?? 'idle';
    this.size = options.size ?? 10;
    this.baseColor = options.baseColor ?? 0x00ff00; // Default to green

    this.aura = new PIXI.Graphics();
    this.body = new PIXI.Graphics();
    this.thruster = new PIXI.Graphics();

    this.addChild(this.aura, this.body, this.thruster);

    this.draw();
    this.setState(this.currentState);
  }

  /**
   * Draws the agent's geometry.
   */
  private draw() {
    const bodyPath = [
      -this.size, -this.size * 0.5,
      this.size, 0,
      -this.size, this.size * 0.5,
    ];

    this.body.clear();
    this.body.beginFill(this.baseColor);
    this.body.drawPolygon(bodyPath);
    this.body.endFill();

    this.thruster.clear();
    this.thruster.beginFill(0xffffff, 0.8);
    this.thruster.drawRect(-this.size * 1.2, -this.size * 0.2, this.size * 0.4, this.size * 0.4);
    this.thruster.endFill();
  }

  /**
   * Sets the agent's state and updates its visual appearance accordingly.
   */
  public setState(newState: AgentState) {
    this.currentState = newState;

    this.aura.clear();
    let auraColor = 0x000000;
    let auraSize = 0;

    switch (this.currentState) {
      case 'active':
        auraColor = 0x00ffff; // Cyan aura for active state
        auraSize = this.size * 2.5;
        break;
      case 'error':
        auraColor = 0xff0000; // Red aura for error state
        auraSize = this.size * 3;
        break;
      case 'idle':
      default:
        auraColor = this.baseColor;
        auraSize = this.size * 2;
        break;
    }

    this.aura.beginFill(auraColor, 0.2);
    this.aura.drawCircle(0, 0, auraSize);
    this.aura.endFill();
    this.aura.filters = [new PIXI.BlurFilter(auraSize * 0.5)];
  }

  /**
   * Animate the agent on each frame.
   */
  public tick(delta: number) {
    // Subtle idle animation
    this.body.rotation = Math.sin(Date.now() * 0.001) * 0.05;

    // Thruster animation for active state
    if (this.currentState === 'active') {
      this.thruster.scale.x = 1 + Math.sin(Date.now() * 0.005) * 0.2;
      this.thruster.alpha = 0.8 + Math.sin(Date.now() * 0.005) * 0.2;
    }
  }
}
```

### Turn 2.1.3: Creating an Agent Showcase

To test and refine the agent's appearance in isolation, you can create a temporary test file or use a tool like Storybook. Here is an example of how to create a showcase within a minimal PixiJS application.

**Action:** You can create a new file `agent-showcase.html` in the root of your project to test this.

**File:** `agent-showcase.html`

```html
<!DOCTYPE html>
<html>
<head>
  <title>Agent Showcase</title>
  <style>body { margin: 0; background-color: #10101a; }</style>
</head>
<body>
  <script src="https://pixijs.download/v8.12.0/pixi.js"></script>
  <script type="module">
    import { Agent } from './src/view/agent.ts';

    const app = new PIXI.Application();
    await app.init({ width: 800, height: 600, background: 0x10101a });
    document.body.appendChild(app.view);

    // --- Agent Showcase ---

    // Idle Agent
    const idleAgent = new Agent({ initialState: 'idle', baseColor: 0x00ff00, size: 12 });
    idleAgent.position.set(150, 200);
    app.stage.addChild(idleAgent);

    const idleText = new PIXI.Text('State: idle', { fill: 0xcccccc, fontSize: 14 });
    idleText.position.set(100, 250);
    app.stage.addChild(idleText);

    // Active Agent
    const activeAgent = new Agent({ initialState: 'active', baseColor: 0xff9900, size: 14 });
    activeAgent.position.set(400, 200);
    app.stage.addChild(activeAgent);

    const activeText = new PIXI.Text('State: active', { fill: 0xcccccc, fontSize: 14 });
    activeText.position.set(350, 250);
    app.stage.addChild(activeText);

    // Error Agent
    const errorAgent = new Agent({ initialState: 'error', baseColor: 0xffffff, size: 10 });
    errorAgent.position.set(650, 200);
    app.stage.addChild(errorAgent);

    const errorText = new PIXI.Text('State: error', { fill: 0xcccccc, fontSize: 14 });
    errorText.position.set(600, 250);
    app.stage.addChild(errorText);

    // Add a ticker to animate the agents
    app.ticker.add((ticker) => {
      idleAgent.tick(ticker.deltaTime);
      activeAgent.tick(ticker.deltaTime);
      errorAgent.tick(ticker.deltaTime);
    });

  </script>
</body>
</html>
```

*To run this showcase, you will need to serve your project directory with a simple HTTP server.* 

### Success Criteria

-   [ ] The `Agent` class is created in `src/view/agent.ts`.
-   [ ] The agent has a distinct, non-circular, ship-like appearance created programmatically with `PIXI.Graphics`.
-   [ ] The agent's visual aura changes distinctly based on its state (`idle`, `active`, `error`).
-   [ ] The agent has subtle animations in its `tick` method to make it feel alive.
-   [ ] You can successfully view and refine the agent's appearance in the `agent-showcase.html` file, confirming that the component is working as expected in isolation.

Once this stylized agent representation is complete and meets your aesthetic requirements, we will have a powerful and extensible visual component ready to be integrated into the main Uncan universe. This modular approach ensures our core actors are well-designed before they inhabit the complex physics simulation.
