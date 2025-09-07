import { useEffect, useRef, useState } from 'react';
import { useAppStore } from '@/store';
import { invoke } from '@/utils/tauriApi';

interface TerminalContext {
  currentDirectory: string;
  lastCommand: string;
  lastOutput: string;
  errorState: boolean;
  gitStatus?: {
    branch: string;
    hasChanges: boolean;
    ahead: number;
    behind: number;
  };
  projectType?: 'node' | 'rust' | 'python' | 'git' | 'unknown';
}

export function useTerminalContext(terminalId?: string) {
  const [context, setContext] = useState<TerminalContext | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const intervalRef = useRef<number | null>(null);
  const { agents } = useAppStore();

  const extractContext = async () => {
    if (!terminalId) return;

    setIsLoading(true);
    try {
      // Try to extract context using Tauri command
      const result = await invoke('extract_context', {
        terminalId,
        includeGit: true,
        includeProject: true
      });

      if (result) {
        setContext(result as TerminalContext);
        return result;
      }
    } catch (error) {
    }

    // Fallback context extraction
    try {
      const fallbackContext: TerminalContext = {
        currentDirectory: '/Users/user/project', // Mock
        lastCommand: 'ls -la',
        lastOutput: 'total 0\ndrwxr-xr-x  3 user  staff   96 Jan 26 17:00 .\ndrwxr-xr-x  4 user  staff  128 Jan 26 16:59 ..',
        errorState: false,
        gitStatus: {
          branch: 'main',
          hasChanges: true,
          ahead: 1,
          behind: 0
        },
        projectType: 'node'
      };
      
      setContext(fallbackContext);
      return fallbackContext;
    } catch (error) {
    } finally {
      setIsLoading(false);
    }
  };

  const shareContextWithAgents = async (context: TerminalContext) => {
    // Share context with active agents
    const activeAgents = Object.entries(agents)
      .filter(([_, agent]) => agent.status !== 'idle')
      .map(([type, _]) => type);

    if (activeAgents.length === 0) return;

    try {
      await invoke('share_terminal_context', {
        context,
        agents: activeAgents,
        terminalId
      });
    } catch (error) {
      // In mock mode, just log what we would send
      console.log('[TerminalContext] Mock: would share context with agents', {
        context,
        agents: activeAgents,
        terminalId
      });
    }
  };

  const analyzeCommand = async (command: string) => {
    if (!context) return;

    try {
      const analysis = await invoke('analyze_command', {
        command,
        context,
        terminalId
      });
      return analysis;
    } catch (error) {
      // Mock analysis
      return {
        suggestions: [`Consider running "${command}" with additional flags`, `Check if you need sudo for "${command}"`],
        warnings: command.includes('rm') ? ['Be careful with rm commands'] : [],
        contextualHelp: `This command "${command}" will run in ${context.currentDirectory}`
      };
    }
  };

  // Auto-extract context periodically when terminal is active
  useEffect(() => {
    if (!terminalId) return;

    // Extract context immediately
    extractContext();

    // Set up periodic extraction
    intervalRef.current = window.setInterval(extractContext, 5000); // Every 5 seconds

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [terminalId]);

  // Share context when it changes
  useEffect(() => {
    if (context) {
      shareContextWithAgents(context);
    }
  }, [context, agents]);

  return {
    context,
    isLoading,
    extractContext,
    shareContextWithAgents,
    analyzeCommand
  };
}