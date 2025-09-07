import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { invoke, listen, type TauriEventPayload } from '@/utils/tauriApi'

type Hunk = {
  before_hash: string
  unified: string
}

type FileChange = {
  path: string
  hunks: Hunk[]
}

export type ChangeSet = {
  base_commit: string
  files: FileChange[]
}

export type CiState = 'queued' | 'running' | 'success' | 'failed' | 'canceled'

export interface ApprovalsDiffPanelProps {
  workOrderId: string
  title: string
  changeset: ChangeSet
  ciStatus?: CiState
  initialApproved?: boolean
  initialPrUrl?: string
  className?: string
}

type AppEventEnvelope = {
  metadata: { sequence: number; timestamp: string; source: string }
  event:
    | { type: 'AgentActionCompleted'; payload: { agent_id: string; action: string; success: boolean; result?: any } }
    | { type: 'AgentActionStarted'; payload: { agent_id: string; action: string } }
    | { type: 'StateError'; payload: { domain: string; error: string; context?: any } }
    | { type: string; payload?: any }
}

function generateUuidV4(): string {
  // RFC4122 v4 UUID (non-crypto)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cryptoAny: any = (globalThis as any).crypto
  if (cryptoAny?.randomUUID) return cryptoAny.randomUUID()
  const bytes = new Uint8Array(16)
  for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256)
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const toHex = (n: number) => n.toString(16).padStart(2, '0')
  const b = Array.from(bytes).map(toHex)
  return `${b[0]}${b[1]}${b[2]}${b[3]}-${b[4]}${b[5]}-${b[6]}${b[7]}-${b[8]}${b[9]}-${b[10]}${b[11]}${b[12]}${b[13]}${b[14]}${b[15]}`
}

