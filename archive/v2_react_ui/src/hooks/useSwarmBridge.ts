// useSwarmBridge.ts
// DEPRECATED: Backend events should not be re-queued into the engine
// LiveDiscussion now consumes SwarmEventBus directly for engine events
// Backend agent-communication events are for display purposes only

import { useEffect } from 'react';

/**
 * @deprecated This bridge is disabled to prevent duplicate messages.
 * LiveDiscussion should consume SwarmEventBus for engine events.
 * Backend agent-communication events are display-only.
 */
export function useSwarmBridge() {
  useEffect(() => {
    // Bridge disabled - backend events should not trigger engine state changes
    console.log('[SwarmBridge] Bridge disabled - engine state managed internally');
  }, []);
}