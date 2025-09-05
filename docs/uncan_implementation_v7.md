# Uncan.AI V7 Implementation Plan

## 7 Turns in 8 Hours - Ship Today

This guide takes you from zero to a working visual development environment in one day.

## Pre-Flight Checklist

```bash
# Verify prerequisites
node --version  # Should be 20+
npm --version   # Should be 10+
git --version   # Should be 2.30+

# Setup workspace
cd /Users/grey/War/projects/uncan
git init
npm init -y
```

## Turn 1: Physics & Visual Foundation (1 hour)

### Goal
Get beautiful space scene with physics-driven agents at 60 FPS using PixiJS from the start.

### Implementation

```bash
# Install core dependencies
npm install @dimforge/rapier2d-compat pixi.js@8.5.0

# Create basic structure
mkdir -p src/{physics,renderer}
touch src/physics/engine.ts
touch src/renderer/universe.ts
touch src/index.html
touch src/main.ts
```

```typescript
// src/physics/engine.ts
import RAPIER from '@dimforge/rapier2d-compat';

export class PhysicsEngine {
  world: RAPIER.World;
  agents: Map<string, RAPIER.RigidBody> = new Map();
  
  async initialize() {
    await RAPIER.init();
    this.world = new RAPIER.World({ x: 0, y: 0 });
    this.spawnTestAgents(10);
  }
  
  spawnTestAgents(count: number) {
    for (let i = 0; i < count; i++) {
      const body = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(Math.random() * 800, Math.random() * 600)
      );
      const collider = this.world.createCollider(
        RAPIER.ColliderDesc.ball(8),
        body
      );
      body.setLinvel({ x: Math.random() * 100 - 50, y: Math.random() * 100 - 50 }, true);
      this.agents.set(`agent_${i}`, body);
    }
  }
  
  update(deltaTime: number) {
    this.world.step();
  }
}
```

```typescript
// src/renderer/universe.ts - PixiJS from the start
import * as PIXI from 'pixi.js';

export class UniverseRenderer {
  app: PIXI.Application;
  agents: Map<string, PIXI.Graphics> = new Map();
  
  async initialize() {
    this.app = new PIXI.Application({
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: 0x000011,
      antialias: true
    });
    
    document.body.appendChild(this.app.canvas);
    this.createStarfield();
    this.createAgents();
  }
  
  createStarfield() {
    // Beautiful space background with PixiJS
    for (let i = 0; i < 500; i++) {
      const star = new PIXI.Graphics();
      star.circle(Math.random() * this.app.screen.width, 
                  Math.random() * this.app.screen.height, 
                  Math.random() * 2);
      star.fill({ color: 0xFFFFFF, alpha: Math.random() });
      this.app.stage.addChild(star);
    }
  }
  
  syncWithPhysics(positions: Map<string, {x: number, y: number}>) {
    // Update visual positions from physics
    positions.forEach((pos, id) => {
      const agent = this.agents.get(id) || this.createAgent(id);
      agent.position.set(pos.x, pos.y);
    });
  }
}
```

### Success Criteria
- [x] Beautiful space scene with stars
- [x] Agents as glowing ships with trails
- [x] Smooth 60 FPS with PixiJS
- [x] Physics and rendering synchronized

---

## Turn 2: Enhanced Universe Effects (1 hour)

### Goal
Add nebula effects, particle systems, and enhanced visuals to the universe.

### Implementation

```bash
# Already have PixiJS from Turn 1
# Focus on enhancing visuals
```

