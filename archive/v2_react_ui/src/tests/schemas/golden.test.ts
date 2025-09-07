import { describe, it, expect } from 'vitest';
import { z } from 'zod';

// Golden schemas - these represent the contract that must not break
const GoldenSchemas = {
  // T1: Basic agent communication
  AgentCommunication: z.object({
    from: z.string(),
    to: z.string(),
    content: z.string(),
    timestamp: z.number(),
    message_id: z.string(),
  }),

  // T2: Engine state
  EngineState: z.object({
    agents: z.array(z.object({
      id: z.string(),
      position: z.object({ x: z.number(), y: z.number() }),
      status: z.enum(['idle', 'chasing', 'communicating', 'processing']),
      velocity: z.object({ x: z.number(), y: z.number() }).optional(),
    })),
    active_chases: z.array(z.object({
      chaser: z.string(),
      target: z.string(),
      progress: z.number().min(0).max(1),
    })),
    message_queue: z.array(z.object({
      id: z.string(),
      priority: z.number(),
      queued_at: z.number(),
    })),
  }),

  // T3: LLM Integration
  LLMRequest: z.object({
    agent_id: z.string(),
    context: z.array(z.object({
      role: z.enum(['system', 'user', 'assistant']),
      content: z.string(),
    })),
    temperature: z.number().min(0).max(2).optional(),
    max_tokens: z.number().positive().optional(),
  }),

  LLMResponse: z.object({
    agent_id: z.string(),
    content: z.string(),
    usage: z.object({
      prompt_tokens: z.number(),
      completion_tokens: z.number(),
      total_tokens: z.number(),
    }).optional(),
    model: z.string(),
  }),

  // C1: Chase behavior
  ChaseConfig: z.object({
    base_speed: z.number().positive(),
    acceleration: z.number().positive(),
    deceleration_distance: z.number().positive(),
    proximity_threshold: z.number().positive(),
    intercept_prediction: z.boolean(),
  }),

  // C2: Chaos injection
  ChaosConfig: z.object({
    drop_rate: z.number().min(0).max(1),
    duplicate_rate: z.number().min(0).max(1),
    delay_ms: z.object({
      min: z.number().nonnegative(),
      max: z.number().nonnegative(),
    }),
    corruption_rate: z.number().min(0).max(1),
    enabled: z.boolean(),
  }),

  // C3: Replay determinism
  ReplayFrame: z.object({
    tick: z.number().int().nonnegative(),
    timestamp: z.number(),
    state_hash: z.string(),
    events: z.array(z.object({
      type: z.string(),
      data: z.any(),
    })),
    rng_seed: z.number().optional(),
  }),
};

// Golden test data that should always pass
const goldenTestData = {
  agentCommunication: {
    from: 'director',
    to: 'alice',
    content: 'Execute task A',
    timestamp: 1234567890,
    message_id: 'msg-001',
  },

  engineState: {
    agents: [
      {
        id: 'alice',
        position: { x: 100, y: 200 },
        status: 'idle',
        velocity: { x: 0, y: 0 },
      },
      {
        id: 'bob',
        position: { x: 300, y: 400 },
        status: 'chasing',
        velocity: { x: 10, y: -5 },
      },
    ],
    active_chases: [
      {
        chaser: 'bob',
        target: 'alice',
        progress: 0.45,
      },
    ],
    message_queue: [
      {
        id: 'queue-001',
        priority: 1,
        queued_at: 1234567890,
      },
    ],
  },

  llmRequest: {
    agent_id: 'alice',
    context: [
      { role: 'system', content: 'You are Alice, a helpful assistant.' },
      { role: 'user', content: 'What is the status?' },
    ],
    temperature: 0.7,
    max_tokens: 150,
  },

  llmResponse: {
    agent_id: 'alice',
    content: 'All systems operational.',
    usage: {
      prompt_tokens: 25,
      completion_tokens: 10,
      total_tokens: 35,
    },
    model: 'gpt-4',
  },

  chaseConfig: {
    base_speed: 50,
    acceleration: 10,
    deceleration_distance: 30,
    proximity_threshold: 10,
    intercept_prediction: true,
  },

  chaosConfig: {
    drop_rate: 0.1,
    duplicate_rate: 0.05,
    delay_ms: { min: 0, max: 500 },
    corruption_rate: 0.01,
    enabled: true,
  },

  replayFrame: {
    tick: 42,
    timestamp: 1234567890,
    state_hash: 'abc123def456',
    events: [
      { type: 'agent_move', data: { agent: 'alice', dx: 10, dy: 5 } },
      { type: 'message_sent', data: { from: 'bob', to: 'alice' } },
    ],
    rng_seed: 12345,
  },
};

