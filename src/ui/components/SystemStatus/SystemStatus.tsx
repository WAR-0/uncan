import { useState, useEffect } from 'react';
import { isTauri } from '@/utils/tauriApi';
import { CheckCircle, Info, X } from 'lucide-react';

interface SystemStatusProps {
  className?: string;
}

export function SystemStatus({ className = '' }: SystemStatusProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [isTauriMode] = useState(isTauri());
  const [browserModeAcknowledged, setBrowserModeAcknowledged] = useState(false);

  useEffect(() => {
    // Disabled - no more browser mode notifications
    // if (!isTauriMode && !browserModeAcknowledged) {
    //   const timer = setTimeout(() => setIsVisible(true), 2000);
    //   return () => clearTimeout(timer);
    // }
  }, [isTauriMode, browserModeAcknowledged]);

  const handleAcknowledge = () => {
    setBrowserModeAcknowledged(true);
    setIsVisible(false);
  };

  if (!isVisible) return null;

  return (
    <div className={`fixed top-16 right-4 max-w-md bg-bg-secondary border border-border rounded-lg shadow-lg z-50 ${className}`}>
      <div className="p-4">
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0">
            {isTauriMode ? (
              <CheckCircle className="w-5 h-5 text-success mt-0.5" />
            ) : (
              <Info className="w-5 h-5 text-warning mt-0.5" />
            )}
          </div>
          
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-medium text-text-primary mb-1">
              {isTauriMode ? 'Native Mode Active' : 'Browser Mode Active'}
            </h3>
            
            <div className="text-xs text-text-muted space-y-1">
              {isTauriMode ? (
                <>
                  <p>✅ Tauri backend integration enabled</p>
                  <p>✅ Full terminal functionality available</p>
                  <p>✅ Native window controls active</p>
                </>
              ) : (
                <>
                  <p>⚠️ Running in browser demonstration mode</p>
                  <p>📱 Mock terminal with simulated responses</p>
                  <p>🎭 Agent coordination simulation active</p>
                  <p className="mt-2 text-text-secondary">
                    This is normal for web deployment. All features work in demo mode.
                  </p>
                </>
              )}
            </div>
          </div>
          
          <button
            onClick={handleAcknowledge}
            className="flex-shrink-0 p-1 hover:bg-bg-tertiary rounded transition-colors"
            aria-label="Dismiss"
          >
            <X className="w-4 h-4 text-text-muted" />
          </button>
        </div>
        
        {!isTauriMode && (
          <div className="mt-3 pt-3 border-t border-border">
            <button
              onClick={handleAcknowledge}
              className="w-full px-3 py-2 bg-accent text-bg-primary rounded text-xs hover:bg-opacity-90 transition-colors"
            >
              Continue in Browser Mode
            </button>
          </div>
        )}
      </div>
    </div>
  );
}