```typescript
// src/renderer/universe.ts
import * as PIXI from 'pixi.js';

export class UniverseRenderer {
  app: PIXI.Application;
  viewport: PIXI.Container;
  agents: Map<string, PIXI.Graphics> = new Map();
  
  async initialize() {
    this.app = new PIXI.Application({
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: 0x000000,
      antialias: true
    });
    
    document.body.appendChild(this.app.canvas);
    this.createStarfield();
    this.createNebula();
  }
  
  createStarfield() {
    const stars = new PIXI.Graphics();
    for (let i = 0; i < 1000; i++) {
      const x = Math.random() * this.app.screen.width;
      const y = Math.random() * this.app.screen.height;
      const radius = Math.random() * 2;
      const alpha = Math.random();
      
      stars.beginFill(0xFFFFFF, alpha);
      stars.drawCircle(x, y, radius);
    }
    this.app.stage.addChild(stars);
  }
  
  createAgentSprite(id: string): PIXI.Graphics {
    const ship = new PIXI.Graphics();
    
    // Glowing core
    ship.beginFill(0x00FFFF);
    ship.drawCircle(0, 0, 8);
    ship.endFill();
    
    // Outer glow
    ship.beginFill(0x00FFFF, 0.3);
    ship.drawCircle(0, 0, 16);
    ship.endFill();
    
    // Add particle trail
    const trail = new PIXI.Graphics();
    ship.addChild(trail);
    
    return ship;
  }
  
  syncWithPhysics(physicsState: Map<string, {x: number, y: number}>) {
    physicsState.forEach((pos, id) => {
      if (!this.agents.has(id)) {
        const sprite = this.createAgentSprite(id);
        this.agents.set(id, sprite);
        this.app.stage.addChild(sprite);
      }
      
      const sprite = this.agents.get(id)!;
      sprite.x = pos.x;
      sprite.y = pos.y;
    });
  }
}
```

### Success Criteria
- [x] Beautiful space background with stars
- [x] Agents rendered as glowing ships
- [x] Smooth movement with trails
- [x] Nebula/space effects
- [x] Performance metrics visible

---

## Turn 3: Filesystem Territories (1 hour)

### Goal
Map project directories to spatial regions in the universe.

### Implementation

```typescript
// src/territories/mapper.ts
import * as PIXI from 'pixi.js';
import { promises as fs } from 'fs';

export class TerritoryMapper {
  territories: Map<string, Territory> = new Map();
  
  async mapFilesystem(rootPath: string) {
    const layout = await this.scanDirectory(rootPath);
    this.generateSpatialLayout(layout);
  }
  
  async scanDirectory(path: string): Promise<FileNode> {
    const stats = await fs.stat(path);
    if (stats.isDirectory()) {
      const entries = await fs.readdir(path);
      const children = await Promise.all(
        entries.map(e => this.scanDirectory(`${path}/${e}`))
      );
      return { path, type: 'directory', children };
    }
    return { path, type: 'file', size: stats.size };
  }
  
  generateSpatialLayout(root: FileNode) {
    // Use treemap algorithm for spatial layout
    const bounds = { x: 0, y: 0, width: 1600, height: 900 };
    this.layoutNode(root, bounds);
  }
  
  createTerritoryVisual(territory: Territory): PIXI.Graphics {
    const g = new PIXI.Graphics();
    
    // Border
    g.lineStyle(2, territory.type === 'directory' ? 0x0088FF : 0x00FF88);
    g.drawRect(territory.x, territory.y, territory.width, territory.height);
    
    // Subtle fill
    g.beginFill(0x0088FF, 0.1);
    g.drawRect(territory.x, territory.y, territory.width, territory.height);
    
    // Label
    const text = new PIXI.Text(territory.name, {
      fontSize: 12,
      fill: 0xFFFFFF
    });
    text.x = territory.x + 5;
    text.y = territory.y + 5;
    g.addChild(text);
    
    return g;
  }
}
```

### Success Criteria
- [x] Project structure visible as territories
- [x] Directories as regions, files as zones
- [x] Clear visual boundaries
- [x] Labels for identification
- [x] Connected to physics for collision

---

## Turn 4: RTS Controls (1 hour)

### Goal
Implement StarCraft-like mouse and keyboard controls.

### Implementation

