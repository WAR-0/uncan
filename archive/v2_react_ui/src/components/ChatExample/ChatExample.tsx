import React, { useState } from 'react';
import { useChatStore } from '../../store/chat';
import { useTauriCommands } from '../../hooks/useTauriCommands';
import { useConnectionStore } from '../../store/connection';

/**
 * Example component showing the new pattern:
 * - Components call Tauri commands directly
 * - Stores only manage state, no API calls
 * - Optimistic updates with rollback
 * - Connection status awareness
 */
export const ChatExample: React.FC = () => {
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  
  const { activeConversationId, getConversationMessages, isTyping } = useChatStore();
  const { isConnected } = useConnectionStore();
  const { sendMessage, createConversation } = useTauriCommands();
  
  const messages = activeConversationId ? getConversationMessages(activeConversationId) : [];

  const handleSendMessage = async () => {
    if (!message.trim()) return;
    
    // If no active conversation, create one first
    let conversationId = activeConversationId;
    if (!conversationId) {
      setIsLoading(true);
      try {
        const result = await createConversation('New Conversation');
        if (result && 'id' in result) {
          conversationId = result.id;
        } else {
          console.error('Failed to create conversation');
          setIsLoading(false);
          return;
        }
      } catch (error) {
        console.error('Failed to create conversation:', error);
        setIsLoading(false);
        return;
      }
    }
    
    // Clear input immediately for better UX
    const messageContent = message;
    setMessage('');
    
    if (!conversationId) {
      console.error('Failed to get conversation ID');
      setIsLoading(false);
      return;
    }
    
    try {
      // This will handle optimistic updates automatically
      await sendMessage(conversationId, messageContent);
    } catch (error) {
      // Error is already handled by the command hook
      // The optimistic message will show as error state
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-gray-900 text-white">
      {/* Connection status banner */}
      {!isConnected() && (
        <div className="bg-yellow-600 text-white px-4 py-2 text-sm">
          Currently offline - messages will be sent when connection is restored
        </div>
      )}
      
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`
                max-w-xs lg:max-w-md px-4 py-2 rounded-lg
                ${msg.role === 'user' ? 'bg-blue-600' : 'bg-gray-700'}
                ${msg.isPending ? 'opacity-70' : ''}
                ${msg.isError ? 'bg-red-600' : ''}
              `}
            >
              <p className="text-sm">{msg.content}</p>
              {msg.isPending && (
                <p className="text-xs mt-1 opacity-50">Sending...</p>
              )}
              {msg.isError && (
                <p className="text-xs mt-1">Failed to send - will retry</p>
              )}
            </div>
          </div>
        ))}
        
        {isTyping && (
          <div className="flex justify-start">
            <div className="bg-gray-700 px-4 py-2 rounded-lg">
              <div className="flex space-x-1">
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" />
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }} />
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
              </div>
            </div>
          </div>
        )}
      </div>
      
      {/* Input */}
      <div className="border-t border-gray-700 p-4">
        <form onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }} className="flex space-x-2">
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Type a message..."
            disabled={isLoading}
            className="flex-1 bg-gray-800 text-white px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={isLoading || !message.trim()}
            className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 px-6 py-2 rounded-lg transition-colors"
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
};

export default ChatExample;