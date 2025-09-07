import React, { useEffect } from 'react';
import { useBackendSyncInitializer } from './hooks/useBackendSync';
import { ConnectionStatus } from './components/ConnectionStatus';
import { ChatExample } from './components/ChatExample';

/**
 * Example App component showing how to integrate the new backend sync system
 */
export const AppWithBackendSync: React.FC = () => {
  // Initialize backend event synchronization
  const { isConnected } = useBackendSyncInitializer();

  useEffect(() => {
    console.log('[App] Backend sync initialized, connected:', isConnected);
  }, [isConnected]);

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {/* Your existing app content */}
      <div className="container mx-auto p-4">
        <h1 className="text-2xl font-bold mb-4">Uncan.AI - Event-Driven Frontend</h1>
        
        {/* Example chat component using the new pattern */}
        <div className="h-96 border rounded-lg">
          <ChatExample />
        </div>
        
        {/* Connection status indicator */}
        <ConnectionStatus />
      </div>
    </div>
  );
};

export default AppWithBackendSync;