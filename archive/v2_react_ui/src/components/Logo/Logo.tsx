import { motion } from 'framer-motion';

interface LogoProps {
  size?: number;
  animated?: boolean;
  className?: string;
}

export function Logo({ size = 32, animated = true, className = '' }: LogoProps) {
  const nodeRadius = size * 0.1;
  const strokeWidth = size * 0.06;
  
  return (
    <svg 
      width={size} 
      height={size} 
      viewBox="0 0 100 100" 
      className={className}
      style={{ display: 'block' }}
    >
      {/* Background rounded square */}
      <rect 
        x="10" 
        y="10" 
        width="80" 
        height="80" 
        rx="20" 
        fill="#2b3443"
        stroke="#3c4453"
        strokeWidth="1"
      />
      
      {/* Terminal prompt */}
      <motion.path
        d="M 25 40 L 35 50 L 25 60"
        stroke="#cdd6f4"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        initial={animated ? { pathLength: 0, opacity: 0 } : {}}
        animate={animated ? { pathLength: 1, opacity: 1 } : {}}
        transition={{ duration: 0.5, ease: "easeOut" }}
      />
      
      {/* Network connections */}
      <motion.g
        initial={animated ? { opacity: 0 } : {}}
        animate={animated ? { opacity: 1 } : {}}
        transition={{ delay: 0.3, duration: 0.5 }}
      >
        <line 
          x1="55" y1="35" 
          x2="70" y2="50" 
          stroke="#5c7cfa"
          strokeWidth={strokeWidth * 0.8}
        />
        <line 
          x1="70" y1="50" 
          x2="55" y2="65" 
          stroke="#5c7cfa"
          strokeWidth={strokeWidth * 0.8}
        />
      </motion.g>
      
      {/* Network nodes */}
      <motion.g>
        {/* Top node */}
        <motion.circle
          cx="55" 
          cy="35" 
          r={nodeRadius}
          fill="#4c6ef5"
          initial={animated ? { scale: 0 } : {}}
          animate={animated ? { scale: 1 } : {}}
          transition={{ delay: 0.4, duration: 0.3, type: "spring" }}
        />
        
        {/* Right node (glowing) */}
        <motion.circle
          cx="70" 
          cy="50" 
          r={nodeRadius}
          fill="#74c0fc"
          initial={animated ? { scale: 0 } : {}}
          animate={animated ? { scale: 1 } : {}}
          transition={{ delay: 0.5, duration: 0.3, type: "spring" }}
        >
          {animated && (
            <animate
              attributeName="r"
              values={`${nodeRadius};${nodeRadius * 1.2};${nodeRadius}`}
              dur="2s"
              repeatCount="indefinite"
            />
          )}
        </motion.circle>
        
        {/* Glow effect for active node */}
        {animated && (
          <motion.circle
            cx="70" 
            cy="50" 
            r={nodeRadius * 1.5}
            fill="none"
            stroke="#74c0fc"
            strokeWidth="1"
            opacity="0.5"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 0.5 }}
            transition={{ delay: 0.5, duration: 0.3 }}
          >
            <animate
              attributeName="opacity"
              values="0.5;0.2;0.5"
              dur="2s"
              repeatCount="indefinite"
            />
          </motion.circle>
        )}
        
        {/* Bottom node */}
        <motion.circle
          cx="55" 
          cy="65" 
          r={nodeRadius}
          fill="#4c6ef5"
          initial={animated ? { scale: 0 } : {}}
          animate={animated ? { scale: 1 } : {}}
          transition={{ delay: 0.6, duration: 0.3, type: "spring" }}
        />
      </motion.g>
    </svg>
  );
}

export function LogoText({ className = '' }: { className?: string }) {
  return (
    <span className={`font-bold tracking-tight ${className}`}>
      Uncan<span className="text-accent-primary">.AI</span>
    </span>
  );
}