import { motion } from 'framer-motion';
import { X, Check, Bot, Zap, Moon } from 'lucide-react';
import { AgentSuggestion } from '@/types';

interface SuggestionOverlayProps {
  suggestion: AgentSuggestion;
  onAccept?: () => void;
  onDismiss?: () => void;
}

const agentIcons = {
  Grey: Bot,
  Light: Zap,
  Dark: Moon,
};

const agentColors = {
  Grey: 'text-grey border-grey/30 bg-grey/5',
  Light: 'text-light border-light/30 bg-light/5',
  Dark: 'text-dark border-dark/30 bg-dark/5',
};

export function SuggestionOverlay({ 
  suggestion, 
  onAccept, 
  onDismiss
}: SuggestionOverlayProps) {
  const Icon = agentIcons[suggestion.agent as keyof typeof agentIcons] || Bot;
  const colorClass = agentColors[suggestion.agent as keyof typeof agentColors] || 'text-gray-400 border-gray-400/30 bg-gray-400/5';

  return (
    <motion.div
      className={`
        max-w-md p-4 
        border rounded-lg backdrop-blur-md
        glass-effect shadow-lg
        ${colorClass}
      `}
    >
        <div className="flex items-start gap-3">
          <div className={`p-2 rounded-full ${colorClass}`}>
            <Icon size={16} />
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-sm font-medium">
                {suggestion.agent} Agent
              </span>
              <span className="text-xs opacity-60">
                {suggestion.timestamp.toLocaleTimeString()}
              </span>
            </div>
            
            <p className="text-sm leading-relaxed whitespace-pre-wrap">
              {suggestion.content}
            </p>
          </div>
          
          <div className="flex gap-1 ml-2">
            {onAccept && (
              <motion.button
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={onAccept}
                className="p-1.5 rounded-md hover:bg-green-500/20 text-green-400 transition-colors"
                title="Accept suggestion"
              >
                <Check size={14} />
              </motion.button>
            )}
            
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={onDismiss}
              className="p-1.5 rounded-md hover:bg-red-500/20 text-red-400 transition-colors"
              title="Dismiss"
            >
              <X size={14} />
            </motion.button>
          </div>
        </div>
        
        <div className="mt-3 text-xs opacity-60">
          Press <kbd className="px-1 py-0.5 bg-white/10 rounded">ESC</kbd> to dismiss
        </div>
    </motion.div>
  );
}