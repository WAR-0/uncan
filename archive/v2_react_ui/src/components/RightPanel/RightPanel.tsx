import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { UserSquare2, MessageSquare, Users, Activity } from 'lucide-react';
import { DirectorChat } from '../DirectorChat/DirectorChat';
import { LiveDiscussionContent } from '../LiveDiscussionContent/LiveDiscussionContent';
import { AgentsPanel } from '../AgentsPanel';
import { EventInspector } from '../EventInspector';
import { GateControls } from '../GateControls';
import { useLayout } from '@/store/layout';
import { UIEventBus } from '@/lib/UIEventBus';

type TabId = 'director-chat' | 'live-discussion' | 'agents' | 'events';

// Check for reduced motion preference
const prefersReducedMotion = () => {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
};

// Load saved width from localStorage
const loadSavedWidth = (): number => {
  const saved = localStorage.getItem('rightPanelWidth');
  return saved ? parseInt(saved, 10) : 520; // Default width
};

// Save width to localStorage
const saveWidth = (width: number) => {
  localStorage.setItem('rightPanelWidth', width.toString());
};

export function RightPanel() {
  const { rightRailWidth: defaultWidth } = useLayout();
  const [rightRailWidth, setRightRailWidth] = useState(() => loadSavedWidth());
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>('director-chat');

  // Save width changes to localStorage
  useEffect(() => {
    if (rightRailWidth !== defaultWidth) {
      saveWidth(rightRailWidth);
    }
  }, [rightRailWidth, defaultWidth]);

  const handleTabClick = (tabId: TabId) => {
    if (activeTab === tabId && isOpen) {
      // Close if clicking active tab
      setIsOpen(false);
      UIEventBus.emit('layout:right-panel:close', {});
    } else {
      // Open and switch to tab
      setActiveTab(tabId);
      setIsOpen(true);
      UIEventBus.emit('layout:right-panel:open', { tabId });
    }
  };

  const tabs = [
    {
      id: 'director-chat' as TabId,
      icon: UserSquare2,
      label: 'Director',
      ariaLabel: 'Director Chat',
      top: 'top-14',
    },
    {
      id: 'live-discussion' as TabId,
      icon: MessageSquare,
      label: 'Live Discussion',
      ariaLabel: 'Live Discussion Panel',
      top: 'top-[101px]',  // 56px (top-14) + 40px (tab height) + 5px gap
    },
    {
      id: 'agents' as TabId,
      icon: Users,
      label: 'Agents',
      ariaLabel: 'Agents Management',
      top: 'top-[146px]',  // 101px + 40px (tab height) + 5px gap
    },
    {
      id: 'events' as TabId,
      icon: Activity,
      label: 'Events',
      ariaLabel: 'Event Inspector',
      top: 'top-[191px]',  // 146px + 40px (tab height) + 5px gap
    },
  ];

  // Animation settings based on motion preference
  const animationTransition = prefersReducedMotion()
    ? { duration: 0.01 } // Near-instant for reduced motion
    : { type: 'spring' as const, stiffness: 260, damping: 30 };

  return (
    <motion.aside
      initial={{ x: rightRailWidth }}
      animate={{ x: isOpen ? 0 : rightRailWidth }}
      transition={animationTransition}
      className="fixed top-0 right-0 h-full"
      style={{ width: rightRailWidth, pointerEvents: isOpen ? 'auto' : 'none' }}
      role="complementary"
      aria-label="Side panel"
    >
      <div className={`h-full flex flex-col bg-bg-primary/98 border-l-2 shadow-xl relative transition-colors z-20 ${
        isOpen ? 'border-l-accent' : 'border-l-border-subtle'
      }`} style={{ width: rightRailWidth }}>
        {/* Tabs attached to the panel */}
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const isActiveAndOpen = isActive && isOpen;
          
          return (
            <button
              key={tab.id}
              onClick={() => handleTabClick(tab.id)}
              style={{ 
                left: '-40px',
                clipPath: isActiveAndOpen ? 'none' : 'inset(0 3px 0 0)',
                borderRightColor: isActiveAndOpen ? undefined : 'rgb(203 166 247)',
                borderLeftColor: isActiveAndOpen ? undefined : 'rgb(203 166 247 / 0.3)',
                borderTopColor: isActiveAndOpen ? undefined : 'rgb(203 166 247 / 0.3)',
                borderBottomColor: isActiveAndOpen ? undefined : 'rgb(203 166 247 / 0.3)'
              }}
              className={`absolute ${tab.top} w-10 h-10 rounded-l-md border-2 shadow-md flex items-center justify-center transition-all pointer-events-auto ${
                isActiveAndOpen
                  ? 'bg-bg-primary text-text-primary border-accent z-30 border-r-0'
                  : 'bg-bg-secondary/90 text-text-muted hover:text-text-secondary hover:bg-bg-secondary z-10'
              }`}
              aria-label={tab.ariaLabel}
              aria-expanded={isActiveAndOpen}
              aria-controls={`panel-${tab.id}`}
              title={isActiveAndOpen ? `Close ${tab.label}` : `Open ${tab.label}`}
            >
              <tab.icon className="w-5 h-5" aria-hidden="true" />
            </button>
          );
        })}

        {/* Panel Header */}
        <div className="flex items-center justify-between px-3 py-2 border-b border-border-subtle bg-bg-secondary/50">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-text-primary">
              {activeTab === 'director-chat' ? 'Director' : 
               activeTab === 'live-discussion' ? 'Live Discussion' : 
               activeTab === 'agents' ? 'Agents' : 'Events'}
            </span>
          </div>
          <button
            onClick={() => setIsOpen(false)}
            className="w-6 h-6 flex items-center justify-center rounded hover:bg-bg-tertiary text-text-muted hover:text-text-primary transition-colors"
            aria-label="Close panel"
            title="Close"
          >
            ✕
          </button>
        </div>

        {/* Panel Content */}
        <div className="flex-1 overflow-hidden relative">
          {/* Director Chat */}
          <div
            id="panel-director-chat"
            role="tabpanel"
            aria-labelledby="tab-director-chat"
            className={`absolute inset-0 transition-opacity ${
              activeTab === 'director-chat' ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
            }`}
            aria-hidden={activeTab !== 'director-chat'}
          >
            <DirectorChat className="h-full" />
          </div>

          {/* Live Discussion */}
          <div
            id="panel-live-discussion"
            role="tabpanel"
            aria-labelledby="tab-live-discussion"
            className={`absolute inset-0 transition-opacity ${
              activeTab === 'live-discussion' ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
            }`}
            aria-hidden={activeTab !== 'live-discussion'}
          >
            <LiveDiscussionContent />
          </div>

          {/* Agents Panel */}
          <div
            id="panel-agents"
            role="tabpanel"
            aria-labelledby="tab-agents"
            className={`absolute inset-0 transition-opacity ${
              activeTab === 'agents' ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
            }`}
            aria-hidden={activeTab !== 'agents'}
          >
            <AgentsPanel />
          </div>

          {/* Events Panel */}
          <div
            id="panel-events"
            role="tabpanel"
            aria-labelledby="tab-events"
            className={`absolute inset-0 transition-opacity ${
              activeTab === 'events' ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
            }`}
            aria-hidden={activeTab !== 'events'}
          >
            <div className="h-full flex flex-col">
              {/* Gate Controls */}
              <div className="p-4 border-b border-border-subtle">
                <GateControls 
                  selectedGate={{
                    id: 'demo-gate-001',
                    name: 'Demo Approval Gate',
                    status: 'pending',
                    nodeId: 'node-alpha'
                  }}
                  onGateReleased={(gateId) => {
                    console.log('Gate released:', gateId);
                  }}
                />
              </div>
              
              {/* Event Inspector */}
              <div className="flex-1">
                <EventInspector 
                  nodeId="node-alpha"
                  className="h-full"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.aside>
  );
}