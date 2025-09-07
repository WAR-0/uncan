# Uncan.AI V7 Agent API Reference

## Overview

The Agent API allows you to program autonomous agents that navigate the code universe, modify files, and collaborate with other agents. Everything happens visually within the application.

## Core Agent Class

```typescript
class Agent {
  // Identification
  readonly id: string;
  readonly name: string;
  readonly role: AgentRole;
  readonly color: number;
  
  // Physical Properties (Rapier2D)
  readonly body: RigidBody;
  position: Vector2;
  velocity: Vector2;
  
  // Visual Properties (PixiJS)
  readonly sprite: PIXI.Container;
  readonly effects: ParticleSystem;
  
  // AI Brain
  brain?: AIBrain;
  
  // State
  status: AgentStatus;
  health: number;
  energy: number;
  
  // Methods
  constructor(config: AgentConfig);
  update(deltaTime: number): void;
  destroy(): void;
}
```

## Agent Creation

### Basic Agent

```typescript
const agent = new Agent({
  name: 'Explorer-1',
  role: 'explorer',
  position: { x: 100, y: 100 },
  color: 0x00FFFF
});

universe.addAgent(agent);
```

### AI-Powered Agent

```typescript
const smartAgent = new Agent({
  name: 'Builder-1',
  role: 'builder',
  position: { x: 200, y: 200 },
  brain: new ClaudeBrain({
    apiKey: process.env.CLAUDE_API_KEY,
    model: 'claude-3-5-sonnet-latest'
  })
});
```

## Movement API

### Basic Movement

```typescript
// Move to position
await agent.moveTo({ x: 500, y: 300 });

// Move with custom speed
await agent.moveTo({ x: 500, y: 300 }, {
  speed: 100,
  acceleration: 10
});

// Stop immediately
agent.stop();

// Apply impulse
agent.applyImpulse({ x: 50, y: 0 });
```

### Path Navigation

```typescript
// Navigate around obstacles
const path = await agent.findPath(targetPosition);
await agent.followPath(path);

// Patrol between points
agent.patrol([
  { x: 100, y: 100 },
  { x: 500, y: 100 },
  { x: 500, y: 500 },
  { x: 100, y: 500 }
]);
```

### Formation Movement

```typescript
// Move in formation with other agents
const formation = new Formation('triangle');
formation.addAgents([agent1, agent2, agent3]);
formation.moveTo(destination);
```

## File Operations

### Reading Files

```typescript
// Read file content
const content = await agent.readFile('/src/main.ts');

// Read with lease acquisition
const lease = await agent.acquireLease('/src/main.ts');
const content = await agent.readFile('/src/main.ts');
await agent.releaseLease(lease);
```

### Writing Files

```typescript
// Write to file
await agent.writeFile('/src/config.json', JSON.stringify(config));

// Modify existing file
await agent.modifyFile('/src/main.ts', (content) => {
  return content.replace('old', 'new');
});
```

### File System Navigation

```typescript
// List directory contents
const files = await agent.listDirectory('/src');

// Get file info
const stats = await agent.getFileStats('/src/main.ts');

// Find files by pattern
const tsFiles = await agent.findFiles('**/*.ts');
```

## Communication API

### Direct Messaging

```typescript
// Send message to specific agent
agent.sendMessage(targetAgent, {
  type: 'request',
  content: 'Need help with task',
  data: { taskId: '123' }
});

// Broadcast to all agents
agent.broadcast({
  type: 'announcement',
  content: 'Starting major refactor'
});

// Subscribe to messages
agent.on('message', (msg) => {
  console.log(`Received from ${msg.from.name}: ${msg.content}`);
});
```

### Negotiation Protocol

```typescript
// Request resource
const agreement = await agent.negotiate({
  resource: '/src/critical.ts',
  proposal: 'Need 5 minutes to refactor',
  priority: 'high'
});

// Respond to negotiation
agent.on('negotiation', async (request) => {
  if (request.priority === 'high') {
    return { accept: true, conditions: 'Be quick' };
  }
  return { accept: false, reason: 'Currently using' };
});
```

### Team Coordination

```typescript
// Create team
const team = new Team('refactor-team');
team.addMember(agent);

// Team communication
team.broadcast('Starting refactor phase 1');

// Coordinate action
await team.coordinate(async () => {
  // All team members execute simultaneously
  await Promise.all(team.members.map(m => m.executeTask()));
});
```

