import { useState } from 'react';

interface Message {
  id: string;
  content: string;
  sender: 'user' | 'system' | 'agent';
  timestamp: number;
  agentName?: string;
}

interface SimpleChatProps {
  messages?: Message[];
  onSendMessage?: (content: string) => void;
  placeholder?: string;
}

export function SimpleChat({ 
  messages = [], 
  onSendMessage, 
  placeholder = "Type a message..."
}: SimpleChatProps) {
  const [inputValue, setInputValue] = useState('');

  const handleSend = () => {
    if (inputValue.trim() && onSendMessage) {
      onSendMessage(inputValue.trim());
      setInputValue('');
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const containerStyle: React.CSSProperties = {
    height: '100%',
    display: 'flex',
    flexDirection: 'column'
  };

  const messagesStyle: React.CSSProperties = {
    flex: 1,
    padding: '16px',
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px'
  };

  const messageStyle = (sender: string): React.CSSProperties => ({
    padding: '12px 16px',
    borderRadius: '8px',
    maxWidth: '90%',
    alignSelf: sender === 'user' ? 'flex-end' : 'flex-start',
    background: sender === 'user' 
      ? 'rgba(0, 136, 255, 0.2)' 
      : sender === 'system'
      ? 'rgba(255, 193, 7, 0.2)'
      : 'rgba(255, 255, 255, 0.1)',
    border: `1px solid ${
      sender === 'user' 
        ? 'rgba(0, 136, 255, 0.3)' 
        : sender === 'system'
        ? 'rgba(255, 193, 7, 0.3)'
        : 'rgba(255, 255, 255, 0.2)'
    }`,
    wordWrap: 'break-word'
  });

  const inputContainerStyle: React.CSSProperties = {
    padding: '16px',
    borderTop: '1px solid rgba(255, 255, 255, 0.1)',
    background: 'rgba(0, 0, 0, 0.2)',
    display: 'flex',
    gap: '8px',
    alignItems: 'flex-end'
  };

  const inputStyle: React.CSSProperties = {
    flex: 1,
    background: 'rgba(255, 255, 255, 0.1)',
    border: '1px solid rgba(255, 255, 255, 0.2)',
    borderRadius: '6px',
    padding: '12px',
    color: '#ffffff',
    fontSize: '14px',
    resize: 'none',
    minHeight: '24px',
    maxHeight: '120px',
    fontFamily: 'inherit'
  };

  const sendButtonStyle: React.CSSProperties = {
    background: 'rgba(0, 136, 255, 0.3)',
    border: '1px solid rgba(0, 136, 255, 0.5)',
    borderRadius: '6px',
    padding: '12px 16px',
    color: '#ffffff',
    cursor: inputValue.trim() ? 'pointer' : 'not-allowed',
    opacity: inputValue.trim() ? 1 : 0.5,
    transition: 'all 0.2s ease',
    fontSize: '14px'
  };

  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  const getSenderLabel = (message: Message) => {
    if (message.sender === 'user') return 'You';
    if (message.sender === 'system') return 'System';
    return message.agentName || 'Agent';
  };

  // Demo messages if none provided
  const displayMessages = messages.length > 0 ? messages : [
    {
      id: '1',
      content: 'V8 Engine initialized successfully. Physics simulation ready.',
      sender: 'system' as const,
      timestamp: Date.now() - 60000
    },
    {
      id: '2', 
      content: 'Graph visualization active. 12 nodes, 11 links rendered.',
      sender: 'agent' as const,
      timestamp: Date.now() - 30000,
      agentName: 'GraphManager'
    }
  ];

  return (
    <div style={containerStyle}>
      {/* Messages */}
      <div style={messagesStyle}>
        {displayMessages.map((message) => (
          <div key={message.id} style={messageStyle(message.sender)}>
            <div style={{
              fontSize: '12px',
              opacity: 0.7,
              marginBottom: '4px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <span>{getSenderLabel(message)}</span>
              <span>{formatTime(message.timestamp)}</span>
            </div>
            <div style={{ fontSize: '14px', lineHeight: '1.4' }}>
              {message.content}
            </div>
          </div>
        ))}
        
        {displayMessages.length === 0 && (
          <div style={{
            textAlign: 'center',
            color: '#888',
            fontStyle: 'italic',
            marginTop: '40px'
          }}>
            No messages yet. Start a conversation!
          </div>
        )}
      </div>

      {/* Input */}
      <div style={inputContainerStyle}>
        <textarea
          style={inputStyle}
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyPress={handleKeyPress}
          placeholder={placeholder}
          rows={1}
        />
        <button
          style={sendButtonStyle}
          onClick={handleSend}
          disabled={!inputValue.trim()}
          onMouseEnter={(e) => {
            if (inputValue.trim()) {
              e.currentTarget.style.background = 'rgba(0, 136, 255, 0.4)';
            }
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'rgba(0, 136, 255, 0.3)';
          }}
        >
          Send
        </button>
      </div>
    </div>
  );
}