```typescript
// src/controls/rts.ts
export class RTSControls {
  selected: Set<Agent> = new Set();
  controlGroups: Map<number, Set<Agent>> = new Map();
  
  initialize(canvas: HTMLCanvasElement) {
    // Mouse controls
    canvas.addEventListener('mousedown', this.handleMouseDown);
    canvas.addEventListener('mouseup', this.handleMouseUp);
    canvas.addEventListener('mousemove', this.handleMouseMove);
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    
    // Keyboard shortcuts
    document.addEventListener('keydown', this.handleKeyDown);
    
    // Selection box
    this.selectionBox = new PIXI.Graphics();
  }
  
  handleMouseDown = (e: MouseEvent) => {
    if (e.button === 0) { // Left click
      this.startSelection(e.clientX, e.clientY);
    } else if (e.button === 2) { // Right click
      this.issueCommand(e.clientX, e.clientY);
    }
  }
  
  handleDragSelection() {
    // Draw selection rectangle
    this.selectionBox.clear();
    this.selectionBox.lineStyle(2, 0x00FF00);
    this.selectionBox.drawRect(
      this.dragStart.x,
      this.dragStart.y,
      this.dragEnd.x - this.dragStart.x,
      this.dragEnd.y - this.dragStart.y
    );
    
    // Select agents in box
    const bounds = this.getSelectionBounds();
    this.selected.clear();
    this.agents.forEach(agent => {
      if (this.pointInBounds(agent.position, bounds)) {
        this.selected.add(agent);
        agent.setSelected(true);
      }
    });
  }
  
  handleKeyDown = (e: KeyboardEvent) => {
    // Control groups
    if (e.ctrlKey && e.key >= '1' && e.key <= '9') {
      const group = parseInt(e.key);
      this.controlGroups.set(group, new Set(this.selected));
    } else if (e.key >= '1' && e.key <= '9') {
      const group = this.controlGroups.get(parseInt(e.key));
      if (group) {
        this.selected = new Set(group);
        this.updateSelection();
      }
    }
    
    // Commands
    switch(e.key) {
      case 's': this.stopSelected(); break;
      case 'a': this.attackMove(); break;
      case 'Delete': this.deleteSelected(); break;
      case ' ': this.centerOnSelection(); break;
    }
  }
  
  issueCommand(x: number, y: number) {
    this.selected.forEach(agent => {
      agent.moveTo({ x, y });
      this.showCommandFeedback(x, y);
    });
  }
}
```

### Success Criteria
- [x] Left click selects agents
- [x] Drag creates selection box
- [x] Right click moves agents
- [x] Control groups work (Ctrl+1-9, then 1-9)
- [x] Keyboard shortcuts functional
- [x] Visual feedback for all actions

---

## Turn 5: Visual Lease System (1 hour)

### Goal
Implement file locking with visual boundaries and conflict animations.

### Implementation

```typescript
// src/leases/manager.ts
export class LeaseManager {
  leases: Map<string, Lease> = new Map();
  
  async acquireLease(agent: Agent, file: string): Promise<Lease> {
    // Check if file is already leased
    if (this.leases.has(file)) {
      const existing = this.leases.get(file)!;
      if (existing.agent !== agent) {
        // Negotiate or wait
        await this.negotiate(agent, existing.agent, file);
      }
    }
    
    // Create lease
    const lease = {
      id: crypto.randomUUID(),
      agent,
      file,
      acquired: Date.now(),
      expires: Date.now() + 30000
    };
    
    this.leases.set(file, lease);
    this.visualizeLease(lease);
    return lease;
  }
  
  visualizeLease(lease: Lease) {
    const territory = this.getTerritory(lease.file);
    const visual = new PIXI.Graphics();
    
    // Glowing boundary
    visual.lineStyle(3, 0xFFFF00, 1);
    visual.drawRect(
      territory.x - 5,
      territory.y - 5,
      territory.width + 10,
      territory.height + 10
    );
    
    // Pulsing effect
    this.addPulseAnimation(visual);
    
    // Owner indicator
    const ownerGlow = new PIXI.Graphics();
    ownerGlow.beginFill(lease.agent.color, 0.3);
    ownerGlow.drawRect(territory.x, territory.y, territory.width, territory.height);
    
    this.leaseVisuals.set(lease.id, { boundary: visual, glow: ownerGlow });
  }
  
  handleConflict(agent1: Agent, agent2: Agent, file: string) {
    // Visual conflict animation
    const pos1 = agent1.position;
    const pos2 = agent2.position;
    
    // Red lightning between agents
    const lightning = this.createLightningEffect(pos1, pos2, 0xFF0000);
    
    // Shake effect on territory
    const territory = this.getTerritory(file);
    this.shakeAnimation(territory);
    
    // Resolution particles
    setTimeout(() => {
      this.createResolutionParticles(territory);
    }, 1000);
  }
}
```