describe('Golden Schema Tests', () => {
  describe('T1: Agent Communication', () => {
    it('should validate golden agent communication data', () => {
      const result = GoldenSchemas.AgentCommunication.safeParse(
        goldenTestData.agentCommunication
      );
      expect(result.success).toBe(true);
    });

    it('should reject malformed communication data', () => {
      const malformed = { ...goldenTestData.agentCommunication, from: 123 };
      const result = GoldenSchemas.AgentCommunication.safeParse(malformed);
      expect(result.success).toBe(false);
    });
  });

  describe('T2: Engine State', () => {
    it('should validate golden engine state', () => {
      const result = GoldenSchemas.EngineState.safeParse(
        goldenTestData.engineState
      );
      expect(result.success).toBe(true);
    });

    it('should reject invalid agent status', () => {
      const invalid = {
        ...goldenTestData.engineState,
        agents: [{ ...goldenTestData.engineState.agents[0], status: 'invalid' }],
      };
      const result = GoldenSchemas.EngineState.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('should reject chase progress outside 0-1 range', () => {
      const invalid = {
        ...goldenTestData.engineState,
        active_chases: [{ chaser: 'bob', target: 'alice', progress: 1.5 }],
      };
      const result = GoldenSchemas.EngineState.safeParse(invalid);
      expect(result.success).toBe(false);
    });
  });

  describe('T3: LLM Integration', () => {
    it('should validate golden LLM request', () => {
      const result = GoldenSchemas.LLMRequest.safeParse(
        goldenTestData.llmRequest
      );
      expect(result.success).toBe(true);
    });

    it('should validate golden LLM response', () => {
      const result = GoldenSchemas.LLMResponse.safeParse(
        goldenTestData.llmResponse
      );
      expect(result.success).toBe(true);
    });

    it('should allow optional usage stats', () => {
      const withoutUsage = {
        agent_id: 'alice',
        content: 'Response',
        model: 'gpt-4',
      };
      const result = GoldenSchemas.LLMResponse.safeParse(withoutUsage);
      expect(result.success).toBe(true);
    });
  });

  describe('C1: Chase Configuration', () => {
    it('should validate golden chase config', () => {
      const result = GoldenSchemas.ChaseConfig.safeParse(
        goldenTestData.chaseConfig
      );
      expect(result.success).toBe(true);
    });

    it('should reject negative speeds', () => {
      const invalid = { ...goldenTestData.chaseConfig, base_speed: -10 };
      const result = GoldenSchemas.ChaseConfig.safeParse(invalid);
      expect(result.success).toBe(false);
    });
  });

  describe('C2: Chaos Configuration', () => {
    it('should validate golden chaos config', () => {
      const result = GoldenSchemas.ChaosConfig.safeParse(
        goldenTestData.chaosConfig
      );
      expect(result.success).toBe(true);
    });

    it('should reject rates outside 0-1 range', () => {
      const invalid = { ...goldenTestData.chaosConfig, drop_rate: 1.5 };
      const result = GoldenSchemas.ChaosConfig.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('should reject negative delays', () => {
      const invalid = {
        ...goldenTestData.chaosConfig,
        delay_ms: { min: -100, max: 500 },
      };
      const result = GoldenSchemas.ChaosConfig.safeParse(invalid);
      expect(result.success).toBe(false);
    });
  });

  describe('C3: Replay Determinism', () => {
    it('should validate golden replay frame', () => {
      const result = GoldenSchemas.ReplayFrame.safeParse(
        goldenTestData.replayFrame
      );
      expect(result.success).toBe(true);
    });

    it('should reject negative ticks', () => {
      const invalid = { ...goldenTestData.replayFrame, tick: -1 };
      const result = GoldenSchemas.ReplayFrame.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('should allow frames without RNG seed', () => {
      const { rng_seed, ...withoutSeed } = goldenTestData.replayFrame;
      const result = GoldenSchemas.ReplayFrame.safeParse(withoutSeed);
      expect(result.success).toBe(true);
    });
  });
});

// Export schemas for use in other tests
export { GoldenSchemas, goldenTestData };