## Lease System

### Acquiring Leases

```typescript
// Simple lease
const lease = await agent.acquireLease('/src/main.ts');

// Lease with timeout
const lease = await agent.acquireLease('/src/main.ts', {
  timeout: 5000,
  priority: 'high'
});

// Try acquire (non-blocking)
const lease = agent.tryAcquireLease('/src/main.ts');
if (lease) {
  // Got it immediately
} else {
  // File is locked
}
```

### Managing Leases

```typescript
// Extend lease
await lease.extend(5000);

// Transfer lease
await lease.transfer(otherAgent);

// Release lease
await agent.releaseLease(lease);

// Auto-release on completion
await agent.withLease('/src/main.ts', async () => {
  // Lease automatically released after this block
  await agent.modifyFile('/src/main.ts', transform);
});
```

## AI Brain Integration

### Claude Integration

```typescript
class ClaudeBrain implements AIBrain {
  async think(context: AgentContext): Promise<Decision> {
    const response = await this.client.messages.create({
      model: 'claude-3-5-sonnet-latest',
      messages: [{
        role: 'user',
        content: this.buildPrompt(context)
      }],
      max_tokens: 500
    });
    
    return this.parseDecision(response);
  }
  
  async plan(goal: string): Promise<Task[]> {
    // Generate task list for goal
    const tasks = await this.llm.generatePlan(goal);
    return tasks;
  }
}
```

### Decision Making

```typescript
// Autonomous decision
const decision = await agent.brain.think({
  nearbyAgents: universe.getAgentsNear(agent, 100),
  availableFiles: territory.getAccessibleFiles(),
  currentTask: agent.getCurrentTask()
});

await agent.execute(decision);
```

### Task Execution

```typescript
// Execute complex task
await agent.executeTask({
  type: 'refactor',
  target: '/src/utils',
  requirements: [
    'maintain backwards compatibility',
    'improve performance',
    'add types'
  ]
});
```

## Event System

### Agent Events

```typescript
// Lifecycle events
agent.on('spawn', () => console.log('Agent created'));
agent.on('destroy', () => console.log('Agent removed'));

// Movement events
agent.on('move', (pos) => console.log(`Moved to ${pos}`));
agent.on('collision', (other) => console.log(`Hit ${other}`));
agent.on('arrive', () => console.log('Reached destination'));

// Work events
agent.on('taskStart', (task) => console.log(`Starting ${task}`));
agent.on('taskComplete', (result) => console.log('Done!'));
agent.on('taskFail', (error) => console.error(error));

// Communication events
agent.on('message', (msg) => handleMessage(msg));
agent.on('negotiate', (req) => handleNegotiation(req));
```

### Global Events

```typescript
// Universe events
universe.on('agentSpawn', (agent) => {});
universe.on('agentDestroy', (agent) => {});
universe.on('collision', (a, b) => {});

// Territory events
territory.on('leaseAcquired', (lease) => {});
territory.on('leaseReleased', (lease) => {});
territory.on('fileModified', (file) => {});
```

## Agent Roles

### Explorer

```typescript
class Explorer extends Agent {
  async explore() {
    const unexplored = await this.findUnexploredTerritories();
    for (const territory of unexplored) {
      await this.moveTo(territory.center);
      await this.scan(territory);
      this.report(territory.contents);
    }
  }
}
```

### Builder

```typescript
class Builder extends Agent {
  async build(specification: BuildSpec) {
    const files = specification.files;
    for (const file of files) {
      const lease = await this.acquireLease(file.path);
      await this.writeFile(file.path, file.content);
      await this.releaseLease(lease);
      this.showSuccess();
    }
  }
}
```

### Reviewer

```typescript
class Reviewer extends Agent {
  async review(files: string[]) {
    const issues = [];
    for (const file of files) {
      const content = await this.readFile(file);
      const analysis = await this.brain.analyze(content);
      issues.push(...analysis.issues);
    }
    return issues;
  }
}
```

### Coordinator

```typescript
class Coordinator extends Agent {
  team: Agent[] = [];
  
  async coordinate(task: ComplexTask) {
    const subtasks = this.decompose(task);
    const assignments = this.assignTasks(subtasks, this.team);
    
    await Promise.all(
      assignments.map(({ agent, task }) => 
        agent.executeTask(task)
      )
    );
  }
}
```

### Guardian

