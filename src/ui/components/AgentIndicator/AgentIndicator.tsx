import { motion } from 'framer-motion';
import { Bot, Zap, Moon } from 'lucide-react';
import { AgentType, AgentStatus } from '@/types';

interface AgentIndicatorProps {
  agent: AgentType;
  status: AgentStatus;
  onClick?: () => void;
}

const agentConfig = {
  Grey: {
    icon: Bot,
    color: 'text-grey',
    bgColor: 'bg-grey/10',
    glowClass: 'agent-glow-grey',
    label: 'Grey Agent',
  },
  Light: {
    icon: Zap,
    color: 'text-light',
    bgColor: 'bg-light/10',
    glowClass: 'agent-glow-light',
    label: 'Light Agent',
  },
  Dark: {
    icon: Moon,
    color: 'text-dark',
    bgColor: 'bg-dark/10',
    glowClass: 'agent-glow-dark',
    label: 'Dark Agent',
  },
};

const statusAnimations = {
  idle: {
    scale: 1,
    opacity: 0.6,
  },
  thinking: {
    scale: [1, 1.05, 1],
    opacity: [0.6, 0.8, 0.6],
    transition: {
      duration: 3,
      repeat: Infinity,
      ease: 'easeInOut',
    },
  },
  responding: {
    scale: 1.02,
    opacity: 0.9,
    transition: {
      duration: 0.2,
    },
  },
};

export function AgentIndicator({ agent, status, onClick }: AgentIndicatorProps) {
  const config = agentConfig[agent as keyof typeof agentConfig] || {
    icon: Bot,
    color: 'text-gray-400',
    bgColor: 'bg-gray-400/10',
    glowClass: 'agent-glow-custom',
    label: `${agent} Agent`,
  };
  const Icon = config.icon;

  return (
    <motion.button
      className={`
        relative p-2 rounded-lg transition-all duration-300
        ${config.bgColor} ${config.color}
        hover:scale-105 cursor-pointer
        ${status !== 'idle' ? config.glowClass : ''}
      `}
      animate={statusAnimations[status]}
      onClick={onClick}
      title={`${config.label} - ${status}`}
    >
      <Icon size={20} />
      {status !== 'idle' && (
        <motion.div
          className={`absolute inset-0 rounded-lg ${config.bgColor}`}
          animate={{
            opacity: [0.1, 0.2, 0.1],
          }}
          transition={{
            duration: 3,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />
      )}
    </motion.button>
  );
}