// A minimal typed UI event bus for cross-component communication
// Keeps event wiring centralized and reduces duplicate window listeners

type UIEventMap = {
  'agents:updated': { source?: string };
  'layout:right-panel:open': { tabId: 'director-chat' | 'live-discussion' | 'agents' };
  'layout:right-panel:close': {};
  'swarm:agent-clicked': { agentId: string };
  'swarm:thread-clicked': { a: string; b: string; threadKey: string };
  'swarm:focus-agent': { agentId: string };
  'swarm:focus-pair': { a: string; b: string };
  // Extend as needed
};

type EventKey = keyof UIEventMap;
type EventHandler<K extends EventKey> = (payload: UIEventMap[K]) => void;

class EventBus {
  private listeners: { [K in EventKey]?: Set<EventHandler<K>> } = {} as any;

  on<K extends EventKey>(event: K, handler: EventHandler<K>): () => void {
    const set = (this.listeners[event] as Set<EventHandler<K>>) || new Set();
    set.add(handler);
    this.listeners[event] = set as any;
    return () => {
      set.delete(handler);
    };
  }

  emit<K extends EventKey>(event: K, payload: UIEventMap[K]): void {
    const set = this.listeners[event] as Set<EventHandler<K>> | undefined;
    if (!set || set.size === 0) return;
    for (const handler of Array.from(set)) {
      try {
        handler(payload);
      } catch (err) {
        console.warn(`[UIEventBus] handler error for ${String(event)}`, err);
      }
    }
  }
}

export const UIEventBus = new EventBus();


