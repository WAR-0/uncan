import React, { useEffect, useState } from 'react';
import { useConnectionStore } from '../../store/connection';
import { useBackendSyncInitializer } from '../../hooks/useBackendSync';

export const ConnectionStatus: React.FC = () => {
  const { connectionStatus, lastEventTime, eventCount, errors } = useConnectionStore();
  const { isConnected } = useBackendSyncInitializer();
  const [timeSinceLastEvent, setTimeSinceLastEvent] = useState<string>('--');

  useEffect(() => {
    const updateTimer = setInterval(() => {
      if (lastEventTime) {
        const seconds = Math.floor((Date.now() - lastEventTime.getTime()) / 1000);
        if (seconds < 60) {
          setTimeSinceLastEvent(`${seconds}s ago`);
        } else if (seconds < 3600) {
          setTimeSinceLastEvent(`${Math.floor(seconds / 60)}m ago`);
        } else {
          setTimeSinceLastEvent(`${Math.floor(seconds / 3600)}h ago`);
        }
      }
    }, 1000);

    return () => clearInterval(updateTimer);
  }, [lastEventTime]);

  const getStatusColor = () => {
    switch (connectionStatus) {
      case 'connected':
        return 'bg-green-500';
      case 'disconnected':
        return 'bg-gray-500';
      case 'error':
        return 'bg-red-500';
      case 'reconnecting':
        return 'bg-yellow-500';
      default:
        return 'bg-gray-500';
    }
  };

  const getStatusText = () => {
    switch (connectionStatus) {
      case 'connected':
        return 'Connected';
      case 'disconnected':
        return 'Disconnected';
      case 'error':
        return 'Connection Error';
      case 'reconnecting':
        return 'Reconnecting...';
      default:
        return 'Unknown';
    }
  };

  return (
    <div className="fixed bottom-4 right-4 bg-gray-800 rounded-lg shadow-lg p-4 text-white text-sm">
      <div className="flex items-center space-x-3 mb-2">
        <div className={`w-3 h-3 rounded-full ${getStatusColor()} ${connectionStatus === 'reconnecting' ? 'animate-pulse' : ''}`} />
        <span className="font-medium">{getStatusText()}</span>
      </div>
      
      <div className="text-xs text-gray-400 space-y-1">
        <div>Last event: {timeSinceLastEvent}</div>
        <div>Total events: {eventCount.toLocaleString()}</div>
        {errors.length > 0 && (
          <div className="text-red-400">
            {errors.length} error{errors.length !== 1 ? 's' : ''} in last session
          </div>
        )}
      </div>

      {connectionStatus === 'disconnected' && (
        <div className="mt-3 text-xs text-yellow-400">
          Actions are being queued and will be processed when connection is restored
        </div>
      )}
    </div>
  );
};

export default ConnectionStatus;