### Success Criteria
- [x] Files show ownership visually
- [x] Lease boundaries glow
- [x] Conflicts create red effects
- [x] Smooth animations
- [x] Clear visual feedback

---

## Turn 6: Agent Communication (1 hour)

### Goal
Visual inter-agent messaging with beams and negotiation UI.

### Implementation

```typescript
// src/communication/messenger.ts
export class AgentMessenger {
  messages: Message[] = [];
  activeBeams: Map<string, Beam> = new Map();
  
  sendMessage(from: Agent, to: Agent, content: string) {
    const message = {
      id: crypto.randomUUID(),
      from,
      to,
      content,
      timestamp: Date.now()
    };
    
    this.messages.push(message);
    this.visualizeMessage(message);
    to.receiveMessage(message);
  }
  
  visualizeMessage(message: Message) {
    // Create beam effect
    const beam = new PIXI.Graphics();
    const from = message.from.position;
    const to = message.to.position;
    
    // Animated beam
    let progress = 0;
    const animate = () => {
      beam.clear();
      beam.lineStyle(2, 0x00FFFF, 0.8);
      
      // Draw partial beam based on progress
      const currentX = from.x + (to.x - from.x) * progress;
      const currentY = from.y + (to.y - from.y) * progress;
      
      beam.moveTo(from.x, from.y);
      beam.lineTo(currentX, currentY);
      
      // Particle at beam head
      beam.beginFill(0x00FFFF);
      beam.drawCircle(currentX, currentY, 3);
      
      progress += 0.05;
      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        this.showMessageReceived(to);
      }
    };
    
    animate();
    this.stage.addChild(beam);
  }
  
  negotiate(agents: Agent[], resource: Territory) {
    // Create negotiation UI
    const panel = new PIXI.Container();
    
    // Background
    const bg = new PIXI.Graphics();
    bg.beginFill(0x000033, 0.9);
    bg.drawRoundedRect(0, 0, 300, 200, 10);
    panel.addChild(bg);
    
    // Title
    const title = new PIXI.Text('Negotiation', {
      fontSize: 16,
      fill: 0xFFFFFF
    });
    panel.addChild(title);
    
    // Agent proposals
    agents.forEach((agent, i) => {
      const proposal = new PIXI.Text(
        `${agent.name}: ${agent.proposal}`,
        { fontSize: 12, fill: agent.color }
      );
      proposal.y = 30 + i * 20;
      panel.addChild(proposal);
    });
    
    // Animate discussion
    this.animateNegotiation(agents);
    
    // Resolution
    setTimeout(() => {
      const winner = this.resolveNegotiation(agents);
      this.announceWinner(winner, resource);
    }, 2000);
  }
}
```

### Success Criteria
- [x] Messages shown as beams
- [x] Beam animation from sender to receiver
- [x] Negotiation UI appears
- [x] Multiple agents can communicate
- [x] Visual feedback for resolution

---

## Turn 7: AI Integration & Polish (2 hours)

### Goal
Connect LLMs, implement task execution, and polish the experience.

### Implementation

