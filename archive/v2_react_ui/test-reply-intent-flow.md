# Backend Reply Intent Flow Test

## Implementation Summary

The backend reply intent routing has been implemented to ensure replies go through the engine with proper lineage tracking.

### Changes Made:

1. **SwarmRelay (`src/lib/swarmRelay.ts`)**:
   - Added centralized listener for `agent-reply-intent` events
   - Routes replies through engine with priority 0.7 (higher than standard 0.5)
   - Maintains lineage with `reply-to-` correlation ID prefix
   - Tracks metric for reply intents received
   - Validates all incoming reply intents

2. **useAgentReplyIntents Hook (`src/hooks/useAgentReplyIntents.ts`)**:
   - Simplified to only manage LLM ready state
   - Removed duplicate reply intent listener (now centralized in SwarmRelay)

3. **Metrics Store (`src/store/metrics.ts`)**:
   - Added reply intent counter
   - Listens for metric events from SwarmRelay

4. **LiveDiscussionContent (`src/components/LiveDiscussionContent/LiveDiscussionContent.tsx`)**:
   - Already handles `exchange_end` and `message_delivered` events
   - Marks messages as delivered with either event
   - Supports message_id correlation for precise tracking

## Testing Checklist

### Test Scenario: "Say hi to all agents"

1. **Send Initial Message**:
   - Director sends "Say hi to all agents"
   - Should see messages queued in engine with priority 0.5

2. **Agent Reply Generation**:
   - Each agent generates a reply intent
   - Backend emits `agent-reply-intent` events

3. **Reply Intent Processing**:
   - SwarmRelay receives reply intents
   - Validates each intent
   - Queues with priority 0.7 and `reply-to-` correlation
   - Increments metric counter

4. **Engine Chase Behavior**:
   - Reply performs visible return chase
   - Approach phase with timing
   - Proximity transmission starts

5. **Message Delivery**:
   - `message_delivered` or `exchange_end` event emitted
   - LiveDiscussionContent marks message as delivered
   - Visual indicator updates (checkmark or similar)

## Validation Points

✅ Reply intents route through engine (not direct UI render)
✅ Priority 0.7 for replies (higher than standard 0.5)
✅ Correlation ID maintained with `reply-to-` prefix
✅ Origin marked as 'backend' for chain-of-command
✅ Metrics track reply intents received
✅ Messages marked as delivered on completion
✅ No premature UI rendering

## Console Log Patterns to Verify

```
[SwarmRelay] Agent reply intent listener initialized
[SwarmRelay] Reply intent received: {from: 'agent1', to: 'director', correlationId: '...', replyTo: '...', totalReceived: 1}
[SwarmRelay] Backend reply message accepted: {from: 'agent1', to: 'director', correlationId: 'reply-to-...'}
[SwarmRelay] Message queued: {from: 'agent1', to: 'director', priority: 0.7, origin: 'backend'}
[LiveDiscussion] Message delivered: [messageId] in [X] ms
```

## Edge Cases Handled

1. **Invalid Reply Intents**: Validated and dropped with error log
2. **Missing Reply-To**: Backend messages without reply_to rejected by chain guard
3. **Race Conditions**: Delivered status handles both exchange_end and message_delivered
4. **Message ID Correlation**: Supports both message_id and from/to pair matching