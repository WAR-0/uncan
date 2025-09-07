import { useEffect, useState, useRef } from 'react';
import { listen, UnlistenFn } from '@tauri-apps/api/event';
import { AppEvent, EventEnvelope } from '../types/backend-events';
import { useChatStore } from '../store/chat';
import { useTerminalStore } from '../store/terminal';
import { useAgentStore } from '../store/agents';
import { useConnectionStore } from '../store/connection';
import { useAppStore } from '../store';
import { WorkOrderEdge, LeaseOverlay } from '../types/orchestration-mvp';
import { activityLogger } from '@/utils/activityLogger';

export function useBackendSync() {
  const [isConnected, setIsConnected] = useState(true);
  const [lastEventTime, setLastEventTime] = useState<Date>(new Date());
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const eventCountRef = useRef(0);

  useEffect(() => {
    let unsubscribe: UnlistenFn | null = null;
    const wsUnsubscribes: UnlistenFn[] = [];

    const setupListener = async () => {
      try {
        // Listen for backend state updates
        unsubscribe = await listen<EventEnvelope>('app-state-update', (event) => {
          const envelope = event.payload;
          const appEvent = envelope.event;
          
          // Update connection status
          setIsConnected(true);
          setLastEventTime(new Date());
          eventCountRef.current++;
          
          // Clear reconnect timeout
          if (reconnectTimeoutRef.current) {
            clearTimeout(reconnectTimeoutRef.current);
            reconnectTimeoutRef.current = null;
          }

          // Log event for debugging
          activityLogger.debug('BackendSync', `Event #${envelope.metadata.sequence}: ${appEvent.type}`);

          // Dispatch to appropriate store based on event type
          switch (appEvent.type) {
            // Chat events
            case 'ChatMessageAdded':
              useChatStore.getState().addMessage(
                appEvent.payload.conversation_id,
                appEvent.payload.message
              );
              break;
              
            case 'ChatConversationCreated':
              useChatStore.getState().addConversation(appEvent.payload.conversation);
              break;
              
            case 'ChatConversationDeleted':
              useChatStore.getState().deleteConversation(appEvent.payload.conversation_id);
              break;
              
            case 'ChatProviderSettingsUpdated':
              useChatStore.getState().updateProviderSettings(appEvent.payload.settings);
              break;
              
            case 'ChatCacheCleared':
              console.info(`[BackendSync] Chat cache cleared: ${appEvent.payload.cleared_count} items`);
              break;

            // Terminal events
            case 'TerminalOutputReceived':
              useTerminalStore.getState().appendOutput(
                appEvent.payload.session_id,
                appEvent.payload.output,
                appEvent.payload.output_type
              );
              break;
              
            case 'TerminalCommandExecuted':
              useTerminalStore.getState().setExecutingCommand(
                appEvent.payload.session_id,
                appEvent.payload.command,
                appEvent.payload.working_directory
              );
              break;
              
            case 'TerminalCommandCompleted':
              useTerminalStore.getState().setCommandCompleted(
                appEvent.payload.session_id,
                appEvent.payload.exit_code,
                appEvent.payload.duration_ms
              );
              break;
              
            case 'TerminalSessionCreated':
              useTerminalStore.getState().addSession(appEvent.payload.session);
              break;
              
            case 'TerminalSessionClosed':
              useTerminalStore.getState().closeSession(appEvent.payload.session_id);
              break;
              
            case 'TerminalExecutionStateChanged':
              useTerminalStore.getState().setExecutionState(
                appEvent.payload.session_id,
                appEvent.payload.new_state
              );
              break;

            // Orchestration events
            case 'AgentRegistered':
              // TODO: Implement agent registration in store
              console.log('[BackendSync] Agent registered:', appEvent.payload);
              break;
              
            case 'AgentStatusChanged':
              // Map backend AgentStatus to store's status type
              const statusMap: Record<string, 'connected' | 'disconnected' | 'error'> = {
                'Idle': 'connected',
                'Working': 'connected',
                'Waiting': 'connected',
                'Error': 'error',
                'Offline': 'disconnected'
              };
              const statusType = appEvent.payload.new_status.type || 'Offline';
              useAgentStore.getState().updateAgent(
                appEvent.payload.agent_id,
                { status: statusMap[statusType] || 'disconnected' }
              );
              break;
              
            case 'AgentActionStarted':
              // TODO: Implement agent action tracking in store
              console.log('[BackendSync] Agent action started:', appEvent.payload);
              break;
              
            case 'AgentActionCompleted':
              // TODO: Implement agent action tracking in store
              console.log('[BackendSync] Agent action completed:', appEvent.payload);
              break;
              
            case 'TaskCreated':
              // Map backend Task to DirectorTask
              const task = appEvent.payload.task;
              const directorTask = {
                task_id: task.id,
                description: task.description || task.name,
                dependencies: task.dependencies,
                assigned_to: task.assigned_agent || null,
                status: task.status.type === 'Pending' ? 'unassigned' as const :
                        task.status.type === 'InProgress' ? 'in_progress' as const :
                        task.status.type === 'Completed' ? 'completed' as const :
                        task.status.type === 'Failed' ? 'blocked' as const : 'unassigned' as const,
                estimated_complexity: task.priority === 'Critical' || task.priority === 'High' ? 'high' as const :
                                     task.priority === 'Medium' ? 'medium' as const : 'low' as const,
                required_context: [],
                deliverables: [],
                created_at: task.created_at,
                updated_at: task.created_at
              };
              useAgentStore.getState().addTasks([directorTask]);
              break;
              
            case 'TaskStatusChanged':
              // Map backend TaskStatus to DirectorTask status
              const newStatus = appEvent.payload.new_status;
              const mappedStatus = newStatus.type === 'Pending' ? 'unassigned' as const :
                                  newStatus.type === 'InProgress' ? 'in_progress' as const :
                                  newStatus.type === 'Completed' ? 'completed' as const :
                                  newStatus.type === 'Failed' ? 'blocked' as const : 'unassigned' as const;
              useAgentStore.getState().updateTask(
                appEvent.payload.task_id,
                { status: mappedStatus }
              );
              break;
              
            case 'AnalysisCompleted':
              // TODO: Implement analysis result storage
              console.log('[BackendSync] Analysis completed:', appEvent.payload.analysis);
              break;
              
            case 'OrchestrationModeChanged':
              // TODO: Implement orchestration mode in store
              console.log('[BackendSync] Orchestration mode changed:', appEvent.payload.new_mode);
              break;

            // WorkOrder events (no dedicated store yet; just log for now)
            case 'WorkOrderCreated': {
              const wo = appEvent.payload.work_order;
              useAppStore.getState().upsertWorkOrder(wo as any);
              // derive edges from deps
              const edges: WorkOrderEdge[] = (wo.deps || []).map((dep: string) => ({ from: dep, to: wo.id, ready: false }));
              if (edges.length > 0) {
                const existing = useAppStore.getState().edges;
                useAppStore.getState().setEdges([...existing, ...edges]);
              }
              break;
            }
            case 'WorkOrderUpdated': {
              useAppStore.getState().upsertWorkOrder(appEvent.payload.work_order as any);
              break;
            }
            case 'WorkOrderStatusChanged': {
              useAppStore.getState().setWorkOrderStatus(appEvent.payload.work_order_id, appEvent.payload.new_status as any);
              break;
            }
            case 'WorkOrdersReady': {
              useAppStore.getState().markReadyEdges(appEvent.payload.work_order_ids);
              break;
            }

            // Lease events
            case 'LeaseGranted': {
              const lease: LeaseOverlay = {
                path: appEvent.payload.path,
                holder: appEvent.payload.holder,
                mode: 'Write',
                ttlIso: appEvent.payload.ttl,
                workOrderId: appEvent.payload.work_order,
              };
              useAppStore.getState().setLeaseOverlay(lease);
              break;
            }
            case 'LeaseDenied': {
              const lease: LeaseOverlay = {
                path: appEvent.payload.path,
                holder: appEvent.payload.holder,
                mode: 'Write',
                ttlIso: new Date(Date.now() + 30_000).toISOString(),
                workOrderId: appEvent.payload.work_order,
              };
              useAppStore.getState().setLeaseOverlay(lease);
              break;
            }
            case 'LeaseExpired': {
              useAppStore.getState().removeLeaseByPath(appEvent.payload.path);
              break;
            }

            // Scheduler/turn events
            case 'SchedulerTick':
              activityLogger.debug('Scheduler', 'Tick', appEvent.payload);
              break;
            case 'TurnUpdate':
              activityLogger.debug('Scheduler', 'Turn update', appEvent.payload);
              break;
            case 'TurnCompleted':
              activityLogger.debug('Scheduler', 'Turn completed', appEvent.payload);
              break;
            case 'MetricsSnapshot':
              try {
                // TODO: Convert to dynamic import or regular import
                // const { useMetricsStore } = await import('../store/metrics')
                // useMetricsStore.getState().setSummary(appEvent.payload.summary)
                console.log('[BackendSync] Metrics snapshot:', appEvent.payload.summary)
              } catch (e) {
                activityLogger.debug('Metrics', 'Snapshot (store unavailable)', appEvent.payload.summary)
              }
              break;

            // System events
            case 'StateError':
              console.error(`[BackendSync] State error in ${appEvent.payload.domain}:`, 
                appEvent.payload.error, appEvent.payload.context);
              useConnectionStore.getState().addError({
                domain: appEvent.payload.domain,
                error: appEvent.payload.error,
                context: appEvent.payload.context,
                timestamp: new Date().toISOString(),
              });
              break;
              
            case 'StateInitialized':
              console.info(`[BackendSync] State initialized: ${appEvent.payload.domain}`);
              useConnectionStore.getState().setDomainInitialized(appEvent.payload.domain);
              break;
              
            default:
              activityLogger.warning('BackendSync', 'Unknown event type', { type: (appEvent as any).type });
          }
        });

        // Additional lightweight WebSocket-forwarded channels
        // 1) AMP messages
        wsUnsubscribes.push(await listen('ws-forward-amp', (ev) => {
          try {
            const msg: any = ev.payload;
            if (msg?.message_type === 'AMP') {
              const thread = msg.conversation_id;
              let envelope: any = {};
              try { envelope = JSON.parse(msg.content || '{}'); } catch {}
              const kind = envelope?.intent?.kind || 'Unknown';
              activityLogger.info('AMP', `AMP ${kind} from ${msg.from_agent} → ${msg.to_agent}`, { thread, envelope });
            }
          } catch (e) {
            activityLogger.error('AMP', 'Failed to process ws-forward-amp', e);
          }
        }));

        // 2) Minimal WorkOrder status deltas
        wsUnsubscribes.push(await listen('ws-forward-workorder-status', (ev) => {
          const p: any = ev.payload || {};
          if (p.id && p.new_status) {
            useAppStore.getState().setWorkOrderStatus(p.id, p.new_status);
            activityLogger.debug('WorkOrders', `Status ${p.id} → ${p.new_status}`, { seq: p.seq, ts: p.ts });
          }
        }));

        // 3) Ready snapshot for edges
        wsUnsubscribes.push(await listen('ws-forward-workorders-ready', (ev) => {
          const p: any = ev.payload || {};
          const ids: string[] = p.ids || [];
          if (ids.length > 0) {
            useAppStore.getState().markReadyEdges(ids);
            activityLogger.debug('WorkOrders', 'Ready snapshot (ws)', { ids, seq: p.seq });
          }
        }));

        // Set up connection monitoring
        const checkConnection = () => {
          const now = new Date();
          const timeSinceLastEvent = now.getTime() - lastEventTime.getTime();
          
          // If no event in 30 seconds, consider disconnected
          if (timeSinceLastEvent > 30000) {
            setIsConnected(false);
            useConnectionStore.getState().setConnectionStatus('disconnected');
          }
        };

        // Check connection every 10 seconds
        const connectionInterval = setInterval(checkConnection, 10000);

        return () => {
          clearInterval(connectionInterval);
          if (reconnectTimeoutRef.current) {
            clearTimeout(reconnectTimeoutRef.current);
          }
          wsUnsubscribes.forEach((fn) => {
            try { fn(); } catch {}
          });
        };
      } catch (error) {
        activityLogger.error('BackendSync', 'Failed to setup event listener', error);
        setIsConnected(false);
        useConnectionStore.getState().setConnectionStatus('error');
      }
    };

    setupListener();

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [lastEventTime]);

  return {
    isConnected,
    lastEventTime,
    eventCount: eventCountRef.current,
  };
}

// Hook to use in the main App component
export function useBackendSyncInitializer() {
  const { isConnected, lastEventTime, eventCount } = useBackendSync();

  useEffect(() => {
    // Update global connection store
    useConnectionStore.getState().setConnectionStatus(
      isConnected ? 'connected' : 'disconnected'
    );
    useConnectionStore.getState().setLastEventTime(lastEventTime);
    useConnectionStore.getState().setEventCount(eventCount);
  }, [isConnected, lastEventTime, eventCount]);

  return { isConnected };
}