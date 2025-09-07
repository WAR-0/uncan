import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, MessageSquare, Users, Activity } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLayout } from '@/store/layout';

type TabId = 'director-chat' | 'live-discussion' | 'agents';

interface Tab {
  id: TabId;
  label: string;
  icon: React.ReactNode;
  content: React.ReactNode;
}

export const RightPanel: React.FC = () => {
  const layout = useLayout();
  const [activeTab, setActiveTab] = useState<TabId>('director-chat');
  const [isCollapsed, setIsCollapsed] = useState(false);

  const tabs: Tab[] = [
    {
      id: 'director-chat',
      label: 'Director Chat',
      icon: <MessageSquare size={18} />,
      content: (
        <div style={{ padding: '1rem' }}>
          <h3>Director Chat</h3>
          <p>Chat interface will be implemented here</p>
        </div>
      )
    },
    {
      id: 'live-discussion',
      label: 'Live Discussion',
      icon: <Activity size={18} />,
      content: (
        <div style={{ padding: '1rem' }}>
          <h3>Live Discussion</h3>
          <p>Live agent discussions will appear here</p>
        </div>
      )
    },
    {
      id: 'agents',
      label: 'Agents',
      icon: <Users size={18} />,
      content: (
        <div style={{ padding: '1rem' }}>
          <h3>Agents</h3>
          <p>Agent management interface</p>
        </div>
      )
    }
  ];

  const activeTabData = tabs.find(t => t.id === activeTab);

  return (
    <motion.div
      className="right-panel"
      animate={{ width: isCollapsed ? 48 : 520 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      style={{
        position: 'fixed',
        right: 0,
        top: 0,
        bottom: 0,
        backgroundColor: 'rgba(17, 24, 39, 0.95)',
        borderLeft: '1px solid rgba(255, 255, 255, 0.1)',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 100,
        backdropFilter: 'blur(10px)'
      }}
    >
      {/* Collapse Toggle */}
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        style={{
          position: 'absolute',
          left: '-24px',
          top: '50%',
          transform: 'translateY(-50%)',
          width: '24px',
          height: '48px',
          backgroundColor: 'rgba(17, 24, 39, 0.95)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRight: 'none',
          borderRadius: '4px 0 0 4px',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#9ca3af'
        }}
      >
        {isCollapsed ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
      </button>

      {/* Tab Navigation */}
      <div
        style={{
          display: 'flex',
          borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
          backgroundColor: 'rgba(31, 41, 55, 0.5)'
        }}
      >
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              flex: isCollapsed ? '0 0 48px' : 1,
              padding: isCollapsed ? '0.75rem 0' : '0.75rem 1rem',
              backgroundColor: activeTab === tab.id ? 'rgba(59, 130, 246, 0.1)' : 'transparent',
              borderBottom: activeTab === tab.id ? '2px solid #3b82f6' : '2px solid transparent',
              color: activeTab === tab.id ? '#3b82f6' : '#9ca3af',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: isCollapsed ? 'center' : 'flex-start',
              gap: '0.5rem',
              transition: 'all 0.2s',
              fontSize: '0.875rem',
              fontWeight: 500
            }}
          >
            {tab.icon}
            {!isCollapsed && <span>{tab.label}</span>}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <AnimatePresence mode="wait">
        {!isCollapsed && activeTabData && (
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
            style={{
              flex: 1,
              overflow: 'auto',
              color: '#e5e7eb'
            }}
          >
            {activeTabData.content}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};