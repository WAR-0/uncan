// Complete Tauri API replacement - prevents ALL direct Tauri imports
// This module completely replaces Tauri APIs to prevent "transformCallback" errors

// ==========================================
// ENVIRONMENT DETECTION (BEFORE ANY IMPORTS)
// ==========================================

let isTauriEnvironment = false;
let tauriApis: any = null;

// Detect Tauri environment immediately without importing anything
function detectTauriEnvironment(): boolean {
  try {
    // Check if we're in a browser or Tauri context
    if (typeof window === 'undefined') return false;
    
    // Check for Tauri global object
    const windowAny = window as any;
    const hasTauriGlobal = windowAny.__TAURI__ && 
                          typeof windowAny.__TAURI__ === 'object';
    
    // Additional checks for Tauri context
    const hasTauriUserAgent = navigator.userAgent.includes('Tauri');
    const hasTauriProtocol = window.location.protocol === 'tauri:';
    const hasTauriInternals = windowAny.__TAURI_INTERNALS__ !== undefined;
    
    // Debug logging (commented out to reduce console noise)
    // Uncomment the following lines if you need to debug Tauri environment detection
    // console.log('[TauriApi] Environment detection:', {
    //   hasTauriGlobal,
    //   hasTauriUserAgent,
    //   hasTauriProtocol,
    //   hasTauriInternals,
    //   userAgent: navigator.userAgent,
    //   protocol: window.location.protocol,
    //   host: window.location.host
    // });
    
    return hasTauriGlobal || hasTauriUserAgent || hasTauriProtocol || hasTauriInternals;
  } catch {
    return false;
  }
}

// Initialize environment detection immediately
isTauriEnvironment = detectTauriEnvironment();


// ==========================================
// DYNAMIC TAURI API LOADING (ONLY IF NEEDED)
// ==========================================

async function loadTauriApis(): Promise<void> {
  if (tauriApis) return; // Already loaded
  
  // First check if window.__TAURI__ is available
  const windowAny = window as any;
  if (windowAny.__TAURI__) {
    tauriApis = {
      invoke: windowAny.__TAURI__.core.invoke,
      listen: windowAny.__TAURI__.event.listen,
      getCurrentWindow: () => windowAny.__TAURI__.window.getCurrent(),
    };
    isTauriEnvironment = true;
    return;
  }
  
  // Try dynamic import as fallback
  try {
    
    // Only import Tauri APIs if we're actually in a Tauri environment
    const [coreModule, eventModule, windowModule] = await Promise.all([
      import('@tauri-apps/api/core'),
      import('@tauri-apps/api/event'),
      import('@tauri-apps/api/window')
    ]);
    
    tauriApis = {
      invoke: coreModule.invoke,
      listen: eventModule.listen,
      getCurrentWindow: windowModule.getCurrentWindow,
    };
    
    isTauriEnvironment = true;
  } catch (error) {
    isTauriEnvironment = false;
    tauriApis = null;
  }
}

// ==========================================
// UNIFIED API INTERFACE
// ==========================================

export interface TauriEventPayload<T = any> {
  payload: T;
}

export interface TauriWindow {
  minimize(): Promise<void>;
  toggleMaximize(): Promise<void>;
  close(): Promise<void>;
  isMaximized(): Promise<boolean>;
  setTitle(title: string): Promise<void>;
}

// Main API functions that work in both environments
export async function invoke(cmd: string, args: any = {}): Promise<any> {
  // Only log detailed invoke information in Tauri environment to reduce console noise
  if (isTauriEnvironment) {
    console.log(`[TauriApi] DETAILED INVOKE: ${JSON.stringify({
      command: cmd,
      args: args,
      isTauriEnvironment: isTauriEnvironment,
      timestamp: new Date().toISOString()
    }, null, 2)}`);
  }
  
  if (!isTauriEnvironment) {
    throw new Error(`[TauriApi] Not in Tauri environment. Cannot invoke command: ${cmd}`);
  }

  // Ensure APIs are loaded
  await loadTauriApis();
  
  if (!tauriApis?.invoke) {
    throw new Error(`[TauriApi] Tauri APIs not available`);
  }

  try {
    const result = await tauriApis.invoke(cmd, args);
    console.log('[TauriApi] INVOKE RESULT:', {
      command: cmd,
      args: args,
      result: result,
      timestamp: new Date().toISOString(),
      type: 'REAL_BACKEND_SUCCESS'
    });
    return result;
  } catch (error: any) {
    console.log('[TauriApi] INVOKE ERROR:', {
      command: cmd,
      error: error,
      errorMessage: error?.message || String(error),
      errorCode: error?.code,
      args: args,
      timestamp: new Date().toISOString(),
      type: 'REAL_BACKEND_FAILURE'
    });
    throw error;
  }
}

