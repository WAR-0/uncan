import { useEffect } from 'react';
import { useAppStore } from '@/store';

export function useKeyboardShortcuts() {
  const { 
    tabs, 
    activeTabId, 
    addTab, 
    removeTab, 
    setActiveTab
  } = useAppStore();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Check for Cmd/Ctrl modifier
      const isMod = event.metaKey || event.ctrlKey;
      
      if (isMod) {
        // Cmd/Ctrl + T: New tab
        if (event.key === 't') {
          event.preventDefault();
          addTab(`Terminal ${tabs.length + 1}`);
        }
        
        // Cmd/Ctrl + W: Close current tab
        else if (event.key === 'w' && activeTabId) {
          event.preventDefault();
          removeTab(activeTabId);
        }
        
        // Cmd/Ctrl + Number: Switch to tab by index
        else if (event.key >= '1' && event.key <= '9') {
          event.preventDefault();
          const tabIndex = parseInt(event.key) - 1;
          if (tabs[tabIndex]) {
            setActiveTab(tabs[tabIndex].id);
          }
        }
        
        // Cmd/Ctrl + Tab: Next tab
        else if (event.key === 'Tab' && !event.shiftKey) {
          event.preventDefault();
          const currentIndex = tabs.findIndex(t => t.id === activeTabId);
          const nextIndex = (currentIndex + 1) % tabs.length;
          if (tabs[nextIndex]) {
            setActiveTab(tabs[nextIndex].id);
          }
        }
        
        // Cmd/Ctrl + Shift + Tab: Previous tab
        else if (event.key === 'Tab' && event.shiftKey) {
          event.preventDefault();
          const currentIndex = tabs.findIndex(t => t.id === activeTabId);
          const prevIndex = currentIndex === 0 ? tabs.length - 1 : currentIndex - 1;
          if (tabs[prevIndex]) {
            setActiveTab(tabs[prevIndex].id);
          }
        }
        
        // Cmd/Ctrl + Shift + T: Reopen closed tab (future feature)
        else if (event.key === 'T' && event.shiftKey) {
          event.preventDefault();
          // TODO: Implement tab history for reopening
        }
      }
      
      // Alt + Number: Quick switch (alternative for Windows/Linux)
      else if (event.altKey && event.key >= '1' && event.key <= '9') {
        event.preventDefault();
        const tabIndex = parseInt(event.key) - 1;
        if (tabs[tabIndex]) {
          setActiveTab(tabs[tabIndex].id);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [tabs, activeTabId, addTab, removeTab, setActiveTab]);
}

// Hook to display keyboard shortcuts
export function useKeyboardShortcutsList() {
  const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
  const modKey = isMac ? '⌘' : 'Ctrl';
  
  return [
    { keys: `${modKey} + T`, description: 'New terminal tab' },
    { keys: `${modKey} + W`, description: 'Close current tab' },
    { keys: `${modKey} + 1-9`, description: 'Switch to tab by number' },
    { keys: `${modKey} + Tab`, description: 'Next tab' },
    { keys: `${modKey} + Shift + Tab`, description: 'Previous tab' },
    { keys: `${modKey} + D`, description: 'Toggle delegation visualizer' },
    { keys: `${modKey} + O`, description: 'Toggle orchestration view' },
    { keys: `${modKey} + G`, description: 'Toggle agent grid' },
    { keys: `${modKey} + Y`, description: 'Toggle agent terminal output' },
    { keys: 'Alt + 1-9', description: 'Quick switch to tab' },
    { keys: 'ESC', description: 'Dismiss agent suggestions' },
  ];
}