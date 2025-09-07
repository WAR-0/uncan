# Next Development Steps

## Immediate Priority: Turn 6 - Agent Intelligence

### 1. Create Agent Intelligence Worktree
```bash
# From project root
git worktree add worktrees/agent-intelligence -b turn-6-intelligence
cd worktrees/agent-intelligence
```

### 2. Copy Base Structure
```bash
# Copy from a Turn 5 worktree as template
cp -r ../agent-design/package.json .
cp -r ../agent-design/tsconfig.json .
cp -r ../agent-design/vite.config.ts .
cp -r ../agent-design/.gitignore .
mkdir -p src/intelligence src/agents src/physics
```

### 3. Add Anthropic SDK
```bash
npm install @anthropic-ai/sdk
npm install
```

### 4. Implement Basic Intention System
Create core components:
- `src/intelligence/brain.ts` - LLM integration
- `src/intelligence/intentions.ts` - Intention queue
- `src/intelligence/prompts.ts` - Agent prompts
- `src/agents/intelligent-agent.ts` - Smart agent class

## How to Proceed

### Step-by-Step Guide

1. **Understand Current System**
   - Read `docs/current/README.md` for overview
   - Review `docs/current/architecture.md` for technical details
   - Check `docs/current/quick-reference.md` for key locations

2. **Review Turn 6 Plan**
   - Study `docs/roadmap/turn-6-plan.md`
   - Understand goals and success criteria
   - Note technical decisions already made

3. **Create Feature Branch**
   ```bash
   cd worktrees/agent-intelligence
   git checkout -b feature/turn-6-intelligence
   ```

4. **Implement Incrementally**
   - Start with simple intention system
   - Add LLM integration
   - Create visual feedback
   - Test with small agent count

5. **Document As You Build**
   - Update worktree README
   - Add inline documentation
   - Create test harnesses
   - Update integration notes

## Development Philosophy

### Build on What Works
- Keep Rapier2D physics (CPU-based)
- Maintain 60fps target
- Preserve RTS control paradigm
- Extend, don't replace

### Document Reality
- Write docs for what IS built
- Avoid documenting future plans in current/
- Keep roadmap/ for future work
- Update docs/ as features complete

### Test Each Increment
- Create HTML test harnesses
- Profile performance regularly
- Test with realistic scenarios
- Validate integration points

### Maintain Performance
- Start with 10 intelligent agents
- Profile LLM response times
- Optimize before scaling
- Consider hybrid approaches

## Week 1 Checklist

### Day 1-2: Setup
- [ ] Create worktree
- [ ] Install dependencies
- [ ] Create project structure
- [ ] Set up Anthropic API

### Day 3-4: Core Implementation
- [ ] Create AgentBrain interface
- [ ] Implement intention queue
- [ ] Add basic LLM prompts
- [ ] Create IntelligentAgent class

### Day 5: Integration
- [ ] Connect to physics system
- [ ] Add to director worktree
- [ ] Create test harness
- [ ] Initial testing

## Week 2 Goals

- Visual feedback for thinking
- Decision visualization
- Performance optimization
- Multi-agent coordination

## Week 3 Polish

- Edge case handling
- Documentation completion
- Performance validation
- Merge preparation

## Common Issues & Solutions

### Issue: LLM Latency
**Solution**: Implement async decision pipeline, continue physics while waiting

### Issue: API Rate Limits
**Solution**: Batch requests, implement caching, add cooldowns

### Issue: Unpredictable Behavior
**Solution**: Add override controls, validate decisions, sandbox actions

### Issue: Performance Degradation
**Solution**: Limit intelligent agents, use LOD for decisions, profile regularly

## Resources

### Documentation
- Current implementation: `/docs/current/`
- Future plans: `/docs/roadmap/`
- Quick reference: `/docs/current/quick-reference.md`

### Key Files to Study
- Agent base: `agent-design/src/agents/agent.ts`
- Physics: `layout-physics/src/physics/engine.ts`
- Integration: `director/src/main.tsx`

### Test Harnesses to Review
- `agent-design/advanced-behavior-test.html`
- `agent-design/flocking-agents-test.html`

## Definition of Done

### Turn 6 Complete When:
- [ ] Agents make LLM-driven decisions
- [ ] Visual feedback shows thinking
- [ ] Performance maintains 60fps
- [ ] Documentation is updated
- [ ] Tests pass
- [ ] Integration works with director

## Questions to Answer First

Before starting implementation:

1. **Integration Strategy**: How will intelligent agents coexist with basic agents?
2. **Performance Budget**: How many LLM calls per second can we afford?
3. **Visual Language**: How do we show "thinking" vs "acting"?
4. **Fallback Behavior**: What happens when LLM is unavailable?
5. **Testing Approach**: How do we test non-deterministic behavior?

## Contact & Support

For questions about:
- Architecture decisions → Review `docs/current/architecture.md`
- Integration points → Check `docs/current/quick-reference.md`
- Previous implementations → Study worktree READMEs
- Future direction → See `docs/roadmap/`