# Turn 6: Agent Intelligence

## Goals
1. Integrate LLM for agent decision-making
2. Implement intention system (CPU-based)
3. Add autonomous navigation
4. Create agent communication visualization

## Technical Approach

### LLM Integration
```typescript
// Agent brain interface
interface AgentBrain {
  analyze(context: TerritoryContext): Promise<Intention>;
  decide(options: Action[]): Promise<Action>;
  communicate(message: AgentMessage): Promise<Response>;
}
```

### Architecture Changes
- Add `src/intelligence/` module
- Implement Anthropic SDK integration
- Create intention queue system
- Add decision visualization layer

### Intention System
Intentions run above physics layer:
1. Agent observes territory state
2. LLM generates intention
3. Intention translated to forces
4. Physics engine executes movement
5. Visual feedback shows thinking

## Implementation Plan

### Week 1: Foundation
- [ ] Create `agent-intelligence` worktree
- [ ] Set up Anthropic SDK
- [ ] Design intention data structures
- [ ] Create basic LLM prompt templates

### Week 2: Integration
- [ ] Connect agents to LLM brain
- [ ] Implement decision pipeline
- [ ] Add intention visualization
- [ ] Create test harness

### Week 3: Refinement
- [ ] Optimize LLM calls (batching, caching)
- [ ] Tune agent behaviors
- [ ] Add communication protocols
- [ ] Performance testing

## Success Criteria
- Agents make contextual decisions based on code
- Can navigate to specific files autonomously
- Respond intelligently to file changes
- Visual indication of "thinking" vs "acting"
- Maintain 60fps with 10 intelligent agents

## Technical Decisions

### Why CPU-based intentions?
- Simpler than GPU field dynamics
- Easier to debug and visualize
- Direct mapping to LLM outputs
- Progressive enhancement path

### LLM Strategy
- Start with Claude Haiku for speed
- Batch requests for efficiency
- Cache common decisions
- Fallback to rule-based system

### Visual Feedback
- Thought bubbles above agents
- Intention lines to targets
- Color changes during thinking
- Trail patterns show decision history

## API Design

### Agent Intelligence API
```typescript
class IntelligentAgent extends Agent {
  brain: AgentBrain;
  intentions: IntentionQueue;
  
  async think(): Promise<void> {
    const context = this.perceive();
    const intention = await this.brain.analyze(context);
    this.intentions.enqueue(intention);
  }
  
  async act(): Promise<void> {
    const intention = this.intentions.dequeue();
    const action = this.translateToPhysics(intention);
    this.applyForce(action.force);
  }
}
```

## Testing Strategy

### Test Scenarios
1. Navigate to specific file
2. Find and fix syntax error
3. Collaborate on refactoring
4. Respond to file deletion
5. Explore new repository

### Performance Benchmarks
- LLM response time: <500ms
- Decision frequency: 2-5 Hz
- Memory per agent: <10MB
- Network bandwidth: <1KB/s per agent

## Risks & Mitigations

### Risk: LLM Latency
**Mitigation**: Async decision pipeline, continue physics while waiting

### Risk: Cost at Scale
**Mitigation**: Caching, batching, fallback to rules

### Risk: Unpredictable Behavior
**Mitigation**: Sandboxing, validation, override controls

## Next Steps After Turn 6

### Turn 7 Preview
- Agents modify code through territories
- Implement AST understanding
- Add code generation capabilities
- Create review/approval system