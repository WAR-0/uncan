import { useState, useCallback, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { useAgents } from '@/store/agents';
import { toast } from 'sonner';

export interface AgentConfig {
  id: string;
  name: string;
  role: string;
  status: string;
  provider: string;
  model: string;
  system_prompt: string;
  temperature: number;
  max_tokens: number;
  color: string;
  per_minute_token_budget: number;
  log_content: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface AgentFormData {
  name: string;
  role: string;
  system_prompt: string;
  temperature: number;
  max_tokens: number;
  per_minute_token_budget: number;
  log_content: boolean;
  color: string;
  provider: string;
  model: string;
}

export interface NewAgent {
  id: string;
  name: string;
  role: string;
  color?: string;
  status?: string;
  provider?: string;
  model?: string;
  system_prompt?: string;
  temperature?: number;
  max_tokens?: number;
  per_minute_token_budget?: number;
  log_content?: boolean;
}

export interface UpdateAgent {
  id: string;
  name?: string;
  role?: string;
  color?: string;
  status?: string;
  provider?: string;
  model?: string;
  system_prompt?: string;
  temperature?: number;
  max_tokens?: number;
  per_minute_token_budget?: number;
  log_content?: boolean;
}

export function useAgentsAdmin() {
  const [agents, setAgents] = useState<AgentConfig[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { fetchAgents: refetchAgentsStore } = useAgents();
  const [dbReady, setDbReady] = useState<boolean | null>(null);

  // Listen for backend DB ready signal so we avoid noisy errors on startup
  useEffect(() => {
    let unlisten: (() => void) | null = null;
    (async () => {
      try {
        unlisten = await listen<{ ready: boolean; error?: string }>('agents_db_ready', (e) => {
          setDbReady(e.payload.ready);
          if (!e.payload.ready && e.payload.error) {
            console.warn('[AgentsAdmin] agents_db_ready error:', e.payload.error);
          }
        });
      } catch (err) {
        console.warn('[AgentsAdmin] Failed to listen for agents_db_ready', err);
      }
    })();
    return () => { unlisten && unlisten(); };
  }, []);

  const fetchAgents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await invoke<AgentConfig[]>('list_agents');
      setAgents(result);
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : String(err);
      const errorMsg = rawMsg === 'AGENTS_DB_NOT_READY' ? 'Agent database not ready yet' : `Failed to fetch agents`;
      setError(errorMsg);
      if (rawMsg !== 'AGENTS_DB_NOT_READY') {
        toast.error(errorMsg);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  // Auto-retry once DB becomes ready
  useEffect(() => {
    if (dbReady) {
      fetchAgents();
    }
  }, [dbReady, fetchAgents]);

  const createAgent = useCallback(async (data: AgentFormData): Promise<AgentConfig | null> => {
    setLoading(true);
    setError(null);
    try {
      const id = data.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
      
      const existing = agents.find(a => a.id === id || a.name.toLowerCase() === data.name.toLowerCase());
      if (existing) {
        throw new Error(`Agent with name "${data.name}" already exists`);
      }

      const newAgent: NewAgent = {
        id,
        name: data.name,
        role: data.role,
        status: 'inactive',
        provider: data.provider,
        model: data.model,
        system_prompt: data.system_prompt,
        temperature: data.temperature,
        max_tokens: data.max_tokens,
        color: data.color,
        per_minute_token_budget: data.per_minute_token_budget,
        log_content: data.log_content,
      };

      const result = await invoke<AgentConfig>('create_agent', { new_agent: newAgent });
      await fetchAgents();
      await refetchAgentsStore();
      toast.success(`Agent "${data.name}" created successfully`);
      return result;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to create agent';
      setError(errorMsg);
      toast.error(errorMsg);
      return null;
    } finally {
      setLoading(false);
    }
  }, [agents, fetchAgents, refetchAgentsStore]);

  const updateAgent = useCallback(async (id: string, data: Partial<AgentFormData>): Promise<AgentConfig | null> => {
    setLoading(true);
    setError(null);
    try {
      const existing = agents.find(a => a.id === id);
      if (!existing) {
        throw new Error(`Agent with id "${id}" not found`);
      }

      if (data.name && data.name !== existing.name) {
        const duplicate = agents.find(a => a.id !== id && a.name.toLowerCase() === data.name!.toLowerCase());
        if (duplicate) {
          throw new Error(`Agent with name "${data.name}" already exists`);
        }
      }

      const update: UpdateAgent = {
        id,
        ...data,
      };

      const result = await invoke<AgentConfig>('update_agent', { update });
      await fetchAgents();
      await refetchAgentsStore();
      toast.success(`Agent "${result.name}" updated successfully`);
      return result;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to update agent';
      setError(errorMsg);
      toast.error(errorMsg);
      return null;
    } finally {
      setLoading(false);
    }
  }, [agents, fetchAgents, refetchAgentsStore]);

  const deleteAgent = useCallback(async (id: string): Promise<boolean> => {
    setLoading(true);
    setError(null);
    try {
      const agent = agents.find(a => a.id === id);
      if (!agent) {
        throw new Error(`Agent with id "${id}" not found`);
      }

      await invoke('delete_agent', { id });
      await fetchAgents();
      await refetchAgentsStore();
      toast.success(`Agent "${agent.name}" deleted successfully`);
      return true;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to delete agent';
      setError(errorMsg);
      toast.error(errorMsg);
      return false;
    } finally {
      setLoading(false);
    }
  }, [agents, fetchAgents, refetchAgentsStore]);

  const toggleAgentStatus = useCallback(async (id: string): Promise<boolean> => {
    setLoading(true);
    setError(null);
    try {
      const agent = agents.find(a => a.id === id);
      if (!agent) {
        throw new Error(`Agent with id "${id}" not found`);
      }

      const newStatus = agent.status === 'connected' ? 'disconnected' : 'connected';
      await invoke('set_agent_status', { id, status: newStatus });
      await fetchAgents();
      await refetchAgentsStore();
      toast.success(`Agent "${agent.name}" ${newStatus === 'connected' ? 'connected' : 'disconnected'}`);
      return true;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to toggle agent status';
      setError(errorMsg);
      toast.error(errorMsg);
      return false;
    } finally {
      setLoading(false);
    }
  }, [agents, fetchAgents, refetchAgentsStore]);

  const generateSlugFromName = useCallback((name: string): string => {
    return name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
  }, []);

  const validateUniqueName = useCallback((name: string, excludeId?: string): boolean => {
    return !agents.some(a => 
      a.id !== excludeId && 
      a.name.toLowerCase() === name.toLowerCase()
    );
  }, [agents]);

  return {
    agents,
    loading,
    error,
    fetchAgents,
    createAgent,
    updateAgent,
    deleteAgent,
    toggleAgentStatus,
    generateSlugFromName,
    validateUniqueName,
  };
}