```typescript
class Guardian extends Agent {
  async guard(territory: Territory) {
    this.patrol(territory.boundaries);
    
    this.on('intruderDetected', async (intruder) => {
      await this.intercept(intruder);
      await this.negotiate({
        message: 'This territory is protected',
        action: 'request_departure'
      });
    });
  }
}
```

## Visual Effects API

```typescript
// Particle effects
agent.effects.emit('success', {
  count: 50,
  color: 0x00FF00,
  spread: 360
});

// Trail effect
agent.effects.trail({
  color: 0x00FFFF,
  width: 2,
  lifetime: 1000
});

// Glow effect
agent.effects.glow({
  color: 0xFFFF00,
  intensity: 2,
  pulse: true
});
```

## Performance Optimization

```typescript
// Batch operations
await agent.batchOperation(async () => {
  // Multiple operations executed efficiently
  await agent.readFile('/src/a.ts');
  await agent.readFile('/src/b.ts');
  await agent.readFile('/src/c.ts');
});

// Object pooling
const agentPool = new ObjectPool(Agent, 100);
const agent = agentPool.acquire();
// Use agent...
agentPool.release(agent);

// LOD (Level of Detail)
agent.setLOD(distance < 100 ? 'high' : 'low');
```

## Testing Utilities

```typescript
// Create test agent
const testAgent = createTestAgent({
  position: { x: 0, y: 0 },
  mockBrain: true
});

// Simulate behavior
await testAgent.simulate([
  { action: 'move', target: { x: 100, y: 100 }},
  { action: 'readFile', target: '/test.ts' },
  { action: 'message', target: otherAgent, content: 'test' }
]);

// Assert state
expect(testAgent.position).toEqual({ x: 100, y: 100 });
```

## Configuration

```typescript
interface AgentConfig {
  // Identity
  name: string;
  role: AgentRole;
  color?: number;
  
  // Spawn
  position: Vector2;
  velocity?: Vector2;
  
  // Behavior
  brain?: AIBrain;
  personality?: Personality;
  
  // Performance
  speed?: number;
  acceleration?: number;
  turnRate?: number;
  
  // Limits
  maxHealth?: number;
  maxEnergy?: number;
  visionRange?: number;
}
```

## Best Practices

1. **Always release leases** when done with files
2. **Use batching** for multiple operations
3. **Handle errors gracefully** in autonomous agents
4. **Visualize everything** - users should see what agents do
5. **Respect other agents** - negotiate rather than force
6. **Monitor performance** - keep frame rate smooth
7. **Test behaviors** before deploying to production

## Example: Complete Agent

```typescript
// Full example of a smart refactoring agent
class RefactorAgent extends Agent {
  constructor() {
    super({
      name: 'Refactor-Pro',
      role: 'builder',
      color: 0x00FF00,
      brain: new ClaudeBrain({
        apiKey: process.env.CLAUDE_API_KEY
      })
    });
  }
  
  async refactorModule(modulePath: string) {
    // Navigate to module
    const territory = universe.getTerritory(modulePath);
    await this.moveTo(territory.center);
    
    // Acquire leases for all files
    const files = await this.listDirectory(modulePath);
    const leases = await Promise.all(
      files.map(f => this.acquireLease(f))
    );
    
    try {
      // Analyze code
      this.showStatus('Analyzing...');
      const analysis = await this.brain.analyze(files);
      
      // Plan refactoring
      this.showStatus('Planning...');
      const plan = await this.brain.plan(analysis);
      
      // Execute changes
      this.showStatus('Refactoring...');
      for (const change of plan.changes) {
        await this.modifyFile(change.file, change.transform);
        this.effects.emit('progress');
      }
      
      // Verify changes
      this.showStatus('Verifying...');
      const valid = await this.verify(files);
      
      if (valid) {
        this.effects.emit('success');
        this.broadcast('Refactoring complete!');
      }
    } finally {
      // Always release leases
      await Promise.all(leases.map(l => this.releaseLease(l)));
    }
  }
}
```

## API Versioning

Current version: **1.0.0**

The API follows semantic versioning:
- **Major**: Breaking changes
- **Minor**: New features (backwards compatible)
- **Patch**: Bug fixes

Check version:
```typescript
console.log(Agent.API_VERSION); // "1.0.0"
```

---

**Remember**: Everything is visual. Every action an agent takes should be visible in the universe. The API is designed to make complex behaviors simple while maintaining the visual, RTS-style interaction that makes Uncan.AI unique.