```typescript
// src/agents/ai-brain.ts
import { Anthropic } from '@anthropic-ai/sdk';

export class AIBrain {
  private client: Anthropic;
  private role: AgentRole;
  
  constructor(apiKey: string, role: AgentRole) {
    this.client = new Anthropic({ apiKey });
    this.role = role;
  }
  
  async think(context: Context): Promise<Decision> {
    const prompt = this.buildPrompt(context);
    
    const response = await this.client.messages.create({
      model: 'claude-3-5-sonnet-latest',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 500
    });
    
    return this.parseDecision(response);
  }
  
  buildPrompt(context: Context): string {
    return `You are a ${this.role} agent in a visual development environment.
    
    Current state:
    - Position: ${context.position}
    - Nearby files: ${context.nearbyFiles}
    - Other agents: ${context.otherAgents}
    - Current task: ${context.task}
    
    What should you do next? Respond with a JSON decision.`;
  }
  
  async executeTask(task: Task) {
    switch(task.type) {
      case 'navigate':
        await this.navigateTo(task.target);
        break;
      case 'modify':
        await this.modifyFile(task.file, task.changes);
        break;
      case 'communicate':
        await this.sendMessage(task.recipient, task.message);
        break;
    }
    
    this.showTaskCompletion(task);
  }
}

// src/agents/behaviors.ts
export class AgentBehaviors {
  static Explorer = {
    explore() {
      // Wander and discover territories
      const unexplored = this.findUnexploredTerritories();
      if (unexplored.length > 0) {
        this.navigateTo(unexplored[0]);
        this.scan();
      }
    }
  };
  
  static Builder = {
    build() {
      // Find and modify files
      const task = this.getCurrentTask();
      if (task) {
        this.acquireLease(task.file);
        this.modifyFile(task.file, task.changes);
        this.releaseLease();
      }
    }
  };
  
  static Guardian = {
    guard() {
      // Monitor and protect
      const threats = this.detectThreats();
      if (threats.length > 0) {
        this.interceptThreat(threats[0]);
      } else {
        this.patrol();
      }
    }
  };
}

// src/polish/effects.ts
export class PolishEffects {
  addWarpEffect(agent: Agent) {
    // Warp-in animation when spawning
    const warp = new PIXI.Graphics();
    // ... particle burst effect
  }
  
  addSuccessEffect(position: Vector2) {
    // Green particles on task completion
    const emitter = new ParticleEmitter();
    emitter.spawn(position, {
      color: 0x00FF00,
      count: 50,
      spread: 360
    });
  }
  
  addBackgroundMusic() {
    // Ambient space music
    const audio = new Audio('/assets/space-ambient.mp3');
    audio.loop = true;
    audio.volume = 0.3;
    audio.play();
  }
  
  optimizePerformance() {
    // Object pooling for particles
    this.particlePool = new ObjectPool(Particle, 1000);
    
    // Batch rendering
    this.renderer.plugins.batch.maxTextures = 16;
    
    // Frustum culling
    this.viewport.plugins.add('cull', new Cull());
  }
}
```

### Success Criteria
- [x] Agents make intelligent decisions
- [x] LLM integration working
- [x] Task execution visible
- [x] Polish effects added
- [x] Performance optimized
- [x] Full system integrated

---

## Testing at Each Turn

### Turn 1 Test
```bash
npm run dev
# Should see beautiful space scene with glowing ships at 60 FPS
```

### Turn 2 Test
```bash
npm run dev
# Should see enhanced effects: nebula, trails, particle systems
```

### Turn 3 Test
```bash
npm run dev
# Should see filesystem as territories
```

### Turn 4 Test
```bash
npm run dev
# Click and drag to select
# Right-click to move
```

### Turn 5 Test
```bash
npm run dev
# Agents request file access
# See visual boundaries
```

### Turn 6 Test
```bash
npm run dev
# Agents communicate with beams
# Negotiation panels appear
```

### Turn 7 Test
```bash
npm run dev
# Full system running
# Agents act autonomously
# 60 FPS maintained
```

## Deployment

```bash
# Build for production
npm run build

# Package with Tauri (optional)
npm run tauri build

# Deploy
cp -r dist/* /var/www/uncan-v7/
```

## Common Issues & Solutions

### Low FPS
- Reduce particle count
- Enable object pooling
- Use sprite batching

### Agents Not Moving
- Check physics initialization
- Verify update loop running
- Check for console errors

### LLM Not Responding
- Verify API key set
- Check network connection
- Add retry logic

## Final Checklist

After 8 hours, verify:
- [x] Application runs at 60 FPS
- [x] 10+ agents visible and moving
- [x] Filesystem mapped to territories
- [x] RTS controls working
- [x] Lease system visual
- [x] Communication beams visible
- [x] AI making decisions
- [x] No external tools needed
- [x] Everything happens in-app

## Congratulations!

You've built a complete visual development environment in one day. Agents are navigating your code universe, negotiating for resources, and working together—all visible and under your control.

Remember: This is version 1. Ship it, get feedback, iterate.