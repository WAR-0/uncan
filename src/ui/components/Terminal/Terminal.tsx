import { useEffect, useRef, useCallback, useState } from 'react';
import { Terminal as XTerm } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { SearchAddon } from '@xterm/addon-search';
import { invoke, listen, isTauri } from '@/utils/tauriApi';
import { extractTerminalContext, subscribeToContextUpdates } from '@/utils/contextExtraction';
import '@xterm/xterm/css/xterm.css';

// CRITICAL: Global terminal creation tracker to prevent duplicates
const CREATING_TERMINALS = new Set<string>();

interface TerminalProps {
  id: string;
  onData?: (data: string) => void;
  onResize?: (cols: number, rows: number) => void;
  onTitleChange?: (title: string) => void;
}

export function Terminal({ id, onData, onResize, onTitleChange }: TerminalProps) {
  const terminalRef = useRef<HTMLDivElement>(null);
  const xtermRef = useRef<XTerm | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const retryTimeoutRef = useRef<number | null>(null);
  const debounceTimeoutRef = useRef<number | null>(null);
  const isInitializingRef = useRef(false);
  const currentTerminalIdRef = useRef(id);
  const isTerminalCreatedRef = useRef(false);
  const contextUnsubscribeRef = useRef<(() => void) | null>(null);
  const [initializationError, setInitializationError] = useState<string | null>(null);
  const [terminalState, setTerminalState] = useState<'creating' | 'ready' | 'failed'>('creating');
  const retryCountRef = useRef(0);
  const terminalReadyListenerRef = useRef<(() => void) | null>(null);
  const hasCreatedTerminalRef = useRef(false); // CRITICAL: Prevent duplicate creation
  
  // Use Tauri API replacement
  const isTauriAvailable = isTauri();

  // Helper function to wait for XTerm instance with timeout
  const waitForXTerm = (timeoutMs: number): Promise<XTerm | null> => {
    return new Promise((resolve) => {
      const startTime = Date.now();
      
      const checkXTerm = () => {
        if (xtermRef.current && xtermRef.current.rows > 0 && xtermRef.current.cols > 0) {
          resolve(xtermRef.current);
        } else if (Date.now() - startTime >= timeoutMs) {
          resolve(null);
        } else {
          setTimeout(checkXTerm, 50); // Check every 50ms
        }
      };
      
      checkXTerm();
    });
  };
  
  // Remove all store interactions to prevent infinite re-render loops
  // const { 
  //   setTerminalLoading, 
  //   setError, 
  //   updateTerminalState, 
  //   incrementTerminalRetry, 
  //   resetTerminalRetry,
  //   terminalStates 
  // } = useAppStore();

  // Initialize terminal connection with proper error handling and fallbacks
  const initializeTerminal = useCallback(async (terminalId = currentTerminalIdRef.current) => {
    // CRITICAL: Global check to prevent ANY duplicate attempts
    if (CREATING_TERMINALS.has(terminalId)) {
      return;
    }
    
    // CRITICAL: Prevent ANY duplicate attempts
    if (isInitializingRef.current || terminalState === 'ready' || hasCreatedTerminalRef.current) {
      return;
    }
    
    // CRITICAL: Check retry count BEFORE starting
    if (retryCountRef.current >= 5) {
      setTerminalState('failed');
      return;
    }
    
    // CRITICAL: Mark globally that we're creating this terminal
    CREATING_TERMINALS.add(terminalId);
    
    isInitializingRef.current = true;
    setInitializationError(null);
    setTerminalState('creating');

    try {
      
      // Wait for XTerm instance to be available with timeout
      const xtermInstance = await waitForXTerm(5000); // 5 second timeout
      if (!xtermInstance) {
        throw new Error('XTerm instance not available after timeout');
      }

      // First, set up terminal_ready listener BEFORE creating terminal
      const readyListenerPromise = new Promise<void>((resolve) => {
        listen(`terminal_ready_${terminalId}`, () => {
          setTerminalState('ready');
          retryCountRef.current = 0; // Reset retry count on success
          resolve();
        }).then(unlisten => {
          terminalReadyListenerRef.current = unlisten;
        });
        
        // Add timeout to avoid waiting forever
        setTimeout(() => {
          resolve(); // Continue anyway after timeout
        }, 10000); // 10 second timeout
      });

      try {
        // CRITICAL: Mark that we've attempted creation
        hasCreatedTerminalRef.current = true;
        
        await invoke('create_terminal', { 
          id: terminalId,
          size: { rows: xtermInstance.rows, cols: xtermInstance.cols }
        });
        
        // Wait for terminal_ready event
        await readyListenerPromise;
      } catch (error) {
        throw error; // Re-throw to be caught by outer try-catch
      }

      // Set up data handler to send input to backend/mock and extract context
      xtermInstance.onData(async (data) => {
        if (onData) onData(data);
        try {
          // Send input to terminal
          await invoke('write_terminal', { id: terminalId, data: new TextEncoder().encode(data) });
          
          // Extract context from input (for real-time agent assistance)
          try {
            const context = await extractTerminalContext(terminalId, data);
            
            // Send context to agents if available
            if (context.errorInfo?.hasError) {
              // This would trigger agent assistance for errors
            }
          } catch (contextError) {
          }
        } catch (error) {
        }
      });

      // Listen for output from backend/mock
      try {
        const unlisten = await listen('terminal_output', (event: any) => {
          
          // Handle both Tauri event format and mock format
          const eventData = event.payload || event;
          const terminalIdFromEvent = eventData.terminal_id;
          const outputData = eventData.data;
          
          if (terminalIdFromEvent === terminalId && xtermRef.current) {
            let output: string;
            
            // Handle different data formats
            if (typeof outputData === 'string') {
              output = outputData;
            } else if (Array.isArray(outputData)) {
              output = new TextDecoder().decode(new Uint8Array(outputData));
            } else {
              output = String(outputData);
            }
            
            xtermRef.current.write(output);
            
            // Extract context from output for agent assistance (async)
            extractTerminalContext(terminalId, '', output).then(context => {
              if (context.errorInfo?.hasError) {
                // This would trigger agent assistance for command errors
              }
            }).catch(() => {
            });
          }
        });
        
        // Store unlisten function for cleanup
        if (xtermRef.current) {
          (xtermRef.current as unknown as { _unlistenOutput?: () => void })._unlistenOutput = unlisten;
        }
      } catch (error) {
        setInitializationError(`Event listener setup failed: ${error}`);
        // Continue without event listener - terminal will still work for input in mock mode
      }

      
      // Set up real-time context monitoring
      try {
        const unsubscribe = await subscribeToContextUpdates(terminalId, (context) => {
          
          // Send context updates to agents for real-time assistance
          if (context.errorInfo?.hasError) {
            // This would notify agents of errors in real-time
          }
          
          // Update working directory indicator or other UI elements
          if (context.workingDirectory) {
          }
        });
        
        contextUnsubscribeRef.current = unsubscribe;
      } catch (contextError) {
      }
      
      // Write welcome message
      const welcomeMessage = '\x1b[1;35mWelcome to AI-Enhanced Terminal\x1b[0m\r\n\x1b[90mYour intelligent terminal with AI agents and orchestration\x1b[0m\r\n\r\n';
      
      if (xtermInstance) {
        xtermInstance.write(welcomeMessage);
        
        // In browser mode, add a working prompt
        if (!isTauriAvailable) {
          setTimeout(() => {
            xtermInstance.write('$ ');
            
            // Add basic command handling for browser mode
            xtermInstance.onData((data) => {
              if (data === '\r') {
                xtermInstance.write('\r\n$ ');
              } else if (data === '\u007F') { // Backspace
                xtermInstance.write('\b \b');
              } else {
                xtermInstance.write(data);
              }
            });
          }, 500);
        }
      }
      
      isInitializingRef.current = false;
      // CRITICAL: Remove from global tracker on success
      CREATING_TERMINALS.delete(terminalId);
    } catch (error) {
      isInitializingRef.current = false;
      
      const errorMessage = error instanceof Error ? error.message : String(error);
      setInitializationError(errorMessage);
      
      // In browser mode, continue with mock terminal
      if (!isTauriAvailable) {
        if (xtermRef.current) {
          xtermRef.current.write('$ ');
          
          // Add basic input handling
          xtermRef.current.onData((data) => {
            if (data === '\r') {
              xtermRef.current!.write('\r\n$ ');
            } else if (data === '\u007F') { // Backspace
              xtermRef.current!.write('\b \b');
            } else {
              xtermRef.current!.write(data);
            }
          });
        }
        return; // Don't retry in browser mode
      }
      
      // CRITICAL: Check if error is "still initializing" - NEVER RETRY
      if (errorMessage.toLowerCase().includes('still initializing') || 
          errorMessage.toLowerCase().includes('already exists') ||
          errorMessage.toLowerCase().includes('already created')) {
        if (xtermRef.current) {
          xtermRef.current.write('\x1b[33mTerminal is initializing, please wait...\x1b[0m\r\n');
        }
        // CRITICAL: Do NOT retry, wait for terminal_ready event
        isInitializingRef.current = false;
        CREATING_TERMINALS.delete(terminalId); // Remove from global tracker
        return;
      }
      
      // Check if we should retry for other errors
      const isRetryableError = errorMessage.includes('connection') || 
                              errorMessage.includes('network') ||
                              errorMessage.includes('timeout') ||
                              errorMessage.includes('XTerm');
      
      if (isRetryableError && retryCountRef.current < 5) {
        retryCountRef.current++;
        const backoffDelay = Math.min(100 * Math.pow(2, retryCountRef.current - 1), 5000);
        
        if (xtermRef.current) {
          xtermRef.current.write(`\x1b[33mRetry ${retryCountRef.current}/5 in ${(backoffDelay / 1000).toFixed(1)}s...\x1b[0m\r\n`);
        }
        
        // CRITICAL: Clear any existing retry timeout first
        if (retryTimeoutRef.current) {
          clearTimeout(retryTimeoutRef.current);
        }
        
        retryTimeoutRef.current = window.setTimeout(() => {
          // Reset flags for retry
          isInitializingRef.current = false;
          hasCreatedTerminalRef.current = false;
          initializeTerminal(terminalId);
        }, backoffDelay);
      } else {
        // Max retries reached or non-retryable error
        setTerminalState('failed');
        
        // Show error to user
        if (xtermRef.current) {
          xtermRef.current.write('\x1b[1;31mTerminal initialization failed\x1b[0m\r\n');
          xtermRef.current.write('\x1b[90mMaximum retry attempts exceeded\x1b[0m\r\n');
          xtermRef.current.write(`\x1b[31mError: ${errorMessage}\x1b[0m\r\n\r\n`);
          xtermRef.current.write('\x1b[33mPlease check the backend connection and refresh to try again\x1b[0m\r\n');
        }
        // CRITICAL: Remove from global tracker on failure
        CREATING_TERMINALS.delete(terminalId);
      }
    }
  }, [onData]); // CRITICAL: Minimal deps to prevent re-creation

  // Debounced initialization to prevent rapid mount/unmount cycles
  const debouncedInitialize = useCallback((terminalId = currentTerminalIdRef.current) => {
    // Clear any existing debounce timeout
    if (debounceTimeoutRef.current) {
      clearTimeout(debounceTimeoutRef.current);
    }
    
    // Clear any existing retry timeout to prevent duplicate attempts
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
      retryTimeoutRef.current = null;
    }
    
    debounceTimeoutRef.current = window.setTimeout(() => {
      initializeTerminal(terminalId);
    }, 100); // 100ms debounce
  }, [initializeTerminal]);

  useEffect(() => {
    if (!terminalRef.current || isTerminalCreatedRef.current) return;

    isTerminalCreatedRef.current = true;

    // Create XTerm instance with improved error handling
    let terminal: XTerm;
    try {
      terminal = new XTerm({
        theme: {
          foreground: '#cdd6f4',
          background: '#1e1e2e',
          cursor: '#cba6f7',
          cursorAccent: '#1e1e2e',
          selectionBackground: '#585b70',
          selectionForeground: '#cdd6f4',
          black: '#45475a',
          red: '#f38ba8',
          green: '#a6e3a1',
          yellow: '#f9e2af',
          blue: '#89b4fa',
          magenta: '#cba6f7',
          cyan: '#89dceb',
          white: '#bac2de',
          brightBlack: '#585b70',
          brightRed: '#f38ba8',
          brightGreen: '#a6e3a1',
          brightYellow: '#f9e2af',
          brightBlue: '#89b4fa',
          brightMagenta: '#cba6f7',
          brightCyan: '#89dceb',
          brightWhite: '#cdd6f4',
        },
        fontFamily: 'JetBrains Mono, Fira Code, monospace',
        fontSize: 14,
        lineHeight: 1.2,
        letterSpacing: 0,
        cursorBlink: true,
        cursorStyle: 'block',
        scrollback: 10000,
        tabStopWidth: 4,
        windowsMode: false,
        allowProposedApi: true,
        // Add dimensions to prevent undefined errors
        rows: 24,
        cols: 80,
      });
    } catch (error) {
      setInitializationError(`XTerm creation failed: ${error}`);
      return;
    }

    const fitAddon = new FitAddon();
    fitAddonRef.current = fitAddon;
    try {
      terminal.loadAddon(fitAddon);

      const searchAddon = new SearchAddon();
      terminal.loadAddon(searchAddon);

      // Open terminal in DOM
      terminal.open(terminalRef.current);
      console.log('[Terminal] Opened in DOM with dimensions:', {
        offsetWidth: terminalRef.current?.offsetWidth,
        offsetHeight: terminalRef.current?.offsetHeight,
        clientWidth: terminalRef.current?.clientWidth,
        clientHeight: terminalRef.current?.clientHeight
      });

      // Fit terminal and wait for proper initialization
      setTimeout(() => {
        try {
          fitAddon.fit();
          
          // Set up event handlers
          if (onData) {
            terminal.onData(onData);
          }

          if (onResize) {
            terminal.onResize(({ cols, rows }) => onResize(cols, rows));
          }

          if (onTitleChange) {
            terminal.onTitleChange(onTitleChange);
          }

          xtermRef.current = terminal;

          // Initialize backend connection after XTerm is ready
          // CRITICAL: Only initialize once
          if (!hasCreatedTerminalRef.current && !isInitializingRef.current) {
            setTimeout(() => {
              debouncedInitialize();
            }, 100);
          }

        } catch (fitError) {
          setInitializationError(`XTerm fitting failed: ${fitError}`);
        }
      }, 100); // Give XTerm time to render

    } catch (error) {
      setInitializationError(`XTerm setup failed: ${error}`);
      return;
    }

    const handleResize = () => {
      if (!fitAddonRef.current || !xtermRef.current) return;
      
      // Guard against XTerm renderer not being ready
      try {
        fitAddonRef.current.fit();
        const newSize = { rows: xtermRef.current.rows, cols: xtermRef.current.cols };
        
        // Try to notify backend of resize using compatibility layer
        const actualTerminalId = currentTerminalIdRef.current;
        invoke('resize_terminal', { id: actualTerminalId, size: newSize }).catch(() => {
          // Only warn for Tauri mode - browser mode doesn't need resize notifications
          if (isTauriAvailable) {
          }
        });
        
        if (onResize) onResize(newSize.cols, newSize.rows);
      } catch (error) {
        // Skip resize if XTerm isn't ready yet
      }
    };

    window.addEventListener('resize', handleResize);
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(terminalRef.current);

    return () => {
      
      window.removeEventListener('resize', handleResize);
      resizeObserver.disconnect();
      
      // Clear any pending timeouts
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
        retryTimeoutRef.current = null;
      }
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
        debounceTimeoutRef.current = null;
      }
      
      // CRITICAL: Reset ALL flags
      isInitializingRef.current = false;
      isTerminalCreatedRef.current = false;
      hasCreatedTerminalRef.current = false;
      retryCountRef.current = 0;
      setTerminalState('creating');
      
      // CRITICAL: Remove from global tracker using current terminal ID
      CREATING_TERMINALS.delete(currentTerminalIdRef.current);
      
      // Clean up Tauri listeners
      const terminalWithListener = terminal as unknown as { _unlistenOutput?: () => void };
      if (terminalWithListener._unlistenOutput) {
        terminalWithListener._unlistenOutput();
      }
      
      // Clean up terminal_ready listener
      if (terminalReadyListenerRef.current) {
        terminalReadyListenerRef.current();
        terminalReadyListenerRef.current = null;
      }
      
      // Clean up context subscription
      if (contextUnsubscribeRef.current) {
        contextUnsubscribeRef.current();
        contextUnsubscribeRef.current = null;
      }
      
      // Try to close terminal using compatibility layer
      const actualTerminalId = currentTerminalIdRef.current;
      invoke('close_terminal', { id: actualTerminalId }).catch(() => {
        // Only warn for unexpected failures in Tauri mode
        if (isTauriAvailable) {
        }
      });
      
      terminal.dispose();
    };
  }, [id, debouncedInitialize]); // Simplified dependencies to prevent infinite loops

  useEffect(() => {
    if (xtermRef.current) {
      xtermRef.current.focus();
    }
  }, []);

  return (
    <div className="h-full w-full relative">
      {/* Terminal state indicator */}
      {terminalState === 'creating' && retryCountRef.current > 0 && (
        <div className="absolute top-2 right-2 z-10 px-3 py-1 bg-yellow-500/20 text-yellow-400 text-xs rounded animate-pulse">
          Connecting... (attempt {retryCountRef.current + 1}/5)
        </div>
      )}
      {terminalState === 'failed' && (
        <div className="absolute top-2 right-2 z-10 px-3 py-1 bg-red-500/20 text-red-400 text-xs rounded">
          Connection failed - {initializationError}
        </div>
      )}
      <div
        ref={terminalRef}
        className="h-full w-full bg-[#1e1e2e] text-white"
        data-terminal-id={id}
        data-terminal-state={terminalState}
        style={{ 
          minHeight: '400px',
          backgroundColor: '#1e1e2e',
          position: 'relative'
        }}
      />
    </div>
  );
}