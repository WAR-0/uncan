import { useEffect, useState } from 'react';
import { Plus, Edit, Trash2, Power, Loader2 } from 'lucide-react';
import { useAgentsAdmin } from '@/hooks/useAgentsAdmin';
import { UIEventBus } from '@/lib/UIEventBus';
import { AgentEditor } from './AgentEditor';
import type { AgentConfig, AgentFormData } from '@/hooks/useAgentsAdmin';

export function AgentsPanel() {
  const {
    agents,
    loading,
    error,
    fetchAgents,
    createAgent,
    updateAgent,
    deleteAgent,
    toggleAgentStatus,
  } = useAgentsAdmin();

  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState<AgentConfig | null>(null);

  useEffect(() => {
    fetchAgents();
  }, [fetchAgents]);

  const handleCreate = () => {
    setEditingAgent(null);
    setIsEditorOpen(true);
  };

  const handleEdit = (agent: AgentConfig) => {
    setEditingAgent(agent);
    setIsEditorOpen(true);
  };

  const handleSave = async (data: AgentFormData) => {
    let success = false;
    if (editingAgent) {
      const result = await updateAgent(editingAgent.id, data);
      success = result !== null;
    } else {
      const result = await createAgent(data);
      success = result !== null;
    }
    
    if (success) {
      UIEventBus.emit('agents:updated', { source: 'admin-panel' });
    }
    
    setIsEditorOpen(false);
    setEditingAgent(null);
  };

  const handleDelete = async (agent: AgentConfig) => {
    if (confirm(`Are you sure you want to delete "${agent.name}"?`)) {
      const success = await deleteAgent(agent.id);
      if (success) {
        UIEventBus.emit('agents:updated', { source: 'admin-panel' });
      }
    }
  };

  const handleToggleStatus = async (agent: AgentConfig) => {
    const success = await toggleAgentStatus(agent.id);
    if (success) {
      UIEventBus.emit('agents:updated', { source: 'admin-panel' });
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'connected':
        return 'text-green-500';
      case 'disconnected':
        return 'text-gray-500';
      case 'error':
        return 'text-red-500';
      default:
        return 'text-yellow-500';
    }
  };

  const getProviderDisplay = (provider: string) => {
    switch (provider) {
      case 'openai':
        return 'OpenAI';
      case 'anthropic':
        return 'Anthropic';
      case 'ollama':
        return 'Ollama';
      default:
        return provider;
    }
  };

  return (
    <div className="h-full flex flex-col bg-bg-primary">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border-subtle">
        <h2 className="text-lg font-semibold text-text-primary">Agents Management</h2>
        <button
          onClick={handleCreate}
          className="flex items-center gap-2 px-3 py-1.5 bg-accent text-white rounded-md hover:bg-accent-hover transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>New Agent</span>
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto">
        {loading && agents.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <Loader2 className="w-8 h-8 animate-spin text-text-muted" />
          </div>
        ) : error && agents.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <p className="text-text-error">{error}</p>
          </div>
        ) : agents.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-4">
            <p className="text-text-muted">No agents configured</p>
            <button
              onClick={handleCreate}
              className="flex items-center gap-2 px-4 py-2 bg-accent text-white rounded-md hover:bg-accent-hover transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Create Your First Agent</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-bg-secondary/50 sticky top-0">
                <tr>
                  <th className="px-4 py-2 text-left text-xs font-medium text-text-muted uppercase tracking-wider">Name</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-text-muted uppercase tracking-wider">Role</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-text-muted uppercase tracking-wider">Status</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-text-muted uppercase tracking-wider">Provider/Model</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-text-muted uppercase tracking-wider">Budget</th>
                  <th className="px-4 py-2 text-right text-xs font-medium text-text-muted uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {agents.map((agent) => (
                  <tr key={agent.id} className="hover:bg-bg-secondary/30 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div 
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: agent.color }}
                        />
                        <span className="text-sm font-medium text-text-primary">{agent.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-sm text-text-secondary">{agent.role}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-sm font-medium ${getStatusColor(agent.status)}`}>
                        {agent.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-sm text-text-secondary">
                        <div>{getProviderDisplay(agent.provider)}</div>
                        <div className="text-xs text-text-muted">{agent.model}</div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-sm text-text-secondary">
                        {agent.per_minute_token_budget.toLocaleString()} tokens/min
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleToggleStatus(agent)}
                          className={`p-1.5 rounded hover:bg-bg-tertiary transition-colors ${
                            agent.status === 'connected' ? 'text-green-500' : 'text-gray-500'
                          }`}
                          title={agent.status === 'connected' ? 'Disconnect' : 'Connect'}
                        >
                          <Power className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleEdit(agent)}
                          className="p-1.5 text-text-muted hover:text-text-primary rounded hover:bg-bg-tertiary transition-colors"
                          title="Edit"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(agent)}
                          className="p-1.5 text-text-muted hover:text-red-500 rounded hover:bg-bg-tertiary transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Editor Modal */}
      {isEditorOpen && (
        <AgentEditor
          agent={editingAgent}
          onSave={handleSave}
          onClose={() => {
            setIsEditorOpen(false);
            setEditingAgent(null);
          }}
        />
      )}
    </div>
  );
}