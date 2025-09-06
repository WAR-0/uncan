import { useEffect, useState, useRef } from 'react';
import { RotateCcw, Save, X } from 'lucide-react';

export interface ChaseConfig {
  chaseSpeed: number;
  communicationRadius: number;
  approachRadius: number;
  messageExchangeDuration: number;
  chaseTimeout: number;
  pairCohesionSender?: number;
  pairCohesionReceiver?: number;
  pairAlignmentBase?: number;
  pairAlignmentNear?: number;
  pairSeparationWeight?: number;
  chaseWanderFactor?: number;
  receiverMaxSpeedFactor?: number;
  adaptiveTimeoutGraceMs?: number;
  alignmentThreshold?: number;
  alignmentProximityBonus?: number;
}

const DEFAULT_CONFIG: ChaseConfig = {
  chaseSpeed: 0.02,
  communicationRadius: 3.0,
  approachRadius: 0.8,
  messageExchangeDuration: 2000,
  chaseTimeout: 10000,
  pairCohesionSender: 1.2,
  pairCohesionReceiver: 0.6,
  pairAlignmentBase: 0.3,
  pairAlignmentNear: 1.2,
  pairSeparationWeight: 0.2,
  chaseWanderFactor: 0.1,
  receiverMaxSpeedFactor: 0.8,
  adaptiveTimeoutGraceMs: 3000,
  alignmentThreshold: 0.8,
  alignmentProximityBonus: 0.75,
};

const CONFIG_RANGES = {
  chaseSpeed: { min: 0.005, max: 0.1, step: 0.005, label: 'Chase Speed', unit: 'units/frame' },
  communicationRadius: { min: 1.0, max: 10.0, step: 0.5, label: 'Communication Radius', unit: 'units' },
  approachRadius: { min: 0.2, max: 2.0, step: 0.1, label: 'Approach Radius', unit: 'units' },
  messageExchangeDuration: { min: 500, max: 5000, step: 100, label: 'Exchange Duration', unit: 'ms' },
  chaseTimeout: { min: 5000, max: 30000, step: 1000, label: 'Chase Timeout', unit: 'ms' },
  pairCohesionSender: { min: 0, max: 3, step: 0.1, label: 'Pair Cohesion (Sender)', unit: '' },
  pairCohesionReceiver: { min: 0, max: 3, step: 0.1, label: 'Pair Cohesion (Receiver)', unit: '' },
  pairAlignmentBase: { min: 0, max: 2, step: 0.05, label: 'Pair Alignment (Base)', unit: '' },
  pairAlignmentNear: { min: 0, max: 2, step: 0.05, label: 'Pair Alignment (Near)', unit: '' },
  pairSeparationWeight: { min: 0, max: 1, step: 0.05, label: 'Pair Separation', unit: '' },
  chaseWanderFactor: { min: 0, max: 0.5, step: 0.01, label: 'Chase Wander', unit: '' },
  receiverMaxSpeedFactor: { min: 0.5, max: 1.0, step: 0.01, label: 'Receiver Speed Factor', unit: 'x' },
  adaptiveTimeoutGraceMs: { min: 0, max: 10000, step: 250, label: 'Adaptive Timeout Grace', unit: 'ms' },
  alignmentThreshold: { min: 0, max: 1, step: 0.01, label: 'Alignment Threshold', unit: 'cos' },
  alignmentProximityBonus: { min: 0, max: 2.5, step: 0.05, label: 'Alignment Proximity Bonus', unit: 'units' },
};

const STORAGE_KEY = 'swarm-chase-config';

interface SwarmTuningPanelProps {
  onConfigChange: (config: ChaseConfig) => void;
  currentConfig?: ChaseConfig;
  onClose?: () => void;
  className?: string;
}

