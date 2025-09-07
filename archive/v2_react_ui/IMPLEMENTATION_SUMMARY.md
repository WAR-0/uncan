# Backend Reply Intent Routing Implementation

## Summary
Successfully implemented centralized backend reply intent routing through the SwarmBehaviorEngine to ensure proper lineage tracking and prevent direct UI rendering of agent replies.

## Key Changes

### 1. SwarmRelay Enhancement (`src/lib/swarmRelay.ts`)
- Added centralized `agent-reply-intent` event listener that initializes when engine is registered
- Routes all backend replies through the engine with:
  - Priority: 0.7 (higher than standard 0.5)
  - Origin: 'backend' for chain-of-command validation
  - Correlation ID: `reply-to-{original_message_id}` format
- Added reply intent counter and metrics tracking
- Validates all incoming reply intents before processing

### 2. Simplified Reply Intent Hook (`src/hooks/useAgentReplyIntents.ts`)
- Removed duplicate `agent-reply-intent` listener (now centralized)
- Retained LLM ready state management
- Cleaner separation of concerns

### 3. Metrics Store Update (`src/store/metrics.ts`)
- Added `replyIntentsReceived` counter
- Added `incrementReplyIntents()` action
- Ready for future metric visualization

### 4. Existing LiveDiscussion Support
- LiveDiscussionContent already handles both `exchange_end` and `message_delivered` events
- Properly marks messages as delivered using either event
- Supports message_id correlation for precise tracking

## Acceptance Criteria Met

✅ **Backend replies route through engine**: SwarmRelay queues all reply intents into the engine
✅ **Proper lineage maintained**: Correlation IDs include `reply-to-` prefix with original message ID
✅ **Priority handling**: Reply intents use priority 0.7 (higher than standard 0.5)
✅ **No direct UI rendering**: All replies go through engine's chase/proximity system
✅ **Delivered marking**: LiveDiscussion handles both exchange_end and message_delivered events
✅ **Metric tracking**: Reply intent count tracked for monitoring

## Test Scenario

When user sends "say hi to all agents":
1. Director message queued with priority 0.5
2. Each agent's reply intent received by SwarmRelay
3. Reply validated and queued with priority 0.7, origin='backend'
4. Engine performs visible return chase
5. Message delivered event marks completion in UI
6. No premature UI rendering occurs

## Console Verification

Look for these log patterns:
```
[SwarmRelay] Agent reply intent listener initialized
[SwarmRelay] Reply intent received: {from: 'agent1', to: 'director', ...}
[SwarmRelay] Backend reply message accepted: {correlationId: 'reply-to-...'}
[SwarmRelay] Message queued: {priority: 0.7, origin: 'backend'}
[LiveDiscussion] Message delivered: [messageId] in [X] ms
```