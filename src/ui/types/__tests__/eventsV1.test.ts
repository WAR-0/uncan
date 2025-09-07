import { describe, it, expect } from 'vitest';
import {
  EventV1,
  AgentIntentEvent,
  MessageDeliveredEvent,
  validateEvent,
  migrateV0ToV1,
  isAgentIntent,
  isMessageDelivered,
} from '../eventsV1';
import goldenExamples from '@/../docs/runs/2025-08-10/schema/fixtures/golden-examples.json';

describe('EventV1 Schema Validation', () => {
  describe('Valid Events', () => {
    it('should validate a valid agent-intent event', () => {
      const event = goldenExamples.examples['agent-intent'].valid;
      const result = EventV1.safeParse(event);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.type).toBe('agent-intent');
        expect(result.data.schema_version).toBe(1);
      }
    });

    it('should validate a valid message-delivered event', () => {
      const event = goldenExamples.examples['message-delivered'].valid;
      const result = EventV1.safeParse(event);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.type).toBe('message-delivered');
        expect(result.data.data.txMs).toBe(500);
      }
    });

    it('should validate all golden valid examples', () => {
      const validTypes = [
        'agent-intent',
        'proximity-tx-start',
        'message-delivered',
        'exchange-end',
        'agent-reply-intent',
        'llm-ready',
        'metric',
      ];

      for (const type of validTypes) {
        const event = goldenExamples.examples[type]?.valid;
        if (event) {
          const result = EventV1.safeParse(event);
          expect(result.success).toBe(true);
        }
      }
    });

    it('should validate batch valid events', () => {
      const batchEvents = goldenExamples.examples['batch-valid'];
      for (const event of batchEvents) {
        const result = EventV1.safeParse(event);
        expect(result.success).toBe(true);
      }
    });
  });

  describe('Invalid Events', () => {
    it('should reject event with missing required fields', () => {
      const event = goldenExamples.examples['agent-intent'].invalid_missing_required;
      const result = EventV1.safeParse(event);
      expect(result.success).toBe(false);
    });

    it('should reject event with wrong types', () => {
      const event = goldenExamples.examples['agent-intent'].invalid_wrong_type;
      const result = EventV1.safeParse(event);
      expect(result.success).toBe(false);
    });

    it('should reject event with invalid kebab-case type', () => {
      const event = {
        ...goldenExamples.examples['agent-intent'].valid,
        type: 'agent_intent', // snake_case instead of kebab-case
      };
      const result = EventV1.safeParse(event);
      expect(result.success).toBe(false);
    });

    it('should reject event with invalid origin', () => {
      const event = {
        ...goldenExamples.examples['agent-intent'].valid,
        origin: 'invalid-origin',
      };
      const result = EventV1.safeParse(event);
      expect(result.success).toBe(false);
    });
  });

  describe('v0 to v1 Migration', () => {
    it('should migrate v0 agent_intent to v1', () => {
      const v0Event = goldenExamples.examples['v0-migration'].agent_intent;
      const v1Event = migrateV0ToV1(v0Event);
      
      expect(v1Event).not.toBeNull();
      if (v1Event) {
        expect(v1Event.type).toBe('agent-intent');
        expect(v1Event.schema_version).toBe(1);
        expect(v1Event.data.from).toBe('director');
        expect(v1Event.data.to).toBe('agent-1');
      }
    });

    it('should migrate v0 message_delivered to v1', () => {
      const v0Event = goldenExamples.examples['v0-migration'].message_delivered;
      const v1Event = migrateV0ToV1(v0Event);
      
      expect(v1Event).not.toBeNull();
      if (v1Event) {
        expect(v1Event.type).toBe('message-delivered');
        expect(v1Event.schema_version).toBe(1);
      }
    });

    it('should handle migration of event with snake_case type', () => {
      const v0Event = {
        type: 'proximity_tx_start',
        from: 'agent-1',
        to: 'agent-2',
        distance: 3.5,
        timestamp: Date.now(),
      };
      const v1Event = migrateV0ToV1(v0Event);
      
      expect(v1Event).not.toBeNull();
      if (v1Event) {
        expect(v1Event.type).toBe('proximity-tx-start');
      }
    });
  });

  describe('validateEvent Helper', () => {
    it('should validate valid v1 event directly', () => {
      const event = goldenExamples.examples['agent-intent'].valid;
      const result = validateEvent(event);
      expect(result).not.toBeNull();
      if (result) {
        expect(result.type).toBe('agent-intent');
      }
    });

    it('should migrate and validate v0 event', () => {
      const v0Event = goldenExamples.examples['v0-migration'].agent_intent;
      const result = validateEvent(v0Event);
      expect(result).not.toBeNull();
      if (result) {
        expect(result.type).toBe('agent-intent');
        expect(result.schema_version).toBe(1);
      }
    });

    it('should return null for invalid event', () => {
      const invalidEvent = {
        type: 'invalid-type',
        data: {},
      };
      const result = validateEvent(invalidEvent);
      expect(result).toBeNull();
    });
  });

  describe('Type Guards', () => {
    it('should correctly identify agent-intent events', () => {
      const event = EventV1.parse(goldenExamples.examples['agent-intent'].valid);
      expect(isAgentIntent(event)).toBe(true);
      expect(isMessageDelivered(event)).toBe(false);
    });

    it('should correctly identify message-delivered events', () => {
      const event = EventV1.parse(goldenExamples.examples['message-delivered'].valid);
      expect(isMessageDelivered(event)).toBe(true);
      expect(isAgentIntent(event)).toBe(false);
    });
  });

  describe('Round-trip Serialization', () => {
    it('should maintain structure through JSON serialization', () => {
      const original = goldenExamples.examples['agent-intent'].valid;
      const parsed = EventV1.parse(original);
      const serialized = JSON.parse(JSON.stringify(parsed));
      const reparsed = EventV1.parse(serialized);
      
      expect(reparsed).toEqual(parsed);
    });
  });

  describe('Default Values', () => {
    it('should apply default priority for agent-intent', () => {
      const event = {
        ...goldenExamples.examples['agent-intent'].valid,
        data: {
          from: 'director',
          to: 'agent-1',
          content: 'Test message',
          // priority omitted, should default to 0.5
        },
      };
      
      const result = AgentIntentEvent.parse(event);
      expect(result.data.priority).toBe(0.5);
    });

    it('should apply default directDelivery for message-delivered', () => {
      const event = {
        ...goldenExamples.examples['message-delivered'].valid,
        data: {
          from: 'agent-1',
          to: 'agent-2',
          txMs: 100,
          // directDelivery omitted, should default to false
        },
      };
      
      const result = MessageDeliveredEvent.parse(event);
      expect(result.data.directDelivery).toBe(false);
    });
  });
});