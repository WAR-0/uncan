import { useEffect, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { SuggestionOverlay } from '@/components/SuggestionOverlay';
import { useAppStore } from '@/store';
import { AgentSuggestion } from '@/types';

export function SuggestionManager() {
  const { suggestions, dismissSuggestion } = useAppStore();

  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    if (event.key === 'Escape' && suggestions.length > 0) {
      // Dismiss the most recent suggestion
      const latestSuggestion = suggestions[suggestions.length - 1];
      dismissSuggestion(latestSuggestion.id);
    }
  }, [suggestions, dismissSuggestion]);

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const getOverlayPosition = (index: number) => {
    // Position suggestions from bottom-right corner
    const margin = 20;
    const cascadeOffset = 10;
    
    return {
      right: margin + (index * cascadeOffset),
      bottom: margin + (index * cascadeOffset),
    };
  };

  const handleAcceptSuggestion = (suggestion: AgentSuggestion) => {
    // In a real implementation, this would apply the suggestion
    // For now, just dismiss it
    dismissSuggestion(suggestion.id);
  };

  return (
    <div className="fixed inset-0 pointer-events-none z-40">
      <AnimatePresence mode="popLayout">
        {suggestions.map((suggestion, index) => (
          <motion.div
            key={suggestion.id}
            className="pointer-events-auto absolute"
            style={getOverlayPosition(index)}
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 50 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
          >
            <SuggestionOverlay
              suggestion={suggestion}
              onAccept={() => handleAcceptSuggestion(suggestion)}
              onDismiss={() => dismissSuggestion(suggestion.id)}
            />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}