export async function listen<T = any>(
  event: string, 
  handler: (event: TauriEventPayload<T>) => void
): Promise<() => void> {
  
  if (!isTauriEnvironment) {
    // Silently return a no-op unlisten function when not in Tauri environment
    // This prevents console noise during web-based development
    return () => {};
  }

  // Ensure APIs are loaded
  await loadTauriApis();
  
  if (!tauriApis?.listen) {
    console.warn(`[TauriApi] Tauri APIs not available for listening`);
    return () => {};
  }

  try {
    // Wrap handler to add logging and fix event structure
    const wrappedHandler = (tauriEvent: any) => {
      console.log(`[TauriApi] RECEIVED EVENT: ${JSON.stringify({
        type: 'real_tauri_event',
        event_name: event,
        full_event: tauriEvent,
        payload: tauriEvent?.payload,
        timestamp: new Date().toISOString()
      }, null, 2)}`);
      
      // Tauri events come as { payload: T } but our handlers expect { payload: T }
      // Convert to our expected format
      const eventPayload: TauriEventPayload<T> = {
        payload: tauriEvent?.payload || tauriEvent
      };
      
      handler(eventPayload);
    };
    
    const unlisten = await tauriApis.listen(event, wrappedHandler);
    return unlisten;
  } catch (error) {
    console.error(`[TauriApi] Failed to listen to event ${event}:`, error);
    return () => {};
  }
}

export function getCurrentWindow(): TauriWindow {
  if (isTauriEnvironment && tauriApis?.getCurrentWindow) {
    try {
      const window = tauriApis.getCurrentWindow();
      return {
        minimize: () => window.minimize?.() || Promise.resolve(),
        toggleMaximize: () => window.toggleMaximize?.() || Promise.resolve(),
        close: () => window.close?.() || Promise.resolve(),
        isMaximized: () => window.isMaximized?.() || Promise.resolve(false),
        setTitle: (title: string) => window.setTitle?.(title) || Promise.resolve(),
      };
    } catch (error) {
      console.error('[TauriApi] Failed to get current window:', error);
    }
  }
  
  // No Tauri environment - return no-op functions silently
  return {
    minimize: async () => { /* No-op in non-Tauri environment */ },
    toggleMaximize: async () => { /* No-op in non-Tauri environment */ },
    close: async () => { /* No-op in non-Tauri environment */ },
    isMaximized: async () => false,
    setTitle: async (title: string) => {
      if (typeof document !== 'undefined') {
        document.title = title;
      }
    },
  };
}

// Environment utilities
export function isTauri(): boolean {
  return isTauriEnvironment;
}

export function getEnvironmentInfo(): { isTauri: boolean; hasApis: boolean } {
  return {
    isTauri: isTauriEnvironment,
    hasApis: tauriApis !== null
  };
}

// Test functions for debugging
export async function testBackendConnection(): Promise<{ success: boolean; mode: string; details: any }> {
  
  try {
    const result = await invoke('test_connection', {});
    
    return {
      success: true,
      mode: 'tauri',
      details: result
    };
  } catch (error) {
    return {
      success: false,
      mode: 'tauri-failed',
      details: error
    };
  }
}

export async function testTerminalCreation(): Promise<{ success: boolean; details: any }> {
  
  const testId = 'test-terminal-' + Date.now();
  try {
    const result = await invoke('create_terminal', { 
      id: testId,
      size: { rows: 24, cols: 80 }
    });
    
    // Clean up test terminal
    try {
      await invoke('close_terminal', { id: testId });
    } catch (cleanupError) {
      console.warn('[TauriApi] Failed to clean up test terminal:', cleanupError);
    }
    
    return {
      success: true,
      details: result
    };
  } catch (error) {
    return {
      success: false,
      details: error
    };
  }
}

// Make test functions available globally for debugging
if (typeof window !== 'undefined') {
  (window as any).testTauriConnection = testBackendConnection;
  (window as any).testTauriTerminal = testTerminalCreation;
  (window as any).getTauriEnvInfo = getEnvironmentInfo;
}

// Initialize on module load
if (isTauriEnvironment) {
  loadTauriApis().catch(console.error);
}