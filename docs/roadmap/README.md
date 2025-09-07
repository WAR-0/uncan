# Development Roadmap

## Next Milestone: Turn 6
Focus: Agent Intelligence & Autonomous Behavior

### Goals
- Integrate LLM capabilities for agent decision-making
- Implement intention system (CPU-based)
- Add autonomous navigation and goal-seeking
- Create visual feedback for AI decisions

### Timeline
Estimated: 2-3 weeks

## Future Turns (7-10)

### Turn 7: Code Modification
- Agents can read and modify files through territories
- Visual representation of code changes
- Undo/redo system
- Change validation

### Turn 8: Advanced Swarm Behaviors
- Emergent collective intelligence
- Task distribution algorithms
- Swarm optimization for code refactoring
- Multi-agent collaboration protocols

### Turn 9: Performance Optimization
- Support 100+ agents at 60fps
- GPU compute investigation
- WebWorker offloading
- Efficient spatial indexing

### Turn 10: Production Readiness
- Multi-user support
- Persistence layer
- Security and sandboxing
- Plugin architecture

## Research Tracks

### `/gpu-physics/`
WebGPU implementation research for future physics acceleration:
- Compute shaders for physics
- Parallel collision detection
- Field dynamics on GPU
- Performance benchmarking

### `/llm-integration/`
Agent intelligence options:
- Anthropic Claude integration
- Local LLM options
- Hybrid approaches
- Prompt engineering for agents

### `/distributed-systems/`
Multi-user and collaboration:
- WebSocket architecture
- Conflict resolution
- Distributed state management
- Real-time collaboration

## Technical Debt

### Priority 1 (Address in Turn 6)
- Add comprehensive testing
- Improve error handling
- Document internal APIs
- Performance profiling

### Priority 2 (Address by Turn 8)
- Refactor worktree dependencies
- Standardize state management
- Improve build pipeline
- Add CI/CD

### Priority 3 (Future)
- Plugin system design
- Extensibility framework
- Theme customization
- Accessibility improvements

## Success Metrics

### Performance
- 60fps with 100 agents
- <100ms response time for commands
- <1s startup time
- <50MB memory per agent

### Features
- Full filesystem navigation
- Real-time code modification
- Intelligent agent behavior
- Collaborative editing

### Quality
- 80% test coverage
- Zero critical bugs
- Comprehensive documentation
- Active community