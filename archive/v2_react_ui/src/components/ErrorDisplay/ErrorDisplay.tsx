import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, AlertCircle } from 'lucide-react';
import { useAppStore } from '@/store';

export function ErrorDisplay() {
  const errors = useAppStore(state => state.errors);
  const clearErrors = useAppStore(state => state.clearErrors);
  
  const activeError = errors.agent || errors.terminal;
  
  useEffect(() => {
    if (activeError) {
      const timer = setTimeout(() => {
        clearErrors();
      }, 10000); // Auto-dismiss after 10 seconds
      
      return () => clearTimeout(timer);
    }
  }, [activeError, clearErrors]);
  
  return (
    <AnimatePresence>
      {activeError && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          className="fixed top-4 right-4 max-w-md p-4 bg-red-500/10 border border-red-500/20 rounded-lg shadow-lg backdrop-blur-sm"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="text-red-500 mt-0.5" size={20} />
            <div className="flex-1">
              <h3 className="font-semibold text-red-500 mb-1">
                {errors.agent ? 'Agent Error' : 'Terminal Error'}
              </h3>
              <p className="text-sm text-text-secondary">
                {activeError}
              </p>
            </div>
            <button
              onClick={clearErrors}
              className="text-text-secondary hover:text-text-primary transition-colors"
            >
              <X size={16} />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}