import { z } from 'zod'

// Base envelope for all events
export const EventEnvelopeV1 = z.object({
  schema_version: z.literal(1),
  event_id: z.string().uuid(),
  correlation_id: z.string().optional(),
  message_id: z.string().uuid().optional(),
  origin: z.enum(['ui-engine', 'backend', 'system']),
  timestamp: z.number().int().positive(),
  trace: z.object({
    attempt: z.number().int().min(0).optional(),
    path: z.array(z.string()).optional()
  }).optional()
})

// Event-specific data schemas
export const AgentIntentData = z.object({
  from: z.string(),
  to: z.string(),
  content: z.string(),
  priority: z.number().min(0).max(1).default(0.5)
})

export const ChaseStartedData = z.object({
  from: z.string(),
  to: z.string(),
  urgency: z.number().min(0).max(1),
  estimatedDuration: z.number().positive()
})

export const ProximityTxStartData = z.object({
  from: z.string(),
  to: z.string(),
  distance: z.number().nonnegative(),
  approachMs: z.number().nonnegative()
})

export const MessageDeliveredData = z.object({
  from: z.string(),
  to: z.string(),
  txMs: z.number().nonnegative(),
  directDelivery: z.boolean().default(false)
})

export const ExchangeEndData = z.object({
  from: z.string(),
  to: z.string(),
  success: z.boolean(),
  duration: z.number().nonnegative()
})

export const AgentReplyIntentData = z.object({
  from: z.string(),
  to: z.string(),
  reply_to: z.string(),
  content: z.string()
})

export const LlmReadyData = z.object({
  model: z.string(),
  rate_limit_rps: z.number().positive().optional()
})

export const MetricData = z.object({
  name: z.string(),
  value: z.number(),
  tags: z.record(z.string(), z.any()).optional()
})

// Complete event schemas with type discriminator
export const AgentIntentEvent = EventEnvelopeV1.extend({
  type: z.literal('agent-intent'),
  data: AgentIntentData
})

export const ChaseStartedEvent = EventEnvelopeV1.extend({
  type: z.literal('chase-started'),
  data: ChaseStartedData
})

export const ProximityTxStartEvent = EventEnvelopeV1.extend({
  type: z.literal('proximity-tx-start'),
  data: ProximityTxStartData
})

export const MessageDeliveredEvent = EventEnvelopeV1.extend({
  type: z.literal('message-delivered'),
  data: MessageDeliveredData
})

export const ExchangeEndEvent = EventEnvelopeV1.extend({
  type: z.literal('exchange-end'),
  data: ExchangeEndData
})

export const AgentReplyIntentEvent = EventEnvelopeV1.extend({
  type: z.literal('agent-reply-intent'),
  data: AgentReplyIntentData
})

export const LlmReadyEvent = EventEnvelopeV1.extend({
  type: z.literal('llm-ready'),
  data: LlmReadyData
})

export const MetricEvent = EventEnvelopeV1.extend({
  type: z.literal('metric'),
  data: MetricData
})

// Union of all event types
export const EventV1 = z.discriminatedUnion('type', [
  AgentIntentEvent,
  ChaseStartedEvent,
  ProximityTxStartEvent,
  MessageDeliveredEvent,
  ExchangeEndEvent,
  AgentReplyIntentEvent,
  LlmReadyEvent,
  MetricEvent
])

export type EventV1 = z.infer<typeof EventV1>

// Migration helper for v0 -> v1
const EVENT_TYPE_MAP: Record<string, string> = {
  'agent_intent': 'agent-intent',
  'chase_started': 'chase-started',
  'proximity_tx_start': 'proximity-tx-start',
  'message_delivered': 'message-delivered',
  'exchange_end': 'exchange-end',
  'agent_reply_intent': 'agent-reply-intent',
  'llm_ready': 'llm-ready'
}

export function migrateV0ToV1(event: any): EventV1 | null {
  try {
    const type = EVENT_TYPE_MAP[event.type] || event.type
    
    const base = {
      schema_version: 1 as const,
      type,
      event_id: event.event_id || event.id || crypto.randomUUID(),
      correlation_id: event.correlation_id || event.correlationId,
      message_id: event.message_id || event.messageId,
      origin: event.origin || 'backend',
      timestamp: event.timestamp || Date.now()
    }
    
    // Map data based on type
    let data: any = event.data || {}
    
    if (type === 'agent-intent') {
      data = {
        from: event.from || data.from,
        to: event.to || data.to,
        content: event.content || data.content,
        priority: event.priority || data.priority || 0.5
      }
    }
    // Add other type mappings as needed
    
    const migrated = { ...base, data }
    return EventV1.parse(migrated)
  } catch (e) {
    console.warn('[EventMigration] Failed to migrate v0 event:', e)
    return null
  }
}

// Validation with fallback
export function validateEvent(raw: unknown): EventV1 | null {
  // Try direct v1 parse
  const v1Result = EventV1.safeParse(raw)
  if (v1Result.success) {
    return v1Result.data
  }
  
  // Try migration from v0
  return migrateV0ToV1(raw)
}

// Type guards
export const isAgentIntent = (e: EventV1): e is z.infer<typeof AgentIntentEvent> => 
  e.type === 'agent-intent'
export const isChaseStarted = (e: EventV1): e is z.infer<typeof ChaseStartedEvent> => 
  e.type === 'chase-started'
export const isProximityTxStart = (e: EventV1): e is z.infer<typeof ProximityTxStartEvent> => 
  e.type === 'proximity-tx-start'
export const isMessageDelivered = (e: EventV1): e is z.infer<typeof MessageDeliveredEvent> => 
  e.type === 'message-delivered'
export const isExchangeEnd = (e: EventV1): e is z.infer<typeof ExchangeEndEvent> => 
  e.type === 'exchange-end'
export const isAgentReplyIntent = (e: EventV1): e is z.infer<typeof AgentReplyIntentEvent> => 
  e.type === 'agent-reply-intent'
export const isLlmReady = (e: EventV1): e is z.infer<typeof LlmReadyEvent> => 
  e.type === 'llm-ready'
export const isMetric = (e: EventV1): e is z.infer<typeof MetricEvent> => 
  e.type === 'metric'