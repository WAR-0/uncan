import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { invoke, listen } from '@/utils/tauriApi';
import { logInfo, logError } from '@/utils/activityLogger';
import { useAgents } from '@/store/agents';
import {
  WorkSession,
  SessionTask,
  CreateSessionRequest,
  CreateTaskRequest,
  UpdateTaskRequest,
  SessionProgress,
  AgentOption
} from '@/types/session';

interface SessionManagerProps {
  className?: string;
}

export function SessionManager({ className = '' }: SessionManagerProps) {
  // Core state
  const [currentSession, setCurrentSession] = useState<WorkSession | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<SessionProgress | null>(null);

  // UI state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showTaskBuilder, setShowTaskBuilder] = useState(false);
  const [newSessionData, setNewSessionData] = useState<Partial<CreateSessionRequest>>({});
  const [newTaskData, setNewTaskData] = useState<Partial<CreateTaskRequest>>({});

  // Form refs
  const goalInputRef = useRef<HTMLTextAreaElement>(null);
  const taskTitleRef = useRef<HTMLInputElement>(null);

  // Get agents for task assignment
  const { agents } = useAgents();

  // Available agents for dropdown
  const availableAgents: AgentOption[] = [
    { id: 'orchestration', name: 'Orchestration', worktree: 'orchestration', capabilities: ['planning', 'coordination'] },
    { id: 'terminal-engine', name: 'Terminal Engine', worktree: 'terminal-engine', capabilities: ['command execution'] },
    { id: 'react-ui', name: 'React UI', worktree: 'react-ui', capabilities: ['frontend', 'ui/ux'] },
    { id: 'context-analyzer', name: 'Context Analyzer', worktree: 'context-analyzer', capabilities: ['analysis', 'context'] },
    { id: 'chat-backend', name: 'Chat Backend', worktree: 'chat-backend', capabilities: ['backend', 'messaging'] },
    { id: 'testing', name: 'Testing', worktree: 'testing', capabilities: ['testing', 'qa'] },
    ...agents.map(agent => ({
      id: agent.id,
      name: agent.name,
      worktree: agent.worktree,
      capabilities: agent.capabilities
    }))
  ];

  // Load current session on mount
  useEffect(() => {
    loadCurrentSession();
    setupSessionListeners();
  }, []);

  // Auto-focus form elements
  useEffect(() => {
    if (showCreateModal && goalInputRef.current) {
      goalInputRef.current.focus();
    }
  }, [showCreateModal]);

  useEffect(() => {
    if (showTaskBuilder && taskTitleRef.current) {
      taskTitleRef.current.focus();
    }
  }, [showTaskBuilder]);

  const setupSessionListeners = async () => {
    try {
      // Listen for session updates
      await listen('session_updated', (event: any) => {
        const updatedSession = event.payload;
        setCurrentSession(prev => {
          if (!prev) return null;
          return {
            ...updatedSession,
            title: updatedSession.name, // Backend uses 'name' instead of 'title'
            tasks: prev.tasks || [],
            tasks_locked: prev.tasks_locked || false
          };
        });
        logInfo('SessionManager', 'Session updated', updatedSession);
      });

      // Listen for task updates
      await listen('task_updated', (event: any) => {
        const { session_id, task } = event.payload;
        if (currentSession?.id === session_id) {
          setCurrentSession(prev => prev ? {
            ...prev,
            tasks: prev.tasks.map(t => t.id === task.id ? task : t)
          } : null);
        }
      });

      // Listen for progress updates
      await listen('session_progress_updated', (event: any) => {
        const progressData = event.payload;
        setProgress(progressData);
      });
    } catch (error) {
      logError('SessionManager', 'Failed to setup listeners', error);
    }
  };

  const loadCurrentSession = async () => {
    setIsLoading(true);
    setError(null);

    try {
      console.log('Loading current session...');
      const session = await invoke('get_current_session');
      console.log('Session loaded:', session);
      
      if (session) {
        // Load tasks for this session
        let tasks = [];
        try {
          const backendTasks = await invoke('get_session_tasks', { sessionId: session.id });
          // Transform backend tasks to frontend format
          tasks = backendTasks.map((task: any) => ({
            ...task,
            title: task.description, // Backend uses description as the main text
            description: task.metadata?.detailed_description,
            assigned_agent: task.agent_id,
            estimated_duration: task.metadata?.estimated_duration,
            status: task.status || 'pending',
            priority: task.priority || 'medium',
            created_at: new Date(task.created_at || Date.now()),
            updated_at: new Date(task.updated_at || task.created_at || Date.now())
          }));
        } catch (error) {
          logError('SessionManager', 'Failed to load tasks', error);
        }
        
        // Backend returns session without tasks array, so we need to add it
        const sessionWithTasks = {
          ...session,
          title: session.name, // Backend uses 'name' instead of 'title'
          tasks,
          tasks_locked: false
        };
        setCurrentSession(sessionWithTasks);
        
        // Try to get progress data, but don't fail if it errors
        try {
          const progressData = await invoke('get_session_progress', { sessionId: session.id });
          setProgress(progressData);
        } catch (progressError) {
          logError('SessionManager', 'Failed to load session progress', progressError);
          // Set default progress if we can't load it
          setProgress({
            session_id: session.id,
            total_tasks: tasks.length,
            completed_tasks: tasks.filter((t: any) => t.status === 'completed').length,
            in_progress_tasks: tasks.filter((t: any) => t.status === 'in_progress').length,
            blocked_tasks: tasks.filter((t: any) => t.status === 'blocked').length,
            completion_percentage: tasks.length > 0 
              ? (tasks.filter((t: any) => t.status === 'completed').length / tasks.length) * 100 
              : 0
          });
        }
      } else {
        setCurrentSession(null);
      }
    } catch (error: any) {
      console.error('Error loading session:', error);
      if (error.message?.includes('No active session')) {
        setCurrentSession(null);
        setProgress(null);
      } else {
        setError(`Failed to load session: ${error.message || 'Unknown error'}`);
        logError('SessionManager', 'Failed to load current session', error);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const createSession = async () => {
    if (!newSessionData.title || !newSessionData.goal) {
      setError('Title and goal are required');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const request = {
        name: newSessionData.title, // Backend expects 'name' not 'title'
        goal: newSessionData.goal,
        metadata: newSessionData.description ? { description: newSessionData.description } : undefined
      };

      const session = await invoke('create_session', { request });
      // Backend returns session without tasks array, so we need to add it
      const sessionWithTasks = {
        ...session,
        title: session.name, // Backend uses 'name' instead of 'title'
        tasks: [],
        tasks_locked: false
      };
      setCurrentSession(sessionWithTasks);
      setShowCreateModal(false);
      setNewSessionData({});
      
      logInfo('SessionManager', 'Session created', session);
      
      // Emit event for other components
      if (session) {
        await invoke('emit_event', {
          event: 'session_created',
          payload: session
        });
      }
    } catch (error: any) {
      setError(`Failed to create session: ${error.message || 'Unknown error'}`);
      logError('SessionManager', 'Failed to create session', error);
    } finally {
      setIsLoading(false);
    }
  };

  const updateSessionStatus = async (status: WorkSession['status']) => {
    if (!currentSession) return;

    try {
      const updatedSession = await invoke('update_session', { 
        sessionId: currentSession.id,
        request: {
          status
        }
      });
      // Backend returns session without tasks array, so we need to preserve existing tasks
      const sessionWithTasks = {
        ...updatedSession,
        title: updatedSession.name, // Backend uses 'name' instead of 'title'
        tasks: currentSession.tasks || [],
        tasks_locked: currentSession.tasks_locked || false
      };
      setCurrentSession(sessionWithTasks);
      
      logInfo('SessionManager', 'Session status updated', { status, session_id: currentSession.id });
    } catch (error: any) {
      setError(`Failed to update session: ${error.message || 'Unknown error'}`);
      logError('SessionManager', 'Failed to update session status', error);
    }
  };

  const lockTasks = async () => {
    if (!currentSession) return;

    try {
      const updatedSession = await invoke('update_session', { 
        sessionId: currentSession.id,
        request: {
          tasks_locked: true
        }
      });
      // Backend returns session without tasks array, so we need to preserve existing tasks
      const sessionWithTasks = {
        ...updatedSession,
        title: updatedSession.name, // Backend uses 'name' instead of 'title'
        tasks: currentSession.tasks || [],
        tasks_locked: currentSession.tasks_locked || false
      };
      setCurrentSession(sessionWithTasks);
      
      logInfo('SessionManager', 'Tasks locked for session', currentSession.id);
    } catch (error: any) {
      setError(`Failed to lock tasks: ${error.message || 'Unknown error'}`);
      logError('SessionManager', 'Failed to lock tasks', error);
    }
  };

  const addTask = async () => {
    console.log('addTask called');
    console.log('currentSession:', currentSession);
    console.log('newTaskData:', newTaskData);
    
    if (!currentSession || !newTaskData.title) {
      setError('Task title is required');
      return;
    }

    if (currentSession.tasks_locked) {
      setError('Cannot add tasks - task list is locked');
      return;
    }

    try {
      // Backend expects different field names
      const request = {
        session_id: currentSession.id,
        agent_id: newTaskData.assigned_agent || 'unassigned',
        task_number: currentSession.tasks.length + 1, // Auto-increment task number
        description: newTaskData.title || '', // Backend uses description for what frontend calls title
        priority: newTaskData.priority ? newTaskData.priority : undefined, // Send undefined if not set
        metadata: newTaskData.description || newTaskData.estimated_duration ? {
          detailed_description: newTaskData.description,
          estimated_duration: newTaskData.estimated_duration
        } : undefined
      };

      console.log('Creating task with request:', request);
      console.log('Request JSON:', JSON.stringify(request));
      
      let task;
      try {
        task = await invoke('create_task', { request });
        console.log('Task created:', task);
      } catch (invokeError) {
        console.error('Invoke error details:', invokeError);
        throw invokeError;
      }
      
      // Transform backend task to frontend format
      const frontendTask = {
        ...task,
        title: task.description, // Backend uses description as the main text
        description: task.metadata?.detailed_description,
        assigned_agent: task.agent_id,
        estimated_duration: task.metadata?.estimated_duration,
        status: task.status || 'pending',
        priority: task.priority || 'medium',
        created_at: new Date(task.created_at || Date.now()),
        updated_at: new Date(task.updated_at || task.created_at || Date.now())
      };
      
      setCurrentSession(prev => prev ? {
        ...prev,
        tasks: [...prev.tasks, frontendTask]
      } : null);
      
      setShowTaskBuilder(false);
      setNewTaskData({});
      
      logInfo('SessionManager', 'Task added', task);
    } catch (error: any) {
      console.error('Task creation error:', error);
      setError(`Failed to add task: ${error.message || 'Unknown error'}`);
      logError('SessionManager', 'Failed to add task', error);
    }
  };

  const updateTaskStatus = async (taskId: string, status: SessionTask['status']) => {
    if (!currentSession) return;

    try {
      const request: UpdateTaskRequest = {
        session_id: currentSession.id,
        task_id: taskId,
        status
      };

      await invoke('update_task', { request });
      
      logInfo('SessionManager', 'Task status updated', { task_id: taskId, status });
    } catch (error: any) {
      setError(`Failed to update task: ${error.message || 'Unknown error'}`);
      logError('SessionManager', 'Failed to update task status', error);
    }
  };

  const getPriorityColor = (priority: SessionTask['priority']) => {
    switch (priority) {
      case 'critical': return 'text-error bg-error/10 border-error/20';
      case 'high': return 'text-warning bg-warning/10 border-warning/20';
      case 'medium': return 'text-accent bg-accent/10 border-accent/20';
      case 'low': return 'text-text-muted bg-bg-tertiary border-border-subtle';
      default: return 'text-text-muted bg-bg-tertiary border-border-subtle';
    }
  };

  const getStatusColor = (status: SessionTask['status']) => {
    switch (status) {
      case 'completed': return 'text-success bg-success/10 border-success/20';
      case 'in_progress': return 'text-accent bg-accent/10 border-accent/20';
      case 'blocked': return 'text-error bg-error/10 border-error/20';
      case 'pending': return 'text-text-muted bg-bg-tertiary border-border-subtle';
      default: return 'text-text-muted bg-bg-tertiary border-border-subtle';
    }
  };

  return (
    <div className={`flex flex-col h-full ${className}`}>
      {/* Header */}
      <div className="flex-shrink-0 bg-bg-secondary/30 border-b border-border-subtle">
        <div className="px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-accent/20 rounded-lg flex items-center justify-center">
                <span className="text-sm text-accent font-medium">S</span>
              </div>
              <div>
                <h2 className="text-base font-semibold text-text-primary">Session Manager</h2>
                <p className="text-xs text-text-muted">Manage goal-driven work sessions</p>
              </div>
            </div>
            
            {!currentSession && (
              <button
                onClick={() => setShowCreateModal(true)}
                className="px-3 py-1.5 bg-accent text-bg-primary rounded-lg text-sm font-medium hover:bg-accent/90 transition-colors"
              >
                New Session
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="bg-error/10 border-b border-error/20 px-6 py-3"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-4 h-4 bg-error/20 rounded flex items-center justify-center">
                <span className="text-xs text-error">!</span>
              </div>
              <p className="text-sm text-error">{error}</p>
            </div>
            <button
              onClick={() => setError(null)}
              className="text-error hover:text-error/80 text-xs"
            >
              Dismiss
            </button>
          </div>
        </motion.div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4">
        {isLoading ? (
          <div className="flex items-center justify-center h-full">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 border-2 border-accent/30 border-t-accent rounded-full animate-spin" />
              <span className="text-sm text-text-muted">Loading session...</span>
            </div>
          </div>
        ) : currentSession ? (
          <div className="max-w-4xl mx-auto space-y-4">
            {/* Session Info */}
            <div className="bg-bg-secondary/50 rounded-lg p-4">
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-text-primary mb-1">
                    {currentSession.title}
                  </h3>
                  <p className="text-sm text-text-secondary mb-2">{currentSession.goal}</p>
                  {currentSession.description && (
                    <p className="text-xs text-text-muted">{currentSession.description}</p>
                  )}
                </div>
                
                <div className="flex items-center gap-2 ml-4">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                    currentSession.status === 'active' ? 'bg-success/20 text-success' :
                    currentSession.status === 'paused' ? 'bg-warning/20 text-warning' :
                    currentSession.status === 'completed' ? 'bg-accent/20 text-accent' :
                    'bg-bg-tertiary text-text-muted'
                  }`}>
                    {currentSession.status}
                  </span>
                  
                  {currentSession.tasks_locked && (
                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-light/20 text-light">
                      Tasks Locked
                    </span>
                  )}
                </div>
              </div>

              {/* Progress Bar */}
              {progress && progress.completion_percentage !== undefined && (
                <div className="mb-3">
                  <div className="flex justify-between text-xs text-text-muted mb-1">
                    <span>Progress</span>
                    <span>{progress.completion_percentage.toFixed(0)}% Complete</span>
                  </div>
                  <div className="w-full bg-bg-tertiary rounded-full h-1.5">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${progress.completion_percentage}%` }}
                      transition={{ duration: 0.5 }}
                      className="bg-accent h-1.5 rounded-full"
                    />
                  </div>
                  <div className="flex justify-between text-xs text-text-muted mt-2">
                    <span>{progress.completed_tasks}/{progress.total_tasks} tasks</span>
                    <span>{progress.in_progress_tasks} in progress • {progress.blocked_tasks} blocked</span>
                  </div>
                </div>
              )}

              {/* Session Controls */}
              <div className="flex items-center gap-2">
                {currentSession.status === 'draft' && (
                  <button
                    onClick={() => updateSessionStatus('active')}
                    className="px-3 py-1.5 bg-success text-bg-primary rounded-lg text-xs font-medium hover:bg-success/90 transition-colors"
                  >
                    Start Session
                  </button>
                )}
                
                {currentSession.status === 'active' && (
                  <button
                    onClick={() => updateSessionStatus('paused')}
                    className="px-3 py-1.5 bg-warning text-bg-primary rounded-lg text-xs font-medium hover:bg-warning/90 transition-colors"
                  >
                    Pause Session
                  </button>
                )}
                
                {currentSession.status === 'paused' && (
                  <button
                    onClick={() => updateSessionStatus('active')}
                    className="px-3 py-1.5 bg-success text-bg-primary rounded-lg text-xs font-medium hover:bg-success/90 transition-colors"
                  >
                    Resume Session
                  </button>
                )}
                
                {(currentSession.status === 'active' || currentSession.status === 'paused') && (
                  <button
                    onClick={() => updateSessionStatus('completed')}
                    className="px-3 py-1.5 bg-accent text-bg-primary rounded-lg text-xs font-medium hover:bg-accent/90 transition-colors"
                  >
                    Complete Session
                  </button>
                )}
                
                {!currentSession.tasks_locked && currentSession.tasks.length > 0 && (
                  <button
                    onClick={lockTasks}
                    className="px-3 py-1.5 bg-light text-bg-primary rounded-lg text-xs font-medium hover:bg-light/90 transition-colors"
                  >
                    Lock Tasks
                  </button>
                )}
              </div>
            </div>

            {/* Task Management */}
            <div className="bg-bg-secondary/50 rounded-lg p-4">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-base font-semibold text-text-primary">Tasks</h4>
                
                {!currentSession.tasks_locked && (
                  <button
                    onClick={() => setShowTaskBuilder(true)}
                    className="px-3 py-1.5 bg-accent/20 text-accent rounded-lg text-xs font-medium hover:bg-accent/30 transition-colors border border-accent/30"
                  >
                    Add Task
                  </button>
                )}
              </div>

              {/* Task List */}
              <div className="space-y-2">
                {currentSession.tasks.length === 0 ? (
                  <div className="text-center py-6">
                    <p className="text-sm text-text-muted">No tasks added yet</p>
                    {!currentSession.tasks_locked && (
                      <button
                        onClick={() => setShowTaskBuilder(true)}
                        className="mt-2 text-accent hover:text-accent/80 text-xs"
                      >
                        Add your first task
                      </button>
                    )}
                  </div>
                ) : (
                  currentSession.tasks.map((task) => (
                    <motion.div
                      key={task.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex items-start gap-3 p-3 bg-bg-primary rounded-lg border border-border-subtle"
                    >
                      <div className="flex-1">
                        <div className="flex items-start justify-between mb-1">
                          <h5 className="text-sm font-medium text-text-primary">{task.title}</h5>
                          <div className="flex items-center gap-2">
                            <span className={`px-1.5 py-0.5 rounded text-xs font-medium border ${getPriorityColor(task.priority)}`}>
                              {task.priority}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded text-xs font-medium border ${getStatusColor(task.status)}`}>
                              {task.status.replace('_', ' ')}
                            </span>
                          </div>
                        </div>
                        
                        {task.description && (
                          <p className="text-xs text-text-muted mb-1">{task.description}</p>
                        )}
                        
                        <div className="flex items-center gap-3 text-xs text-text-muted">
                          {task.assigned_agent && (
                            <span>Assigned: {availableAgents.find(a => a.id === task.assigned_agent)?.name || task.assigned_agent}</span>
                          )}
                          {task.estimated_duration && (
                            <span>Est: {task.estimated_duration}m</span>
                          )}
                          <span>Created: {new Date(task.created_at).toLocaleDateString()}</span>
                        </div>
                      </div>
                      
                      {/* Task Actions */}
                      <div className="flex items-center gap-1">
                        {task.status === 'pending' && (
                          <button
                            onClick={() => updateTaskStatus(task.id, 'in_progress')}
                            className="px-2 py-1 text-xs bg-accent/20 text-accent rounded hover:bg-accent/30 transition-colors"
                          >
                            Start
                          </button>
                        )}
                        {task.status === 'in_progress' && (
                          <>
                            <button
                              onClick={() => updateTaskStatus(task.id, 'completed')}
                              className="px-2 py-1 text-xs bg-success/20 text-success rounded hover:bg-success/30 transition-colors"
                            >
                              Complete
                            </button>
                            <button
                              onClick={() => updateTaskStatus(task.id, 'blocked')}
                              className="px-2 py-1 text-xs bg-error/20 text-error rounded hover:bg-error/30 transition-colors"
                            >
                              Block
                            </button>
                          </>
                        )}
                        {task.status === 'blocked' && (
                          <button
                            onClick={() => updateTaskStatus(task.id, 'in_progress')}
                            className="px-2 py-1 text-xs bg-accent/20 text-accent rounded hover:bg-accent/30 transition-colors"
                          >
                            Unblock
                          </button>
                        )}
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <h3 className="text-lg font-semibold text-text-primary mb-2">No Active Session</h3>
              <p className="text-sm text-text-muted mb-4">Create a new session to start working towards your goals</p>
              <button
                onClick={() => setShowCreateModal(true)}
                className="px-4 py-2 bg-accent text-bg-primary rounded-lg text-sm font-medium hover:bg-accent/90 transition-colors"
              >
                Create New Session
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create Session Modal */}
      <AnimatePresence>
        {showCreateModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
            onClick={(e) => e.target === e.currentTarget && setShowCreateModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-bg-primary rounded-lg p-4 w-full max-w-md border border-border-subtle"
            >
              <h3 className="text-base font-semibold text-text-primary mb-3">Create New Session</h3>
              
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1">
                    Session Title
                  </label>
                  <input
                    type="text"
                    value={newSessionData.title || ''}
                    onChange={(e) => setNewSessionData(prev => ({ ...prev, title: e.target.value }))}
                    placeholder="e.g., Fix DirectorChat Integration"
                    className="w-full px-2 py-1.5 bg-bg-secondary border border-border-subtle rounded-lg text-sm text-text-primary placeholder-text-muted focus:outline-none focus:border-focus focus:ring-1 focus:ring-focus/50"
                  />
                </div>
                
                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1">
                    Goal
                  </label>
                  <textarea
                    ref={goalInputRef}
                    value={newSessionData.goal || ''}
                    onChange={(e) => setNewSessionData(prev => ({ ...prev, goal: e.target.value }))}
                    placeholder="What do you want to accomplish in this session?"
                    rows={3}
                    className="w-full px-2 py-1.5 bg-bg-secondary border border-border-subtle rounded-lg text-sm text-text-primary placeholder-text-muted focus:outline-none focus:border-focus focus:ring-1 focus:ring-focus/50 resize-none"
                  />
                </div>
                
                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1">
                    Description (Optional)
                  </label>
                  <textarea
                    value={newSessionData.description || ''}
                    onChange={(e) => setNewSessionData(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Additional context or notes..."
                    rows={2}
                    className="w-full px-2 py-1.5 bg-bg-secondary border border-border-subtle rounded-lg text-sm text-text-primary placeholder-text-muted focus:outline-none focus:border-focus focus:ring-1 focus:ring-focus/50 resize-none"
                  />
                </div>
              </div>
              
              <div className="flex justify-end gap-2 mt-4">
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="px-3 py-1.5 text-sm text-text-muted hover:text-text-primary transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={createSession}
                  disabled={!newSessionData.title || !newSessionData.goal || isLoading}
                  className="px-3 py-1.5 bg-accent text-bg-primary rounded-lg text-sm font-medium hover:bg-accent/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {isLoading ? 'Creating...' : 'Create Session'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add Task Modal */}
      <AnimatePresence>
        {showTaskBuilder && currentSession && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
            onClick={(e) => e.target === e.currentTarget && setShowTaskBuilder(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-bg-primary rounded-lg p-4 w-full max-w-md border border-border-subtle"
            >
              <h3 className="text-base font-semibold text-text-primary mb-3">Add Task</h3>
              
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1">
                    Task Title
                  </label>
                  <input
                    ref={taskTitleRef}
                    type="text"
                    value={newTaskData.title || ''}
                    onChange={(e) => setNewTaskData(prev => ({ ...prev, title: e.target.value }))}
                    placeholder="e.g., Fix parameter structure mismatch"
                    className="w-full px-2 py-1.5 bg-bg-secondary border border-border-subtle rounded-lg text-sm text-text-primary placeholder-text-muted focus:outline-none focus:border-focus focus:ring-1 focus:ring-focus/50"
                  />
                </div>
                
                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1">
                    Description (Optional)
                  </label>
                  <textarea
                    value={newTaskData.description || ''}
                    onChange={(e) => setNewTaskData(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="More details about the task..."
                    rows={2}
                    className="w-full px-2 py-1.5 bg-bg-secondary border border-border-subtle rounded-lg text-sm text-text-primary placeholder-text-muted focus:outline-none focus:border-focus focus:ring-1 focus:ring-focus/50 resize-none"
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-text-secondary mb-1">
                      Priority
                    </label>
                    <select
                      value={newTaskData.priority || 'medium'}
                      onChange={(e) => setNewTaskData(prev => ({ ...prev, priority: e.target.value as any }))}
                      className="w-full px-2 py-1.5 bg-bg-secondary border border-border-subtle rounded-lg text-sm text-text-primary focus:outline-none focus:border-focus focus:ring-1 focus:ring-focus/50"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="critical">Critical</option>
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-xs font-medium text-text-secondary mb-1">
                      Estimate (min)
                    </label>
                    <input
                      type="number"
                      value={newTaskData.estimated_duration || ''}
                      onChange={(e) => setNewTaskData(prev => ({ ...prev, estimated_duration: parseInt(e.target.value) || undefined }))}
                      placeholder="30"
                      min="1"
                      className="w-full px-2 py-1.5 bg-bg-secondary border border-border-subtle rounded-lg text-sm text-text-primary placeholder-text-muted focus:outline-none focus:border-focus focus:ring-1 focus:ring-focus/50"
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1">
                    Assign to Agent (Optional)
                  </label>
                  <select
                    value={newTaskData.assigned_agent || ''}
                    onChange={(e) => setNewTaskData(prev => ({ ...prev, assigned_agent: e.target.value || undefined }))}
                    className="w-full px-3 py-2 bg-bg-secondary border border-border-subtle rounded-lg text-text-primary focus:outline-none focus:border-focus focus:ring-1 focus:ring-focus/50"
                  >
                    <option value="">No assignment</option>
                    {availableAgents.map(agent => (
                      <option key={agent.id} value={agent.id}>
                        {agent.name} {agent.worktree && `(${agent.worktree})`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              
              <div className="flex justify-end gap-2 mt-4">
                <button
                  onClick={() => setShowTaskBuilder(false)}
                  className="px-3 py-1.5 text-sm text-text-muted hover:text-text-primary transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={addTask}
                  disabled={!newTaskData.title}
                  className="px-3 py-1.5 bg-accent text-bg-primary rounded-lg text-sm font-medium hover:bg-accent/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Add Task
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}