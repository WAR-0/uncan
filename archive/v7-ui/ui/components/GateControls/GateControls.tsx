import { useState } from 'react';
import { Button } from '@/components/ui/Button';

interface GateControlsProps {
  selectedGate?: {
    id: string;
    name?: string;
    status?: 'blocked' | 'approved' | 'pending';
    nodeId?: string;
  };
  onGateReleased?: (gateId: string) => void;
  className?: string;
}

export function GateControls({ selectedGate, onGateReleased, className = '' }: GateControlsProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lastAction, setLastAction] = useState<string | null>(null);

  const handleApprove = async () => {
    if (!selectedGate) return;
    
    setIsSubmitting(true);
    setLastAction(null);

    try {
      // Send event via POST /events (viz write-path)
      const response = await fetch('http://localhost:7001/events', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json' 
        },
        body: JSON.stringify({
          type: 'GateReleased',
          actor: 'ui-user', // Could be actual user ID
          payload: { 
            gate_id: selectedGate.id,
            node_id: selectedGate.nodeId,
            gate_name: selectedGate.name,
            approved_at: new Date().toISOString(),
            previous_status: selectedGate.status
          }
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();
      console.log('✅ Gate release event posted:', result);
      
      setLastAction('approved');
      
      // Notify parent component
      if (onGateReleased) {
        onGateReleased(selectedGate.id);
      }

    } catch (error) {
      console.error('❌ Failed to approve gate:', error);
      setLastAction('error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReject = async () => {
    if (!selectedGate) return;
    
    setIsSubmitting(true);
    setLastAction(null);

    try {
      // Send rejection event
      const response = await fetch('http://localhost:7001/events', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json' 
        },
        body: JSON.stringify({
          type: 'GateBlocked',
          actor: 'ui-user',
          payload: { 
            gate_id: selectedGate.id,
            node_id: selectedGate.nodeId,
            gate_name: selectedGate.name,
            rejected_at: new Date().toISOString(),
            previous_status: selectedGate.status
          }
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();
      console.log('✅ Gate rejection event posted:', result);
      
      setLastAction('rejected');

    } catch (error) {
      console.error('❌ Failed to reject gate:', error);
      setLastAction('error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const canApprove = selectedGate && selectedGate.status !== 'approved' && !isSubmitting;
  const canReject = selectedGate && selectedGate.status !== 'blocked' && !isSubmitting;

  return (
    <div className={`bg-bg-secondary border border-border-subtle rounded-lg p-4 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-text-primary">Gate Controls</h3>
        {lastAction && (
          <div className={`text-xs px-2 py-1 rounded ${
            lastAction === 'approved' ? 'bg-success/20 text-success' :
            lastAction === 'rejected' ? 'bg-error/20 text-error' :
            'bg-error/20 text-error'
          }`}>
            {lastAction === 'approved' ? '✓ Approved' :
             lastAction === 'rejected' ? '✗ Rejected' :
             '! Error'}
          </div>
        )}
      </div>

      {/* Gate Information */}
      <div className="mb-4">
        {selectedGate ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-text-muted">Selected Gate:</span>
              <span className="text-xs font-mono text-text-primary">{selectedGate.id}</span>
            </div>
            {selectedGate.name && (
              <div className="flex items-center justify-between">
                <span className="text-xs text-text-muted">Name:</span>
                <span className="text-xs text-text-primary">{selectedGate.name}</span>
              </div>
            )}
            {selectedGate.nodeId && (
              <div className="flex items-center justify-between">
                <span className="text-xs text-text-muted">Node:</span>
                <span className="text-xs font-mono text-text-primary">{selectedGate.nodeId}</span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-xs text-text-muted">Status:</span>
              <div className={`text-xs px-2 py-0.5 rounded ${
                selectedGate.status === 'approved' ? 'bg-success/20 text-success' :
                selectedGate.status === 'blocked' ? 'bg-error/20 text-error' :
                'bg-warning/20 text-warning'
              }`}>
                {selectedGate.status || 'pending'}
              </div>
            </div>
          </div>
        ) : (
          <div className="text-center text-text-muted text-xs py-2">
            No gate selected
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex gap-2">
        <Button
          onClick={handleApprove}
          disabled={!canApprove}
          className={`flex-1 text-xs py-2 ${
            canApprove 
              ? 'bg-success hover:bg-success-hover text-white' 
              : 'bg-bg-tertiary text-text-muted cursor-not-allowed'
          }`}
        >
          {isSubmitting ? (
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 border border-white border-t-transparent rounded-full animate-spin"></div>
              <span>Processing...</span>
            </div>
          ) : (
            'Approve Plan'
          )}
        </Button>
        
        <Button
          onClick={handleReject}
          disabled={!canReject}
          className={`flex-1 text-xs py-2 ${
            canReject 
              ? 'bg-error hover:bg-error-hover text-white' 
              : 'bg-bg-tertiary text-text-muted cursor-not-allowed'
          }`}
        >
          {isSubmitting ? 'Processing...' : 'Reject'}
        </Button>
      </div>

      {/* Status Messages */}
      {!selectedGate && (
        <div className="mt-3 text-xs text-text-muted text-center">
          Select a gate to enable controls
        </div>
      )}
    </div>
  );
}