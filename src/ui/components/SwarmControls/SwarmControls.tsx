import { useState } from 'react';
import { ChevronDown, ChevronUp, Sliders, Eye, EyeOff } from 'lucide-react';

interface SwarmControlsProps {
  config: any;
  onConfigChange: (config: any) => void;
  onVisibilityToggle: () => void;
  isVisible: boolean;
}

export function SwarmControls({ config, onConfigChange, onVisibilityToggle, isVisible }: SwarmControlsProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  
  const handleParameterChange = (category: string, param: string, value: number) => {
    onConfigChange({
      ...config,
      [category]: {
        ...config[category],
        [param]: value
      }
    });
  };

  return (
    <div className="bg-bg-tertiary/50 backdrop-blur-sm rounded-lg border border-border-subtle p-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-accent" />
          <h3 className="text-sm font-medium text-text-primary">Swarm Controls</h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onVisibilityToggle}
            className="p-1.5 rounded hover:bg-hover transition-colors"
            title={isVisible ? "Hide swarm" : "Show swarm"}
          >
            {isVisible ? (
              <Eye className="w-4 h-4 text-text-secondary" />
            ) : (
              <EyeOff className="w-4 h-4 text-text-muted" />
            )}
          </button>
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1.5 rounded hover:bg-hover transition-colors"
          >
            {isExpanded ? (
              <ChevronUp className="w-4 h-4 text-text-secondary" />
            ) : (
              <ChevronDown className="w-4 h-4 text-text-secondary" />
            )}
          </button>
        </div>
      </div>

      {/* Controls */}
      {isExpanded && (
        <div className="space-y-4">
          {/* Movement Parameters */}
          <div>
            <h4 className="text-xs font-medium text-text-secondary mb-2">Movement</h4>
            <div className="space-y-2">
              <ParameterSlider
                label="Speed"
                value={config.movement?.maxSpeed || 5}
                min={0.1}
                max={20}
                step={0.1}
                onChange={(value) => handleParameterChange('movement', 'maxSpeed', value)}
              />
              <ParameterSlider
                label="Force"
                value={config.movement?.maxForce || 0.5}
                min={0.01}
                max={2}
                step={0.01}
                onChange={(value) => handleParameterChange('movement', 'maxForce', value)}
              />
            </div>
          </div>

          {/* Behavior Parameters */}
          <div>
            <h4 className="text-xs font-medium text-text-secondary mb-2">Behavior</h4>
            <div className="space-y-2">
              <ParameterSlider
                label="Separation"
                value={config.behavior?.separationWeight || 1.5}
                min={0}
                max={10}
                step={0.1}
                onChange={(value) => handleParameterChange('behavior', 'separationWeight', value)}
              />
              <ParameterSlider
                label="Alignment"
                value={config.behavior?.alignmentWeight || 1.0}
                min={0}
                max={10}
                step={0.1}
                onChange={(value) => handleParameterChange('behavior', 'alignmentWeight', value)}
              />
              <ParameterSlider
                label="Cohesion"
                value={config.behavior?.cohesionWeight || 1.0}
                min={0}
                max={10}
                step={0.1}
                onChange={(value) => handleParameterChange('behavior', 'cohesionWeight', value)}
              />
            </div>
          </div>

          {/* Visual Parameters */}
          <div>
            <h4 className="text-xs font-medium text-text-secondary mb-2">Visual</h4>
            <div className="space-y-2">
              <ParameterSlider
                label="Trail Length"
                value={config.visual?.trailLength || 20}
                min={0}
                max={50}
                step={1}
                onChange={(value) => handleParameterChange('visual', 'trailLength', value)}
              />
              <ParameterSlider
                label="Glow Intensity"
                value={config.visual?.glowIntensity || 0.5}
                min={0}
                max={1}
                step={0.05}
                onChange={(value) => handleParameterChange('visual', 'glowIntensity', value)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface ParameterSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}

function ParameterSlider({ label, value, min, max, step, onChange }: ParameterSliderProps) {
  return (
    <div className="flex items-center gap-3">
      <label className="text-xs text-text-muted w-20">{label}</label>
      <input
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="flex-1 h-1 bg-bg-primary rounded-lg appearance-none cursor-pointer slider"
      />
      <span className="text-xs text-text-secondary w-12 text-right">
        {value.toFixed(step < 1 ? 2 : 0)}
      </span>
    </div>
  );
}