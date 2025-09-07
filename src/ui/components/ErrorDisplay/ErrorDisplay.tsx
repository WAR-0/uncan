import React from 'react';
import { AlertCircle, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface ErrorItem {
  message: string;
  timestamp: number;
  severity: 'error' | 'warning' | 'info';
}

interface ErrorDisplayProps {
  errors?: ErrorItem[];
  onRetry?: () => void;
}

export const ErrorDisplay: React.FC<ErrorDisplayProps> = ({ errors = [], onRetry }) => {
  const [dismissedErrors, setDismissedErrors] = React.useState<Set<number>>(new Set());

  const visibleErrors = errors.filter(e => !dismissedErrors.has(e.timestamp));

  const handleDismiss = (timestamp: number) => {
    setDismissedErrors(prev => new Set(prev).add(timestamp));
  };

  if (visibleErrors.length === 0) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        className="error-display-container"
        style={{
          position: 'fixed',
          top: '1rem',
          right: '1rem',
          zIndex: 9999,
          maxWidth: '400px'
        }}
      >
        {visibleErrors.map(error => (
          <motion.div
            key={error.timestamp}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className={`error-item ${error.severity}`}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.5rem',
              padding: '0.75rem',
              marginBottom: '0.5rem',
              borderRadius: '0.375rem',
              backgroundColor: error.severity === 'error' ? '#fee2e2' : 
                             error.severity === 'warning' ? '#fef3c7' : '#dbeafe',
              border: `1px solid ${
                error.severity === 'error' ? '#f87171' : 
                error.severity === 'warning' ? '#fbbf24' : '#60a5fa'
              }`
            }}
          >
            <AlertCircle 
              size={20} 
              color={
                error.severity === 'error' ? '#dc2626' : 
                error.severity === 'warning' ? '#f59e0b' : '#3b82f6'
              }
            />
            <div style={{ flex: 1 }}>
              <p style={{ margin: 0, fontSize: '0.875rem' }}>{error.message}</p>
              {onRetry && error.severity === 'error' && (
                <button
                  onClick={onRetry}
                  style={{
                    marginTop: '0.5rem',
                    padding: '0.25rem 0.5rem',
                    fontSize: '0.75rem',
                    backgroundColor: '#ef4444',
                    color: 'white',
                    border: 'none',
                    borderRadius: '0.25rem',
                    cursor: 'pointer'
                  }}
                >
                  Retry
                </button>
              )}
            </div>
            <button
              onClick={() => handleDismiss(error.timestamp)}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                padding: 0
              }}
            >
              <X size={16} />
            </button>
          </motion.div>
        ))}
      </motion.div>
    </AnimatePresence>
  );
};