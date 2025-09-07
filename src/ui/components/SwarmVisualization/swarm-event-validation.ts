import { z } from 'zod';

// Base SwarmEvent schema
const SwarmEventBaseSchema = z.object({
  type: z.string(),
  timestamp: z.number(),
  realTimestamp: z.string(),
  from: z.string(),
  to: z.string(),
  messageId: z.string().optional(),
  content: z.string().optional(),
  metadata: z.record(z.string(), z.any()).optional()
});

// Specific event schemas
export const AgentIntentEventSchema = SwarmEventBaseSchema.extend({
  type: z.literal('agent_intent'),
  priority: z.number()
});

export const ChaseStartedEventSchema = SwarmEventBaseSchema.extend({
  type: z.literal('chase_started'),
  estimatedDuration: z.number()
});

export const ProximityTxStartEventSchema = SwarmEventBaseSchema.extend({
  type: z.literal('proximity_tx_start'),
  messageId: z.string(),
  content: z.string()
});

export const MessageDeliveredEventSchema = SwarmEventBaseSchema.extend({
  type: z.literal('message_delivered'),
  messageId: z.string(),
  content: z.string(),
  approachMs: z.number(),
  txMs: z.number()
});

export const ExchangeEndEventSchema = SwarmEventBaseSchema.extend({
  type: z.literal('exchange_end'),
  messageId: z.string().optional(),
  success: z.boolean(),
  duration: z.number()
});

// Agent Reply Intent schema (from backend)
export const AgentReplyIntentSchema = z.object({
  from: z.string(),
  to: z.string(),
  content: z.string(),
  correlation_id: z.string(),
  reply_to: z.string(),
  origin: z.string()
});

// LLM Ready event schema
export const LLMReadyEventSchema = z.object({
  ready: z.boolean(),
  timestamp: z.string().optional(),
  service: z.string().optional(),
  error: z.string().optional()
});

// LLM Error event schema
export const LLMErrorEventSchema = z.object({
  error: z.string(),
  timestamp: z.string().optional(),
  component: z.string().optional()
});

// Union type for all swarm events
export const SwarmEventSchema = z.discriminatedUnion('type', [
  AgentIntentEventSchema,
  ChaseStartedEventSchema,
  ProximityTxStartEventSchema,
  MessageDeliveredEventSchema,
  ExchangeEndEventSchema
]);

// Type exports
export type AgentIntentEvent = z.infer<typeof AgentIntentEventSchema>;
export type ChaseStartedEvent = z.infer<typeof ChaseStartedEventSchema>;
export type ProximityTxStartEvent = z.infer<typeof ProximityTxStartEventSchema>;
export type MessageDeliveredEvent = z.infer<typeof MessageDeliveredEventSchema>;
export type ExchangeEndEvent = z.infer<typeof ExchangeEndEventSchema>;
export type AgentReplyIntent = z.infer<typeof AgentReplyIntentSchema>;
export type LLMReadyEvent = z.infer<typeof LLMReadyEventSchema>;
export type LLMErrorEvent = z.infer<typeof LLMErrorEventSchema>;
export type SwarmEvent = z.infer<typeof SwarmEventSchema>;

// Validation helper with detailed error logging
export function validateSwarmEvent(event: unknown, eventType?: string): SwarmEvent | null {
  try {
    // If we know the event type, use the specific schema
    if (eventType) {
      switch (eventType) {
        case 'agent_intent':
          return AgentIntentEventSchema.parse(event);
        case 'chase_started':
          return ChaseStartedEventSchema.parse(event);
        case 'proximity_tx_start':
          return ProximityTxStartEventSchema.parse(event);
        case 'message_delivered':
          return MessageDeliveredEventSchema.parse(event);
        case 'exchange_end':
          return ExchangeEndEventSchema.parse(event);
        default:
          console.warn(`[SwarmEventValidation] Unknown event type: ${eventType}`);
          return null;
      }
    }
    
    // Otherwise try the union schema
    return SwarmEventSchema.parse(event);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const zodError = error as z.ZodError;
      console.error('[SwarmEventValidation] Validation failed:', {
        eventType,
        payload: event,
        errors: zodError.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
          code: issue.code
        }))
      });
    } else {
      console.error('[SwarmEventValidation] Unexpected error:', error);
    }
    return null;
  }
}

// Validation helper for agent reply intents
export function validateAgentReplyIntent(intent: unknown): AgentReplyIntent | null {
  try {
    return AgentReplyIntentSchema.parse(intent);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const zodError = error as z.ZodError;
      console.error('[AgentReplyIntentValidation] Validation failed:', {
        payload: intent,
        errors: zodError.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
          code: issue.code
        }))
      });
    } else {
      console.error('[AgentReplyIntentValidation] Unexpected error:', error);
    }
    return null;
  }
}

// Validation helper for LLM ready events
export function validateLLMReadyEvent(event: unknown): LLMReadyEvent | null {
  try {
    return LLMReadyEventSchema.parse(event);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const zodError = error as z.ZodError;
      console.error('[LLMReadyValidation] Validation failed:', {
        payload: event,
        errors: zodError.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
          code: issue.code
        }))
      });
    } else {
      console.error('[LLMReadyValidation] Unexpected error:', error);
    }
    return null;
  }
}

// Validation helper for LLM error events
export function validateLLMErrorEvent(event: unknown): LLMErrorEvent | null {
  try {
    return LLMErrorEventSchema.parse(event);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const zodError = error as z.ZodError;
      console.error('[LLMErrorValidation] Validation failed:', {
        payload: event,
        errors: zodError.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
          code: issue.code
        }))
      });
    } else {
      console.error('[LLMErrorValidation] Unexpected error:', error);
    }
    return null;
  }
}