export const ApprovalsDiffPanel: React.FC<ApprovalsDiffPanelProps> = ({
  workOrderId,
  title,
  changeset,
  ciStatus,
  initialApproved,
  initialPrUrl,
  className,
}) => {
  const [approved, setApproved] = useState<boolean>(!!initialApproved)
  const [prUrl, setPrUrl] = useState<string | undefined>(initialPrUrl)
  const [busyAction, setBusyAction] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<string>('')
  const [errorMessage, setErrorMessage] = useState<string>('')
  const liveRegionRef = useRef<HTMLDivElement | null>(null)

  const ciIsGreen = (ciStatus ?? 'success') === 'success'
  const canMerge = approved && ciIsGreen

  const announce = useCallback((msg: string) => {
    setStatusMessage(msg)
    // assistive tech announce
    if (liveRegionRef.current) {
      liveRegionRef.current.textContent = msg
    }
  }, [])

  const reportError = useCallback((msg: string) => {
    setErrorMessage(msg)
    if (liveRegionRef.current) {
      liveRegionRef.current.textContent = msg
    }
  }, [])

  const sendAmpIntent = useCallback(
    async (intent: 'Approve' | 'OpenPR' | 'Merge', extra?: Record<string, unknown>) => {
      const envelope = {
        id: generateUuidV4(),
        version: '0.1',
        created_at: new Date().toISOString(),
        work_order_id: workOrderId,
        correlation_id: null,
        intent: {
          kind: intent,
          data: {
            work_order_id: workOrderId,
            ...(intent === 'OpenPR' ? { title } : {}),
            ...(extra ?? {}),
          },
        },
      }
      setBusyAction(intent)
      try {
        await invoke('send_agent_message', {
          from_agent: 'ui',
          to_agent: 'all',
          message_type: 'AMP',
          content: JSON.stringify(envelope),
        })
        announce(`${intent} requested`)
      } catch (err: any) {
        reportError(`Failed to send ${intent}: ${err?.message || String(err)}`)
      } finally {
        setBusyAction(null)
      }
    },
    [announce, reportError, title, workOrderId]
  )

  useEffect(() => {
    let unlisten: (() => void) | null = null
    ;(async () => {
      unlisten = await listen<AppEventEnvelope>('app-state-update', (evt: TauriEventPayload<AppEventEnvelope>) => {
        const { event } = evt.payload
        if (event.type === 'AgentActionCompleted') {
          const { action, success, result } = event.payload
          if (action === 'OpenPR' && success) {
            const url = result?.url as string | undefined
            if (url) {
              setPrUrl(url)
              announce(`Pull Request opened: ${url}`)
            }
          }
          if (action === 'GateDecision:Approval' && success) {
            setApproved(true)
            announce('ChangeSet approved')
          }
          if (action === 'Merge' && success) {
            announce('Merge completed')
          }
        } else if (event.type === 'StateError') {
          const ctx = event.payload.context
          const wo = ctx?.work_order_id as string | undefined
          if (!wo || wo === workOrderId) {
            reportError(event.payload.error)
          }
        }
      })
    })()
    return () => {
      if (unlisten) unlisten()
    }
  }, [announce, reportError, workOrderId])

  const onApprove = useCallback(() => sendAmpIntent('Approve'), [sendAmpIntent])
  const onOpenPR = useCallback(() => sendAmpIntent('OpenPR'), [sendAmpIntent])
  const onMerge = useCallback(() => sendAmpIntent('Merge'), [sendAmpIntent])

  const renderUnified = useCallback((text: string) => {
    return text.split('\n').map((line, idx) => {
      const trimmed = line.trimEnd()
      let color = ''
      if (trimmed.startsWith('+')) color = 'text-green-500'
      else if (trimmed.startsWith('-')) color = 'text-red-500'
      else if (trimmed.startsWith('@@')) color = 'text-amber-400'
      return (
        <div key={idx} className={`whitespace-pre font-mono text-sm ${color}`}>{trimmed}</div>
      )
    })
  }, [])

  const filesView = useMemo(() => {
    return (
      <div className="space-y-4" role="list" aria-label="Files changed">
        {changeset.files.map((f) => (
          <div key={f.path} role="listitem" className="rounded-md border border-gray-700 overflow-hidden">
            <div className="px-3 py-2 bg-gray-800 text-gray-200 text-sm font-semibold" aria-label={`File ${f.path}`}>
              {f.path}
            </div>
            <div className="p-3 bg-black/60">
              {f.hunks.map((h, i) => (
                <div key={`${f.path}-h${i}`} className="mb-3">
                  <div className="text-xs text-gray-400 mb-1">hunk {i + 1} • preimage {h.before_hash.slice(0, 8)}</div>
                  <div aria-label={`Unified diff hunk ${i + 1}`}>
                    {renderUnified(h.unified)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    )
  }, [changeset.files, renderUnified])

  return (
    <section className={`flex flex-col gap-3 ${className ?? ''}`} aria-labelledby="approvals-heading">
      <h2 id="approvals-heading" className="text-base font-semibold text-gray-100">
        Review ChangeSet
      </h2>
      <div className="text-xs text-gray-400">Base commit: {changeset.base_commit}</div>

      <div className="flex items-center gap-2" role="group" aria-label="Actions">
        <button
          type="button"
          onClick={onApprove}
          disabled={approved || busyAction === 'Approve'}
          className={`px-3 py-1.5 rounded-md text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-gray-900 ${
            approved ? 'bg-green-700 text-white opacity-80 cursor-not-allowed' : 'bg-green-600 text-white hover:bg-green-500'
          }`}
          aria-pressed={approved}
          aria-label="Approve changes"
        >
          {approved ? 'Approved' : busyAction === 'Approve' ? 'Approving…' : 'Approve'}
        </button>

        <button
          type="button"
          onClick={onOpenPR}
          disabled={busyAction === 'OpenPR'}
          className={`px-3 py-1.5 rounded-md text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-gray-900 ${
            'bg-indigo-600 text-white hover:bg-indigo-500'
          }`}
          aria-label="Open Pull Request"
        >
          {busyAction === 'OpenPR' ? 'Opening PR…' : 'Open PR'}
        </button>

        <button
          type="button"
          onClick={onMerge}
          disabled={!canMerge || busyAction === 'Merge'}
          className={`px-3 py-1.5 rounded-md text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-gray-900 ${
            canMerge ? 'bg-blue-600 text-white hover:bg-blue-500' : 'bg-gray-700 text-gray-300 cursor-not-allowed'
          }`}
          aria-label="Merge changes"
        >
          {busyAction === 'Merge' ? 'Merging…' : 'Merge'}
        </button>

        {prUrl && (
          <a
            href={prUrl}
            target="_blank"
            rel="noreferrer"
            className="ml-2 text-sm text-blue-400 underline focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-gray-900"
          >
            View PR
          </a>
        )}
      </div>

      <div className="sr-only" aria-live="polite" aria-atomic="true" ref={liveRegionRef} />
      {statusMessage && (
        <div role="status" className="text-xs text-green-400" aria-live="polite">{statusMessage}</div>
      )}
      {errorMessage && (
        <div role="alert" className="text-xs text-red-400" aria-live="assertive">{errorMessage}</div>
      )}

      <div className="mt-2">{filesView}</div>
    </section>
  )
}

export default ApprovalsDiffPanel


