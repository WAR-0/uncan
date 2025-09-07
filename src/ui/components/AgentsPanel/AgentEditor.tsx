import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { useAgentsAdmin } from '@/hooks/useAgentsAdmin';
import type { AgentConfig, AgentFormData } from '@/hooks/useAgentsAdmin';

interface AgentEditorProps {
  agent: AgentConfig | null;
  onSave: (data: AgentFormData) => Promise<void>;
  onClose: () => void;
}

const DEFAULT_COLORS = [
  '#FF6B6B', '#4ECDC4', '#95E1D3', '#FFD93D', '#6BCF7F',
  '#C9B6E4', '#FF9FF3', '#54A0FF', '#48DBFB', '#FFA502',
  '#FF6348', '#5F27CD', '#00D2D3', '#1DD1A1', '#FECA57',
];

const PROVIDERS = [
  { value: 'openai', label: 'OpenAI' },
  // Other providers disabled for MVP
];

const MODELS = {
  openai: ['gpt-4o-mini', 'gpt-4o', 'gpt-4-turbo', 'gpt-3.5-turbo'],
  // Other provider models disabled for MVP
};

export function AgentEditor({ agent, onSave, onClose }: AgentEditorProps) {
  const { generateSlugFromName, validateUniqueName } = useAgentsAdmin();
  const [isSaving, setIsSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  
  const [formData, setFormData] = useState<AgentFormData>({
    name: agent?.name || '',
    role: agent?.role || '',
    system_prompt: agent?.system_prompt || '',
    temperature: agent?.temperature || 0.7,
    max_tokens: agent?.max_tokens || 1000,
    per_minute_token_budget: agent?.per_minute_token_budget || 10000,
    log_content: agent?.log_content || false,
    color: agent?.color || DEFAULT_COLORS[0],
    provider: agent?.provider || 'openai',
    model: agent?.model || 'gpt-4o-mini',
  });

  const [generatedId, setGeneratedId] = useState('');

  useEffect(() => {
    if (!agent && formData.name) {
      setGeneratedId(generateSlugFromName(formData.name));
    }
  }, [formData.name, agent, generateSlugFromName]);

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Name is required';
    } else if (!validateUniqueName(formData.name, agent?.id)) {
      newErrors.name = 'An agent with this name already exists';
    }

    if (!formData.role.trim()) {
      newErrors.role = 'Role is required';
    }

    if (!formData.system_prompt.trim()) {
      newErrors.system_prompt = 'System prompt is required';
    }

    if (formData.temperature < 0 || formData.temperature > 2) {
      newErrors.temperature = 'Temperature must be between 0 and 2';
    }

    if (formData.max_tokens < 1 || formData.max_tokens > 100000) {
      newErrors.max_tokens = 'Max tokens must be between 1 and 100,000';
    }

    if (formData.per_minute_token_budget < 100 || formData.per_minute_token_budget > 1000000) {
      newErrors.per_minute_token_budget = 'Budget must be between 100 and 1,000,000';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validate()) {
      return;
    }

    setIsSaving(true);
    try {
      await onSave(formData);
    } finally {
      setIsSaving(false);
    }
  };

  const handleProviderChange = (provider: string) => {
    setFormData(prev => ({
      ...prev,
      provider,
      model: MODELS[provider as keyof typeof MODELS]?.[0] || prev.model,
    }));
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-bg-primary rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
          <h2 className="text-xl font-semibold text-text-primary">
            {agent ? 'Edit Agent' : 'Create New Agent'}
          </h2>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-bg-tertiary transition-colors"
            disabled={isSaving}
          >
            <X className="w-5 h-5 text-text-muted" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto max-h-[calc(90vh-8rem)]">
          <div className="space-y-4">
            {/* Name & ID */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1">
                  Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 bg-bg-secondary border border-border-subtle rounded-md text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
                  placeholder="Agent Name"
                />
                {errors.name && (
                  <p className="mt-1 text-xs text-red-500">{errors.name}</p>
                )}
              </div>
              
              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1">
                  ID (auto-generated)
                </label>
                <input
                  type="text"
                  value={agent?.id || generatedId}
                  disabled
                  className="w-full px-3 py-2 bg-bg-tertiary border border-border-subtle rounded-md text-text-muted"
                />
              </div>
            </div>

            {/* Role */}
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-1">
                Role <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="w-full px-3 py-2 bg-bg-secondary border border-border-subtle rounded-md text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
                placeholder="e.g., Assistant, Analyst, Creative"
              />
              {errors.role && (
                <p className="mt-1 text-xs text-red-500">{errors.role}</p>
              )}
            </div>

            {/* System Prompt */}
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-1">
                System Prompt <span className="text-red-500">*</span>
              </label>
              <textarea
                value={formData.system_prompt}
                onChange={(e) => setFormData({ ...formData, system_prompt: e.target.value })}
                className="w-full px-3 py-2 bg-bg-secondary border border-border-subtle rounded-md text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
                rows={4}
                placeholder="Define the agent's behavior and personality..."
              />
              {errors.system_prompt && (
                <p className="mt-1 text-xs text-red-500">{errors.system_prompt}</p>
              )}
            </div>

            {/* Provider & Model */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1">
                  Provider
                </label>
                <select
                  value={formData.provider}
                  onChange={(e) => handleProviderChange(e.target.value)}
                  className="w-full px-3 py-2 bg-bg-secondary border border-border-subtle rounded-md text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
                  disabled
                >
                  {PROVIDERS.map(p => (
                    <option key={p.value} value={p.value}>{p.label}</option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-text-muted">OpenAI only for MVP</p>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1">
                  Model
                </label>
                <select
                  value={formData.model}
                  onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                  className="w-full px-3 py-2 bg-bg-secondary border border-border-subtle rounded-md text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
                  disabled
                >
                  {MODELS[formData.provider as keyof typeof MODELS]?.map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-text-muted">gpt-4o-mini for MVP budget</p>
              </div>
            </div>

            {/* Temperature & Max Tokens */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1">
                  Temperature (0-2)
                </label>
                <input
                  type="number"
                  value={formData.temperature}
                  onChange={(e) => setFormData({ ...formData, temperature: parseFloat(e.target.value) })}
                  className="w-full px-3 py-2 bg-bg-secondary border border-border-subtle rounded-md text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
                  min="0"
                  max="2"
                  step="0.1"
                />
                {errors.temperature && (
                  <p className="mt-1 text-xs text-red-500">{errors.temperature}</p>
                )}
              </div>
              
              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1">
                  Max Tokens
                </label>
                <input
                  type="number"
                  value={formData.max_tokens}
                  onChange={(e) => setFormData({ ...formData, max_tokens: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 bg-bg-secondary border border-border-subtle rounded-md text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
                  min="1"
                  max="100000"
                />
                {errors.max_tokens && (
                  <p className="mt-1 text-xs text-red-500">{errors.max_tokens}</p>
                )}
              </div>
            </div>

            {/* Token Budget */}
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-1">
                Per-Minute Token Budget
              </label>
              <input
                type="number"
                value={formData.per_minute_token_budget}
                onChange={(e) => setFormData({ ...formData, per_minute_token_budget: parseInt(e.target.value) })}
                className="w-full px-3 py-2 bg-bg-secondary border border-border-subtle rounded-md text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
                min="100"
                max="1000000"
              />
              {errors.per_minute_token_budget && (
                <p className="mt-1 text-xs text-red-500">{errors.per_minute_token_budget}</p>
              )}
            </div>

            {/* Color */}
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-1">
                Color
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={formData.color}
                  onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                  className="h-10 w-20 bg-bg-secondary border border-border-subtle rounded cursor-pointer"
                />
                <div className="flex gap-1">
                  {DEFAULT_COLORS.map(color => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setFormData({ ...formData, color })}
                      className="w-6 h-6 rounded border-2 border-border-subtle hover:border-accent transition-colors"
                      style={{ backgroundColor: color }}
                      title={color}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Log Content */}
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="log_content"
                checked={formData.log_content}
                onChange={(e) => setFormData({ ...formData, log_content: e.target.checked })}
                className="w-4 h-4 text-accent bg-bg-secondary border-border-subtle rounded focus:ring-accent"
              />
              <label htmlFor="log_content" className="text-sm text-text-secondary">
                Log conversation content for debugging
              </label>
            </div>
          </div>
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-border-subtle">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="px-4 py-2 text-text-secondary hover:text-text-primary transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={isSaving}
            className="px-4 py-2 bg-accent text-white rounded-md hover:bg-accent-hover transition-colors disabled:opacity-50"
          >
            {isSaving ? 'Saving...' : agent ? 'Update Agent' : 'Create Agent'}
          </button>
        </div>
      </div>
    </div>
  );
}