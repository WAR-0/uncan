import React, { useCallback, useEffect, useState } from 'react'
import { listen } from '@/utils/tauriApi'
import { ApprovalsDiffPanel, type ChangeSet } from './ApprovalsDiffPanel'

export const ApprovalsDiffOverlay: React.FC = () => {
  const [visible, setVisible] = useState(false)
  const [workOrderId, setWorkOrderId] = useState<string>('')
  const [title, setTitle] = useState<string>('Work Order Changes')
  const [changeset, setChangeset] = useState<ChangeSet | null>(null)
  const [ciStatus, setCiStatus] = useState<'queued'|'running'|'success'|'failed'|'canceled'>('success')

  const onClose = useCallback(() => setVisible(false), [])

  useEffect(() => {
    let unlisten: (() => void) | null = null
    ;(async () => {
      // SPECIFIC LISTENER: Only for AMP (Agent Message Protocol) diff approval messages
      // This is NOT for general agent↔agent communication (handled by SwarmEventBus)
      unlisten = await listen('agent-communication', (evt: any) => {
        const msg = evt?.payload
        // STRICT GUARD: Only process AMP messages for diff approvals
        if (!msg || msg.message_type !== 'AMP') return
        try {
          const envelope = JSON.parse(msg.content)
          const intent = envelope?.intent
          if (!intent || intent.kind !== 'Diff') return
          const data = intent.data || {}
          const cs = data.changeset as ChangeSet | undefined
          if (cs && Array.isArray(cs.files)) {
            setWorkOrderId(data.work_order_id || envelope.work_order_id || '')
            setChangeset(cs)
            setTitle(`WO ${data.work_order_id ?? ''} — Proposed Changes`)
            setVisible(true)
          }
        } catch {
          // ignore malformed AMP content
        }
      })
    })()
    return () => { if (unlisten) unlisten() }
  }, [])

  if (!visible || !changeset) return null

  return (
    <div className="absolute bottom-4 right-4 w-[720px] max-w-[95vw] max-h-[70vh] pointer-events-auto bg-gray-900/95 border border-gray-700 rounded-lg shadow-2xl overflow-hidden" role="dialog" aria-modal="false" aria-label="Approvals Diff Panel">
      <div className="flex items-center justify-between px-3 py-2 border-b border-gray-800">
        <div className="text-sm text-gray-200 font-medium">{title}</div>
        <div className="flex items-center gap-2">
          <button onClick={onClose} className="text-gray-300 hover:text-white text-sm px-2 py-1 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-gray-900" aria-label="Close diff panel">✕</button>
        </div>
      </div>
      <div className="p-3 overflow-auto" style={{ maxHeight: '60vh' }}>
        <ApprovalsDiffPanel
          workOrderId={workOrderId}
          title={title}
          changeset={changeset}
          ciStatus={ciStatus}
          initialApproved={false}
        />
      </div>
    </div>
  )
}

export default ApprovalsDiffOverlay


