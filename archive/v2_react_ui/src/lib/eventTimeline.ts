import { SwarmEvent, SwarmEventBus } from '@/components/SwarmVisualization/swarm-events';
import { validateSwarmEvent } from '@/components/SwarmVisualization/swarm-event-validation';
let invoke: any = async () => { throw new Error('tauri invoke unavailable in web build'); };
try {
  // Lazy require to avoid type resolution in pure web builds
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  invoke = require('@tauri-apps/api/tauri').invoke;
} catch {}
import type { EventV1 } from '@/types/eventsV1';

export interface TimelineEvent extends SwarmEvent {
  capturedAt: number;
  source: 'swarm' | 'tauri' | 'replay';
}

export interface TimelineExport {
  version: '1.0';
  exportedAt: string;
  events: TimelineEvent[];
  metadata: {
    totalEvents: number;
    duration: number;
    startTime: string;
    endTime: string;
  };
}

export interface RedactionConfig {
  enabled: boolean;
  patterns?: string[];
  fields?: string[];
  redactSensitive?: boolean;
}

class EventTimelineClass {
  private ringBuffer: TimelineEvent[] = [];
  private maxBufferSize = 2000;
  private isRecording = true;
  private replayInProgress = false;
  
  constructor() {
    this.setupSwarmEventCapture();
    this.setupTauriEventCapture();
  }

  private setupSwarmEventCapture() {
    SwarmEventBus.onAll((event) => {
      if (this.isRecording && !this.replayInProgress) {
        this.addEvent({
          ...event,
          capturedAt: Date.now(),
          source: 'swarm'
        });
      }
    });
  }

  private setupTauriEventCapture() {
    if (typeof window !== 'undefined' && (window as any).__TAURI__) {
      import('@tauri-apps/api/event').then(({ listen }) => {
        const tauriEvents = [
          'agent-reply-intent',
          'llm_ready',
          'agent-communication',
          'agent-status-update',
          'project-context-updated'
        ];

        tauriEvents.forEach(eventName => {
          listen(eventName, (event) => {
            if (this.isRecording && !this.replayInProgress) {
              this.addEvent({
                type: 'agent_intent' as any,
                timestamp: Date.now(),
                realTimestamp: new Date().toISOString(),
                from: 'tauri',
                to: 'ui',
                content: JSON.stringify(event.payload),
                metadata: {
                  tauriEvent: eventName,
                  payload: event.payload
                },
                capturedAt: Date.now(),
                source: 'tauri'
              });
            }
          });
        });
      });
    }
  }

  private addEvent(event: TimelineEvent) {
    this.ringBuffer.push(event);
    
    if (this.ringBuffer.length > this.maxBufferSize) {
      this.ringBuffer.shift();
    }
  }

  public getEvents(): TimelineEvent[] {
    return [...this.ringBuffer];
  }

  public exportTimeline(): TimelineExport {
    const events = this.getEvents();
    const startTime = events[0]?.realTimestamp || new Date().toISOString();
    const endTime = events[events.length - 1]?.realTimestamp || new Date().toISOString();
    const duration = events.length > 0 
      ? events[events.length - 1].capturedAt - events[0].capturedAt 
      : 0;

    return {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      events,
      metadata: {
        totalEvents: events.length,
        duration,
        startTime,
        endTime
      }
    };
  }

