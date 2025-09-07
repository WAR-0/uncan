import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Settings, X, Plus, Trash2, Bot, Zap, Moon, Save, Keyboard } from 'lucide-react';
import { useKeyboardShortcutsList } from '@/hooks';

interface SettingsPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

interface AgentConfig {
  id: string;
  name: string;
  icon: string;
  color: string;
  description: string;
  enabled: boolean;
}

const defaultAgents: AgentConfig[] = [
  {
    id: 'Grey',
    name: 'Grey Agent',
    icon: 'Bot',
    color: '#6b7280',
    description: 'Primary AI assistant for general terminal tasks and command suggestions',
    enabled: true,
  },
  {
    id: 'Light',
    name: 'Light Agent',
    icon: 'Zap',
    color: '#fbbf24',
    description: 'Fast, lightweight responses for quick commands and shortcuts',
    enabled: true,
  },
  {
    id: 'Dark',
    name: 'Dark Agent',
    icon: 'Moon',
    color: '#8b5cf6',
    description: 'Deep analysis and advanced troubleshooting assistance',
    enabled: true,
  },
];

export function SettingsPanel({ isOpen, onClose }: SettingsPanelProps) {
  const [agents, setAgents] = useState<AgentConfig[]>(defaultAgents);
  const [newAgentName, setNewAgentName] = useState('');
  const shortcuts = useKeyboardShortcutsList();

  const handleToggleAgent = (id: string) => {
    setAgents(prev => prev.map(agent => 
      agent.id === id ? { ...agent, enabled: !agent.enabled } : agent
    ));
  };

  const handleAddAgent = () => {
    if (!newAgentName.trim()) return;
    
    const newAgent: AgentConfig = {
      id: newAgentName.replace(/\s+/g, ''),
      name: newAgentName,
      icon: 'Bot',
      color: '#6b7280',
      description: 'Custom agent',
      enabled: true,
    };
    
    setAgents(prev => [...prev, newAgent]);
    setNewAgentName('');
  };

  const handleRemoveAgent = (id: string) => {
    setAgents(prev => prev.filter(agent => agent.id !== id && !['Grey', 'Light', 'Dark'].includes(agent.id)));
  };

  const handleSave = () => {
    // In a real implementation, this would save to backend/storage
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, x: 300 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 300 }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed right-0 top-0 bottom-0 w-96 bg-bg-secondary/95 backdrop-blur-lg border-l border-border z-50 overflow-y-auto"
          >
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-semibold text-text-primary flex items-center gap-2">
                  <Settings size={20} />
                  Settings
                </h2>
                <button
                  onClick={onClose}
                  className="p-2 rounded-lg hover:bg-bg-tertiary transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="space-y-6">
                <section>
                  <h3 className="text-lg font-medium text-text-primary mb-4">Agent Configuration</h3>
                  
                  <div className="space-y-3">
                    {agents.map((agent) => (
                      <div
                        key={agent.id}
                        className="p-4 border border-border rounded-lg bg-bg-tertiary/50"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-3">
                            <div
                              className="w-8 h-8 rounded-full flex items-center justify-center"
                              style={{ backgroundColor: agent.color + '20', color: agent.color }}
                            >
                              {agent.icon === 'Bot' && <Bot size={16} />}
                              {agent.icon === 'Zap' && <Zap size={16} />}
                              {agent.icon === 'Moon' && <Moon size={16} />}
                            </div>
                            <div>
                              <h4 className="font-medium text-text-primary">{agent.name}</h4>
                              <p className="text-sm text-text-muted">{agent.description}</p>
                            </div>
                          </div>
                          
                          <div className="flex items-center gap-2">
                            <label className="relative inline-flex items-center cursor-pointer">
                              <input
                                type="checkbox"
                                checked={agent.enabled}
                                onChange={() => handleToggleAgent(agent.id)}
                                className="sr-only peer"
                              />
                              <div className="w-11 h-6 bg-gray-600 peer-focus:ring-2 peer-focus:ring-blue-500 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                            </label>
                            
                            {!['Grey', 'Light', 'Dark'].includes(agent.id) && (
                              <button
                                onClick={() => handleRemoveAgent(agent.id)}
                                className="p-1 text-red-400 hover:bg-red-500/20 rounded transition-colors"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 p-4 border border-dashed border-border rounded-lg">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Custom agent name..."
                        value={newAgentName}
                        onChange={(e) => setNewAgentName(e.target.value)}
                        className="flex-1 px-3 py-2 bg-bg-tertiary border border-border rounded-lg text-text-primary placeholder-text-muted focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        onKeyDown={(e) => e.key === 'Enter' && handleAddAgent()}
                      />
                      <button
                        onClick={handleAddAgent}
                        disabled={!newAgentName.trim()}
                        className="px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                    <p className="text-xs text-text-muted mt-2">
                      Add custom agents for specialized workflows
                    </p>
                  </div>
                </section>


                <section>
                  <h3 className="text-lg font-medium text-text-primary mb-4">Terminal Settings</h3>
                  
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-text-primary mb-2">
                        Font Size
                      </label>
                      <select className="w-full px-3 py-2 bg-bg-tertiary border border-border rounded-lg text-text-primary focus:ring-2 focus:ring-blue-500">
                        <option value="12">12px</option>
                        <option value="14" selected>14px</option>
                        <option value="16">16px</option>
                        <option value="18">18px</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-text-primary mb-2">
                        Cursor Style
                      </label>
                      <select className="w-full px-3 py-2 bg-bg-tertiary border border-border rounded-lg text-text-primary focus:ring-2 focus:ring-blue-500">
                        <option value="block" selected>Block</option>
                        <option value="underline">Underline</option>
                        <option value="bar">Bar</option>
                      </select>
                    </div>
                  </div>
                </section>

                <section>
                  <h3 className="text-lg font-medium text-text-primary mb-4 flex items-center gap-2">
                    <Keyboard size={20} />
                    Keyboard Shortcuts
                  </h3>
                  
                  <div className="space-y-2">
                    {shortcuts.map((shortcut, index) => (
                      <div 
                        key={index}
                        className="flex items-center justify-between py-2 px-3 bg-bg-tertiary rounded-lg"
                      >
                        <span className="text-sm text-text-secondary">{shortcut.description}</span>
                        <kbd className="text-xs px-2 py-1 bg-bg-primary rounded border border-border text-text-primary font-mono">
                          {shortcut.keys}
                        </kbd>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              <div className="mt-8 pt-6 border-t border-border">
                <button
                  onClick={handleSave}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                >
                  <Save size={16} />
                  Save Configuration
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}