export function SwarmTuningPanel({ onConfigChange, currentConfig, onClose, className = '' }: SwarmTuningPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [localConfig, setLocalConfig] = useState<ChaseConfig>(() => {
    // Load from localStorage on mount
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        return { ...DEFAULT_CONFIG, ...parsed };
      } catch {
        return DEFAULT_CONFIG;
      }
    }
    return currentConfig || DEFAULT_CONFIG;
  });
  
  const [hasChanges, setHasChanges] = useState(false);
  
  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
        onClose?.();
      }
    };
    
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  // Update local config when external config changes
  useEffect(() => {
    if (currentConfig) {
      setLocalConfig(currentConfig);
    }
  }, [currentConfig]);

  // Check if config differs from default
  useEffect(() => {
    const isDifferent = Object.keys(DEFAULT_CONFIG).some(
      key => localConfig[key as keyof ChaseConfig] !== DEFAULT_CONFIG[key as keyof ChaseConfig]
    );
    setHasChanges(isDifferent);
  }, [localConfig]);

  const handleSliderChange = (key: keyof ChaseConfig, value: number) => {
    const newConfig = { ...localConfig, [key]: value };
    setLocalConfig(newConfig);
    
    // Immediately propagate changes
    onConfigChange(newConfig);
    
    // Persist to localStorage
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newConfig));
  };

  const handleReset = () => {
    setLocalConfig(DEFAULT_CONFIG);
    onConfigChange(DEFAULT_CONFIG);
    localStorage.removeItem(STORAGE_KEY);
  };

  const handleSavePreset = () => {
    // Save current config as a named preset (future enhancement)
    const presetName = prompt('Enter preset name:');
    if (presetName) {
      const presets = JSON.parse(localStorage.getItem('swarm-presets') || '{}');
      presets[presetName] = localConfig;
      localStorage.setItem('swarm-presets', JSON.stringify(presets));
      alert(`Preset "${presetName}" saved!`);
    }
  };

  // Only show in development mode
  if (process.env.NODE_ENV !== 'development') {
    return null;
  }

  return (
    <div 
      ref={panelRef}
      className={`bg-bg-secondary/98 backdrop-blur-lg border border-border-subtle rounded-lg shadow-2xl ${className}`}
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-border-subtle flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-text-primary">Swarm Tuning</span>
          {hasChanges && (
            <span className="text-[10px] px-1.5 py-0.5 bg-accent/20 text-accent rounded">Modified</span>
          )}
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="p-1 hover:bg-bg-tertiary rounded transition-colors"
            title="Close"
          >
            <X className="w-3 h-3 text-text-muted hover:text-text-secondary" />
          </button>
        )}
      </div>

      {/* Content */}
      <div className="p-4 space-y-4 min-w-[320px] max-w-sm">
          {/* Sliders */}
          {Object.entries(CONFIG_RANGES).map(([key, config]) => {
            const rawValue = localConfig[key as keyof ChaseConfig];
            const defaultValue = DEFAULT_CONFIG[key as keyof ChaseConfig];
            const v = (rawValue ?? defaultValue) as number;
            const percentage = ((v - config.min) / (config.max - config.min)) * 100;
            
            return (
              <div key={key} className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs text-text-secondary">{config.label}</label>
                  <span className="text-xs text-text-muted">
                    {typeof v === 'number' && v < 1 ? v.toFixed(3) : v} {config.unit}
                  </span>
                </div>
                <div className="relative pb-4">
                  {/* Custom slider track with fill */}
                  <div className="relative">
                    <div className="absolute inset-0 h-1 bg-bg-tertiary rounded-full"></div>
                    <div 
                      className="absolute h-1 bg-accent rounded-full transition-all"
                      style={{ width: `${percentage}%` }}
                    ></div>
                    <input
                      type="range"
                      min={config.min}
                      max={config.max}
                      step={config.step}
                      value={v}
                      onChange={(e) => handleSliderChange(key as keyof ChaseConfig, parseFloat(e.target.value))}
                      className="relative w-full h-1 appearance-none bg-transparent cursor-pointer z-10 slider-thumb"
                    />
                  </div>
                  {/* Tick marks for key values */}
                  <div className="absolute inset-x-0 -bottom-1 flex justify-between text-[9px] text-text-muted">
                    <span>{config.min}</span>
                    <span>{((config.min + config.max) / 2).toFixed(1)}</span>
                    <span>{config.max}</span>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Action Buttons */}
          <div className="flex items-center gap-2 pt-2 border-t border-border-subtle">
            <button
              onClick={handleReset}
              className="flex-1 px-2 py-1.5 text-xs bg-bg-tertiary hover:bg-bg-primary text-text-secondary hover:text-text-primary rounded transition-colors flex items-center justify-center gap-1"
              title="Reset to defaults"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
            <button
              onClick={handleSavePreset}
              className="flex-1 px-2 py-1.5 text-xs bg-accent/20 hover:bg-accent/30 text-accent rounded transition-colors flex items-center justify-center gap-1"
              title="Save as preset"
            >
              <Save className="w-3 h-3" />
              Save Preset
            </button>
          </div>

        {/* Info */}
        <div className="text-[10px] text-text-muted text-center">
          Changes apply immediately • Dev mode only
        </div>
      </div>
    </div>
  );
}

// Add custom slider styles
const styles = `
  .slider-thumb::-webkit-slider-thumb {
    appearance: none;
    width: 14px;
    height: 14px;
    background: #cba6f7;
    border-radius: 50%;
    cursor: pointer;
    box-shadow: 0 2px 4px rgba(0,0,0,0.4);
    border: 2px solid #0a0e1a;
    transition: all 0.15s ease;
  }
  
  .slider-thumb::-moz-range-thumb {
    width: 14px;
    height: 14px;
    background: #cba6f7;
    border-radius: 50%;
    cursor: pointer;
    box-shadow: 0 2px 4px rgba(0,0,0,0.4);
    border: 2px solid #0a0e1a;
    transition: all 0.15s ease;
  }
  
  .slider-thumb:hover::-webkit-slider-thumb {
    transform: scale(1.2);
    background: #ddbcf9;
    box-shadow: 0 2px 6px rgba(203, 166, 247, 0.5);
  }
  
  .slider-thumb:hover::-moz-range-thumb {
    transform: scale(1.2);
    background: #ddbcf9;
    box-shadow: 0 2px 6px rgba(203, 166, 247, 0.5);
  }
  
  .slider-thumb:focus {
    outline: none;
  }
  
  .slider-thumb:focus::-webkit-slider-thumb {
    box-shadow: 0 0 0 4px rgba(203, 166, 247, 0.2), 0 2px 4px rgba(0,0,0,0.4);
  }
  
  .slider-thumb:focus::-moz-range-thumb {
    box-shadow: 0 0 0 4px rgba(203, 166, 247, 0.2), 0 2px 4px rgba(0,0,0,0.4);
  }
  
  /* Hide the default track */
  .slider-thumb::-webkit-slider-runnable-track {
    height: 4px;
    background: transparent;
  }
  
  .slider-thumb::-moz-range-track {
    height: 4px;
    background: transparent;
    border: none;
  }
`;

// Inject styles on mount
if (typeof document !== 'undefined' && !document.getElementById('swarm-tuning-styles')) {
  const styleElement = document.createElement('style');
  styleElement.id = 'swarm-tuning-styles';
  styleElement.textContent = styles;
  document.head.appendChild(styleElement);
}