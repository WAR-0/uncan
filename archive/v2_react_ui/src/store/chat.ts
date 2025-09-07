import { create } from 'zustand';
import { Conversation, Message, ProviderSettings } from '../types/backend-events';

interface OptimisticMessage extends Message {
  tempId?: string;
  isPending?: boolean;
  isError?: boolean;
}

interface ChatStore {
  // State
  conversations: Record<string, Conversation>;
  activeConversationId: string | null;
  messages: Record<string, OptimisticMessage[]>; // conversationId -> messages
  providerSettings: ProviderSettings | null;
  
  // UI-only state
  isTyping: boolean;
  optimisticMessages: Map<string, OptimisticMessage>; // tempId -> message
  
  // Actions - No API calls, only state updates
  addConversation: (conversation: Conversation) => void;
  deleteConversation: (conversationId: string) => void;
  setActiveConversation: (conversationId: string | null) => void;
  
  addMessage: (conversationId: string, message: Message) => void;
  addOptimisticMessage: (conversationId: string, tempId: string, message: Omit<Message, 'id'>) => void;
  confirmOptimisticMessage: (tempId: string, realMessage: Message) => void;
  rollbackOptimisticMessage: (tempId: string) => void;
  
  updateProviderSettings: (settings: ProviderSettings) => void;
  setTyping: (isTyping: boolean) => void;
  
  // Getters
  getActiveConversation: () => Conversation | null;
  getConversationMessages: (conversationId: string) => OptimisticMessage[];
}

export const useChatStore = create<ChatStore>((set, get) => ({
  // Initial state
  conversations: {},
  activeConversationId: null,
  messages: {},
  providerSettings: null,
  isTyping: false,
  optimisticMessages: new Map(),
  
  // Actions
  addConversation: (conversation) => set((state) => ({
    conversations: {
      ...state.conversations,
      [conversation.id]: conversation,
    },
    messages: {
      ...state.messages,
      [conversation.id]: conversation.messages || [],
    },
  })),
  
  deleteConversation: (conversationId) => set((state) => {
    const { [conversationId]: _, ...remainingConversations } = state.conversations;
    const { [conversationId]: __, ...remainingMessages } = state.messages;
    
    return {
      conversations: remainingConversations,
      messages: remainingMessages,
      activeConversationId: state.activeConversationId === conversationId 
        ? null 
        : state.activeConversationId,
    };
  }),
  
  setActiveConversation: (conversationId) => set({ activeConversationId: conversationId }),
  
  addMessage: (conversationId, message) => set((state) => {
    const existingMessages = state.messages[conversationId] || [];
    
    // Check if this is confirming an optimistic message
    const optimisticIndex = existingMessages.findIndex(
      m => m.tempId && state.optimisticMessages.has(m.tempId!)
    );
    
    if (optimisticIndex !== -1) {
      // Replace optimistic message with real one
      const updatedMessages = [...existingMessages];
      updatedMessages[optimisticIndex] = message;
      
      return {
        messages: {
          ...state.messages,
          [conversationId]: updatedMessages,
        },
      };
    }
    
    // Regular message add
    return {
      messages: {
        ...state.messages,
        [conversationId]: [...existingMessages, message],
      },
    };
  }),
  
  addOptimisticMessage: (conversationId, tempId, messageData) => set((state) => {
    const optimisticMessage: OptimisticMessage = {
      ...messageData,
      id: tempId,
      tempId,
      isPending: true,
      timestamp: new Date().toISOString(),
    };
    
    const updatedOptimistic = new Map(state.optimisticMessages);
    updatedOptimistic.set(tempId, optimisticMessage);
    
    return {
      messages: {
        ...state.messages,
        [conversationId]: [
          ...(state.messages[conversationId] || []),
          optimisticMessage,
        ],
      },
      optimisticMessages: updatedOptimistic,
    };
  }),
  
  confirmOptimisticMessage: (tempId, realMessage) => set((state) => {
    const optimistic = state.optimisticMessages.get(tempId);
    if (!optimistic) return state;
    
    const conversationId = Object.keys(state.messages).find(convId =>
      state.messages[convId].some(m => m.tempId === tempId)
    );
    
    if (!conversationId) return state;
    
    const updatedMessages = state.messages[conversationId].map(msg =>
      msg.tempId === tempId ? { ...realMessage, isPending: false } : msg
    );
    
    const updatedOptimistic = new Map(state.optimisticMessages);
    updatedOptimistic.delete(tempId);
    
    return {
      messages: {
        ...state.messages,
        [conversationId]: updatedMessages,
      },
      optimisticMessages: updatedOptimistic,
    };
  }),
  
  rollbackOptimisticMessage: (tempId) => set((state) => {
    const conversationId = Object.keys(state.messages).find(convId =>
      state.messages[convId].some(m => m.tempId === tempId)
    );
    
    if (!conversationId) return state;
    
    const updatedMessages = state.messages[conversationId].map(msg =>
      msg.tempId === tempId ? { ...msg, isPending: false, isError: true } : msg
    );
    
    const updatedOptimistic = new Map(state.optimisticMessages);
    updatedOptimistic.delete(tempId);
    
    return {
      messages: {
        ...state.messages,
        [conversationId]: updatedMessages,
      },
      optimisticMessages: updatedOptimistic,
    };
  }),
  
  updateProviderSettings: (settings) => set({ providerSettings: settings }),
  
  setTyping: (isTyping) => set({ isTyping }),
  
  // Getters
  getActiveConversation: () => {
    const state = get();
    return state.activeConversationId 
      ? state.conversations[state.activeConversationId] || null
      : null;
  },
  
  getConversationMessages: (conversationId) => {
    const state = get();
    return state.messages[conversationId] || [];
  },
}));