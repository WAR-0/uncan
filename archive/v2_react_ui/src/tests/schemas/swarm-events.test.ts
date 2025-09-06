import { describe, it, expect } from 'vitest';
import { z } from 'zod';

// Define SwarmEvent schemas
const AgentPositionSchema = z.object({
  x: z.number(),
  y: z.number(),
  z: z.number().optional(),
});

const AgentIntentSchema = z.object({
  event: z.literal('agent_intent'),
  timestamp: z.number(),
  data: z.object({
    from: z.string(),
    to: z.string(),
    message_id: z.string(),
    content: z.string(),
    intent_type: z.enum(['query', 'command', 'response', 'broadcast']),
  }),
});

const ChaseStartedSchema = z.object({
  event: z.literal('chase_started'),
  timestamp: z.number(),
  data: z.object({
    chaser: z.string(),
    target: z.string(),
    start_position: AgentPositionSchema,
    target_position: AgentPositionSchema,
    estimated_duration: z.number(),
  }),
});

const ProximityTxStartSchema = z.object({
  event: z.literal('proximity_tx_start'),
  timestamp: z.number(),
  data: z.object({
    from: z.string(),
    to: z.string(),
    distance: z.number(),
    position: AgentPositionSchema,
  }),
});

const MessageDeliveredSchema = z.object({
  event: z.literal('message_delivered'),
  timestamp: z.number(),
  data: z.object({
    message_id: z.string(),
    from: z.string(),
    to: z.string(),
    content: z.string(),
    delivery_time: z.number(),
    hops: z.array(z.string()).optional(),
  }),
});

const ExchangeEndSchema = z.object({
  event: z.literal('exchange_end'),
  timestamp: z.number(),
  data: z.object({
    participants: z.array(z.string()),
    duration: z.number(),
    message_count: z.number(),
  }),
});

const SwarmEventSchema = z.discriminatedUnion('event', [
  AgentIntentSchema,
  ChaseStartedSchema,
  ProximityTxStartSchema,
  MessageDeliveredSchema,
  ExchangeEndSchema,
]);

describe('SwarmEvent Schema Tests', () => {
  describe('AgentIntent', () => {
    it('should validate correct agent_intent event', () => {
      const event = {
        event: 'agent_intent',
        timestamp: Date.now(),
        data: {
          from: 'director',
          to: 'alice',
          message_id: 'msg-123',
          content: 'Hello Alice',
          intent_type: 'query',
        },
      };
      
      const result = AgentIntentSchema.safeParse(event);
      expect(result.success).toBe(true);
    });

    it('should reject invalid intent_type', () => {
      const event = {
        event: 'agent_intent',
        timestamp: Date.now(),
        data: {
          from: 'director',
          to: 'alice',
          message_id: 'msg-123',
          content: 'Hello',
          intent_type: 'invalid',
        },
      };
      
      const result = AgentIntentSchema.safeParse(event);
      expect(result.success).toBe(false);
    });
  });

  describe('ChaseStarted', () => {
    it('should validate chase_started with positions', () => {
      const event = {
        event: 'chase_started',
        timestamp: Date.now(),
        data: {
          chaser: 'alice',
          target: 'bob',
          start_position: { x: 0, y: 0, z: 0 },
          target_position: { x: 100, y: 100, z: 0 },
          estimated_duration: 3000,
        },
      };
      
      const result = ChaseStartedSchema.safeParse(event);
      expect(result.success).toBe(true);
    });

    it('should accept 2D positions (no z)', () => {
      const event = {
        event: 'chase_started',
        timestamp: Date.now(),
        data: {
          chaser: 'alice',
          target: 'bob',
          start_position: { x: 0, y: 0 },
          target_position: { x: 100, y: 100 },
          estimated_duration: 3000,
        },
      };
      
      const result = ChaseStartedSchema.safeParse(event);
      expect(result.success).toBe(true);
    });
  });

  describe('ProximityTxStart', () => {
    it('should validate proximity transmission start', () => {
      const event = {
        event: 'proximity_tx_start',
        timestamp: Date.now(),
        data: {
          from: 'alice',
          to: 'bob',
          distance: 25.5,
          position: { x: 50, y: 50 },
        },
      };
      
      const result = ProximityTxStartSchema.safeParse(event);
      expect(result.success).toBe(true);
    });
  });

  describe('MessageDelivered', () => {
    it('should validate message delivery with hops', () => {
      const event = {
        event: 'message_delivered',
        timestamp: Date.now(),
        data: {
          message_id: 'msg-456',
          from: 'director',
          to: 'charlie',
          content: 'Task complete',
          delivery_time: 2500,
          hops: ['alice', 'bob'],
        },
      };
      
      const result = MessageDeliveredSchema.safeParse(event);
      expect(result.success).toBe(true);
    });

    it('should validate direct delivery (no hops)', () => {
      const event = {
        event: 'message_delivered',
        timestamp: Date.now(),
        data: {
          message_id: 'msg-789',
          from: 'alice',
          to: 'bob',
          content: 'Direct message',
          delivery_time: 100,
        },
      };
      
      const result = MessageDeliveredSchema.safeParse(event);
      expect(result.success).toBe(true);
    });
  });

  describe('ExchangeEnd', () => {
    it('should validate exchange completion', () => {
      const event = {
        event: 'exchange_end',
        timestamp: Date.now(),
        data: {
          participants: ['alice', 'bob', 'charlie'],
          duration: 5000,
          message_count: 12,
        },
      };
      
      const result = ExchangeEndSchema.safeParse(event);
      expect(result.success).toBe(true);
    });
  });

  describe('Discriminated Union', () => {
    it('should correctly discriminate between event types', () => {
      const events = [
        {
          event: 'agent_intent',
          timestamp: Date.now(),
          data: {
            from: 'director',
            to: 'alice',
            message_id: 'msg-1',
            content: 'Test',
            intent_type: 'command',
          },
        },
        {
          event: 'chase_started',
          timestamp: Date.now(),
          data: {
            chaser: 'alice',
            target: 'bob',
            start_position: { x: 0, y: 0 },
            target_position: { x: 100, y: 100 },
            estimated_duration: 3000,
          },
        },
      ];

      events.forEach(event => {
        const result = SwarmEventSchema.safeParse(event);
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.event).toBe(event.event);
        }
      });
    });
  });
});