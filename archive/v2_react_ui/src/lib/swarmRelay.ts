// swarmRelay.ts
// Single UI-level entry point to enqueue communications into the SwarmBehaviorEngine

import type { SwarmBehaviorEngine } from '@/components/SwarmVisualization/swarm-behavior-engine'
import { SwarmEventBus, SwarmEvent, SwarmEventType } from '@/components/SwarmVisualization/swarm-events'
import { validateEvent, AgentIntentEvent, type EventV1 } from '@/types/eventsV1'
import { listen } from '@tauri-apps/api/event'
import { validateAgentReplyIntent } from '@/components/SwarmVisualization/swarm-event-validation'

interface CommunicationParams {
  from: string
  to: string
  content: string
  priority?: number
  type?: string
  correlationId?: string
  origin?: string
}

class SwarmRelayClass {
  private getEngine: (() => SwarmBehaviorEngine | null) | null = null
  private messageIdCounter = 0
  private replyIntentListener: (() => void) | null = null
  private replyIntentsReceived = 0

  /**
   * Register a function that returns the current SwarmBehaviorEngine instance
   * Called once when the engine is created in SwarmVisualizationR3F
   */
  registerEngine(getter: () => SwarmBehaviorEngine | null): void {
    this.getEngine = getter
    console.log('[SwarmRelay] Engine registered')
    
    // Initialize backend reply intent listener
    this.initializeReplyIntentListener()
  }

  /**
   * Initialize listener for backend agent reply intents
   * Routes replies back through the engine to maintain lineage
   */
  private async initializeReplyIntentListener(): Promise<void> {
    // Clean up any existing listener
    if (this.replyIntentListener) {
      this.replyIntentListener()
      this.replyIntentListener = null
    }

    try {
      this.replyIntentListener = await listen<{
        from: string
        to: string
        content: string
        correlation_id: string
        reply_to: string
        origin: string
      }>('agent-reply-intent', (event) => {
        // Validate the incoming intent
        const validatedIntent = validateAgentReplyIntent(event.payload)
        if (!validatedIntent) {
          console.error('[SwarmRelay] Invalid reply intent - validation failed')
          return
        }

        // Increment metrics
        this.replyIntentsReceived++
        console.log('[SwarmRelay] Reply intent received:', {
          from: validatedIntent.from,
          to: validatedIntent.to,
          correlationId: validatedIntent.correlation_id,
          replyTo: validatedIntent.reply_to,
          totalReceived: this.replyIntentsReceived
        })

        // Queue the reply through the engine with proper priority and lineage
        this.queueCommunication({
          from: validatedIntent.from,
          to: validatedIntent.to,
          content: validatedIntent.content,
          priority: 0.7, // Higher priority for replies as per requirements
          type: 'chat',
          correlationId: `reply-to-${validatedIntent.reply_to}`,
          origin: 'backend'
        })

        // Track metric internally - metrics are tracked via the store
        console.log('[SwarmRelay] Reply intent metrics:', {
          totalReceived: this.replyIntentsReceived
        })
      })

      console.log('[SwarmRelay] Agent reply intent listener initialized')
    } catch (error) {
      console.error('[SwarmRelay] Failed to initialize reply intent listener:', error)
    }
  }

  /**
   * Queue a communication message into the swarm engine
   * Returns a locally-generated clientMessageId for potential correlation
   */
  queueCommunication(params: CommunicationParams): { clientMessageId: string } {
    const clientMessageId = `msg-${Date.now()}-${++this.messageIdCounter}`
    
    if (!this.getEngine) {
      console.warn('[SwarmRelay] No engine registered yet')
      return { clientMessageId }
    }

    const engine = this.getEngine()
    if (!engine) {
      console.warn('[SwarmRelay] Engine not available')
      return { clientMessageId }
    }

    // CHAIN-OF-COMMAND GUARD: If origin is backend, require reply_to
    const origin = params.origin || 'ui-engine'
    if (origin === 'backend' && !params.correlationId?.startsWith('reply-to-')) {
      console.error('[CHAIN_GUARD] Backend-origin messages must have reply_to metadata:', {
        from: params.from,
        to: params.to,
        origin,
        correlationId: params.correlationId
      })
      return { clientMessageId }
    }

    // For backend origin messages, validate reply chain
    if (origin === 'backend' && params.correlationId?.startsWith('reply-to-')) {
      console.log('[SwarmRelay] Backend reply message accepted:', {
        from: params.from,
        to: params.to,
        correlationId: params.correlationId
      })
    }

    // Create v1 event structure for validation
    const v1Event = {
      schema_version: 1,
      type: 'agent-intent',
      event_id: crypto.randomUUID(),
      correlation_id: params.correlationId || clientMessageId,
      origin: origin === 'ui_engine' || origin === 'ui-engine' ? 'ui-engine' : 
               origin === 'backend' ? 'backend' : 'system',
      timestamp: Date.now(),
      data: {
        from: params.from,
        to: params.to,
        content: params.content,
        priority: params.priority ?? 0.5
      }
    }

    // Validate v1 event structure
    const validatedEvent = validateEvent(v1Event)
    if (!validatedEvent) {
      console.error('[SwarmRelay] Invalid v1 event structure:', v1Event)
      // Fall back to v0 format for compatibility
    } else {
      console.log('[SwarmRelay] V1 event validated successfully')
    }

    // Prepare message payload with origin and correlation_id (v0 compatible)
    const message = {
      content: params.content,
      type: params.type || 'chat',
      timestamp: new Date().toISOString(),
      clientMessageId,
      origin,
      correlation_id: params.correlationId || clientMessageId,
      reply_to: params.correlationId?.startsWith('reply-to-') ? 
        params.correlationId.replace('reply-to-', '') : undefined
    }

    // Queue the message with the engine
    // Priority defaults to 0.5 (medium) if not specified
    const priority = params.priority ?? 0.5
    
    try {
      engine.queueAgentMessage(params.from, params.to, message, priority)
      console.log('[SwarmRelay] Message queued:', {
        from: params.from,
        to: params.to,
        clientMessageId,
        priority,
        origin,
        v1Valid: !!validatedEvent
      })
    } catch (error) {
      console.error('[SwarmRelay] Failed to queue message:', error)
    }

    return { clientMessageId }
  }

  /**
   * Check if the engine is currently available
   */
  isEngineAvailable(): boolean {
    return !!(this.getEngine && this.getEngine())
  }

  /**
   * Subscribe to swarm events (re-exported from SwarmEventBus)
   */
  on(eventType: SwarmEventType, listener: (event: SwarmEvent) => void): () => void {
    return SwarmEventBus.on(eventType, listener)
  }

  /**
   * Subscribe to all swarm events
   */
  onAll(listener: (event: SwarmEvent) => void): () => void {
    return SwarmEventBus.onAll(listener)
  }

  /**
   * Get recent events from the event log
   */
  getRecentEvents(count?: number): SwarmEvent[] {
    return SwarmEventBus.getRecentEvents(count)
  }

  /**
   * Get reply intent metrics
   */
  getReplyIntentMetrics(): { received: number } {
    return {
      received: this.replyIntentsReceived
    }
  }

  /**
   * Clean up listeners on destroy
   */
  destroy(): void {
    if (this.replyIntentListener) {
      this.replyIntentListener()
      this.replyIntentListener = null
    }
  }
}

// Export singleton instance
export const SwarmRelay = new SwarmRelayClass()

// Re-export types for convenience
export type { SwarmEvent, SwarmEventType } from '@/components/SwarmVisualization/swarm-events'