  public downloadTimeline() {
    const timeline = this.exportTimeline();
    const blob = new Blob([JSON.stringify(timeline, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `timeline-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  public async exportToNDJSON(redactionConfig?: RedactionConfig): Promise<string> {
    const events = this.getEvents();
    const redact = redactionConfig?.enabled ?? true;
    
    const ndjsonLines = events.map(event => {
      const eventCopy = { ...event };
      
      if (redact) {
        eventCopy.content = this.redactContent(eventCopy.content, redactionConfig);
        if (eventCopy.metadata) {
          eventCopy.metadata = this.redactMetadata(eventCopy.metadata, redactionConfig);
        }
      }
      
      return JSON.stringify(eventCopy);
    });
    
    return ndjsonLines.join('\n');
  }

  private redactContent(content: any, config?: RedactionConfig): any {
    if (typeof content === 'string') {
      let redacted = content;
      
      // Redact common sensitive patterns
      const patterns = config?.patterns || [
        /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g, // emails
        /\b(?:\d{4}[-\s]?){3}\d{4}\b/g, // credit cards
        /\b\d{3}-\d{2}-\d{4}\b/g, // SSN
        /Bearer\s+[A-Za-z0-9\-._~+/]+/g, // Bearer tokens
        /[a-zA-Z0-9]{40,}/g // API keys
      ];
      
      patterns.forEach(pattern => {
        redacted = redacted.replace(pattern, '[REDACTED]');
      });
      
      return redacted;
    }
    
    if (typeof content === 'object' && content !== null) {
      const redacted = { ...content };
      Object.keys(redacted).forEach(key => {
        if (config?.fields?.includes(key)) {
          redacted[key] = '[REDACTED]';
        } else {
          redacted[key] = this.redactContent(redacted[key], config);
        }
      });
      return redacted;
    }
    
    return content;
  }

  private redactMetadata(metadata: any, config?: RedactionConfig): any {
    const sensitiveFields = config?.fields || ['password', 'token', 'secret', 'api_key', 'apiKey', 'authorization'];
    const redacted = { ...metadata };
    
    Object.keys(redacted).forEach(key => {
      const lowerKey = key.toLowerCase();
      if (sensitiveFields.some(field => lowerKey.includes(field.toLowerCase()))) {
        redacted[key] = '[REDACTED]';
      } else if (typeof redacted[key] === 'object' && redacted[key] !== null) {
        redacted[key] = this.redactMetadata(redacted[key], config);
      }
    });
    
    return redacted;
  }

  public async saveToFile(format: 'json' | 'ndjson' = 'ndjson', redactionConfig?: RedactionConfig): Promise<void> {
    try {
      let content: string;
      let filename: string;
      
      if (format === 'ndjson') {
        content = await this.exportToNDJSON(redactionConfig);
        filename = `timeline-${Date.now()}.ndjson`;
      } else {
        const timeline = this.exportTimeline();
        content = JSON.stringify(timeline, null, 2);
        filename = `timeline-${Date.now()}.json`;
      }
      
      // Use Tauri to save file
      await invoke('timeline_export', {
        content,
        filename,
        redactionEnabled: redactionConfig?.enabled ?? true
      });
      
      console.log(`[EventTimeline] Exported ${this.ringBuffer.length} events to ${filename}`);
    } catch (error) {
      console.error('[EventTimeline] Failed to save timeline:', error);
      throw error;
    }
  }

  public async replayTimeline(timeline: TimelineExport, speed: number = 1) {
    if (this.replayInProgress) {
      console.warn('[EventTimeline] Replay already in progress');
      return;
    }

    this.replayInProgress = true;
    console.log(`[EventTimeline] Starting replay of ${timeline.events.length} events at ${speed}x speed`);

    for (let i = 0; i < timeline.events.length; i++) {
      const event = timeline.events[i];
      const nextEvent = timeline.events[i + 1];
      
      SwarmEventBus.emit({
        ...event,
        metadata: {
          ...event.metadata,
          isReplay: true,
          originalTimestamp: event.timestamp
        }
      });

      this.addEvent({
        ...event,
        capturedAt: Date.now(),
        source: 'replay'
      });

      if (nextEvent) {
        const delay = (nextEvent.capturedAt - event.capturedAt) / speed;
        if (delay > 0) {
          await new Promise(resolve => setTimeout(resolve, Math.min(delay, 5000)));
        }
      }
    }

    this.replayInProgress = false;
    console.log('[EventTimeline] Replay completed');
  }

  public loadTimelineFromFile(): Promise<TimelineExport> {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json';
      
      input.onchange = async (e) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (!file) {
          reject(new Error('No file selected'));
          return;
        }

        try {
          const text = await file.text();
          const timeline = JSON.parse(text) as TimelineExport;
          
          if (timeline.version !== '1.0') {
            throw new Error(`Unsupported timeline version: ${timeline.version}`);
          }
          
          resolve(timeline);
        } catch (error) {
          reject(error);
        }
      };

      input.click();
    });
  }

  public clear() {
    this.ringBuffer = [];
  }

  public setRecording(enabled: boolean) {
    this.isRecording = enabled;
  }

  public getBufferSize(): number {
    return this.ringBuffer.length;
  }

  public isReplayActive(): boolean {
    return this.replayInProgress;
  }
}

export const EventTimeline = new EventTimelineClass();