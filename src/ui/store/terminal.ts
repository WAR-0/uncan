import { create } from 'zustand';
import { TerminalSession, ExecutionState, TerminalOutput } from '../types/backend-events';

interface TerminalStore {
  // State
  sessions: Record<string, TerminalSession>;
  activeSessionId: string | null;
  executionStates: Record<string, ExecutionState>;
  
  // UI-only state
  focusedTerminalId: string | null;
  terminalSizes: Record<string, { rows: number; cols: number }>;
  scrollPositions: Record<string, number>;
  
  // Actions - No API calls, only state updates
  addSession: (session: TerminalSession) => void;
  closeSession: (sessionId: string) => void;
  setActiveSession: (sessionId: string | null) => void;
  
  appendOutput: (sessionId: string, output: string, outputType: TerminalOutput['output_type']) => void;
  setExecutingCommand: (sessionId: string, command: string, workingDirectory: string) => void;
  setCommandCompleted: (sessionId: string, exitCode: number, durationMs: number) => void;
  setExecutionState: (sessionId: string, state: ExecutionState) => void;
  
  // UI actions
  setFocusedTerminal: (terminalId: string | null) => void;
  setTerminalSize: (terminalId: string, rows: number, cols: number) => void;
  setScrollPosition: (terminalId: string, position: number) => void;
  
  // Getters
  getActiveSession: () => TerminalSession | null;
  getSessionOutput: (sessionId: string) => TerminalOutput[];
  getExecutionState: (sessionId: string) => ExecutionState | null;
}

export const useTerminalStore = create<TerminalStore>((set, get) => ({
  // Initial state
  sessions: {},
  activeSessionId: null,
  executionStates: {},
  focusedTerminalId: null,
  terminalSizes: {},
  scrollPositions: {},
  
  // Actions
  addSession: (session) => set((state) => ({
    sessions: {
      ...state.sessions,
      [session.id]: session,
    },
    executionStates: {
      ...state.executionStates,
      [session.id]: { type: 'Idle' },
    },
  })),
  
  closeSession: (sessionId) => set((state) => {
    const { [sessionId]: _, ...remainingSessions } = state.sessions;
    const { [sessionId]: __, ...remainingStates } = state.executionStates;
    const { [sessionId]: ___, ...remainingSizes } = state.terminalSizes;
    const { [sessionId]: ____, ...remainingScrolls } = state.scrollPositions;
    
    return {
      sessions: remainingSessions,
      executionStates: remainingStates,
      terminalSizes: remainingSizes,
      scrollPositions: remainingScrolls,
      activeSessionId: state.activeSessionId === sessionId ? null : state.activeSessionId,
      focusedTerminalId: state.focusedTerminalId === sessionId ? null : state.focusedTerminalId,
    };
  }),
  
  setActiveSession: (sessionId) => set({ activeSessionId: sessionId }),
  
  appendOutput: (sessionId, output, outputType) => set((state) => {
    const session = state.sessions[sessionId];
    if (!session) return state;
    
    const newOutput: TerminalOutput = {
      session_id: sessionId,
      content: output,
      output_type: outputType,
      timestamp: new Date().toISOString(),
    };
    
    return {
      sessions: {
        ...state.sessions,
        [sessionId]: {
          ...session,
          output_buffer: [...session.output_buffer, newOutput],
          last_activity: new Date().toISOString(),
        },
      },
    };
  }),
  
  setExecutingCommand: (sessionId, command, workingDirectory) => set((state) => {
    const session = state.sessions[sessionId];
    if (!session) return state;
    
    const executedCommand = {
      command,
      arguments: [], // Will be updated by backend
      working_directory: workingDirectory,
      exit_code: undefined,
      started_at: new Date().toISOString(),
      completed_at: undefined,
      duration_ms: undefined,
    };
    
    return {
      sessions: {
        ...state.sessions,
        [sessionId]: {
          ...session,
          command_history: [...session.command_history, executedCommand],
          working_directory: workingDirectory,
        },
      },
      executionStates: {
        ...state.executionStates,
        [sessionId]: {
          type: 'Running',
          command,
          started_at: new Date().toISOString(),
        },
      },
    };
  }),
  
  setCommandCompleted: (sessionId, exitCode, durationMs) => set((state) => {
    const session = state.sessions[sessionId];
    if (!session || session.command_history.length === 0) return state;
    
    const updatedHistory = [...session.command_history];
    const lastCommand = updatedHistory[updatedHistory.length - 1];
    
    updatedHistory[updatedHistory.length - 1] = {
      ...lastCommand,
      exit_code: exitCode,
      completed_at: new Date().toISOString(),
      duration_ms: durationMs,
    };
    
    return {
      sessions: {
        ...state.sessions,
        [sessionId]: {
          ...session,
          command_history: updatedHistory,
        },
      },
      executionStates: {
        ...state.executionStates,
        [sessionId]: { type: 'Idle' },
      },
    };
  }),
  
  setExecutionState: (sessionId, executionState) => set((state) => ({
    executionStates: {
      ...state.executionStates,
      [sessionId]: executionState,
    },
  })),
  
  // UI actions
  setFocusedTerminal: (terminalId) => set({ focusedTerminalId: terminalId }),
  
  setTerminalSize: (terminalId, rows, cols) => set((state) => ({
    terminalSizes: {
      ...state.terminalSizes,
      [terminalId]: { rows, cols },
    },
  })),
  
  setScrollPosition: (terminalId, position) => set((state) => ({
    scrollPositions: {
      ...state.scrollPositions,
      [terminalId]: position,
    },
  })),
  
  // Getters
  getActiveSession: () => {
    const state = get();
    return state.activeSessionId 
      ? state.sessions[state.activeSessionId] || null
      : null;
  },
  
  getSessionOutput: (sessionId) => {
    const state = get();
    const session = state.sessions[sessionId];
    return session?.output_buffer || [];
  },
  
  getExecutionState: (sessionId) => {
    const state = get();
    return state.executionStates[sessionId] || null;
  },
}));