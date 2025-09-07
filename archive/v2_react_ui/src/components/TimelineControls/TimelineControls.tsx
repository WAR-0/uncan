import { useState, useEffect } from 'react';
import { Download, Upload, Play, Pause, RotateCcw, Activity } from 'lucide-react';
import { EventTimeline } from '@/lib/eventTimeline';

export function TimelineControls() {
  const [bufferSize, setBufferSize] = useState(0);
  const [isRecording, setIsRecording] = useState(true);
  const [isReplaying, setIsReplaying] = useState(false);
  const [replaySpeed, setReplaySpeed] = useState(1);
  const [showControls, setShowControls] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setBufferSize(EventTimeline.getBufferSize());
      setIsReplaying(EventTimeline.isReplayActive());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const handleExport = async () => {
    try {
      await EventTimeline.saveToFile('ndjson', { enabled: true });
      console.log('[TimelineControls] Timeline exported to NDJSON');
    } catch (error) {
      console.error('[TimelineControls] Export failed:', error);
    }
  };

  const handleExportJSON = () => {
    EventTimeline.downloadTimeline();
  };

  const handleImportAndReplay = async () => {
    try {
      const timeline = await EventTimeline.loadTimelineFromFile();
      setIsReplaying(true);
      await EventTimeline.replayTimeline(timeline, replaySpeed);
      setIsReplaying(false);
    } catch (error) {
      console.error('Failed to load timeline:', error);
    }
  };

  const toggleRecording = () => {
    const newState = !isRecording;
    EventTimeline.setRecording(newState);
    setIsRecording(newState);
  };

  const clearTimeline = () => {
    if (confirm('Clear all captured events?')) {
      EventTimeline.clear();
      setBufferSize(0);
    }
  };

  const isDev = import.meta.env.DEV;

  return (
    <div className="fixed bottom-4 left-4 z-50">
      <div className="flex flex-col gap-2">
        {/* Main toggle button */}
        <button
          onClick={() => setShowControls(!showControls)}
          className="flex items-center gap-2 px-3 py-2 bg-bg-secondary border border-border rounded-lg shadow-lg hover:bg-bg-tertiary transition-colors"
          title="Timeline Controls"
        >
          <Activity className={`w-4 h-4 ${isRecording ? 'text-success animate-pulse' : 'text-text-muted'}`} />
          <span className="text-xs text-text-muted">
            {bufferSize} events
          </span>
        </button>

        {/* Expanded controls */}
        {showControls && (
          <div className="bg-bg-secondary border border-border rounded-lg shadow-lg p-3 space-y-2">
            <div className="text-xs text-text-muted mb-2">
              Timeline Controls
            </div>

            {/* Export buttons - NDJSON only visible in dev */}
            {isDev && (
              <button
                onClick={handleExport}
                disabled={bufferSize === 0}
                className="w-full flex items-center gap-2 px-3 py-2 bg-bg-tertiary hover:bg-bg-primary rounded text-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                title="Export Timeline as NDJSON (with redaction)"
              >
                <Download className="w-3 h-3" />
                <span>Export NDJSON (Redacted)</span>
              </button>
            )}
            
            <button
              onClick={handleExportJSON}
              disabled={bufferSize === 0}
              className="w-full flex items-center gap-2 px-3 py-2 bg-bg-tertiary hover:bg-bg-primary rounded text-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              title="Export Timeline as JSON"
            >
              <Download className="w-3 h-3" />
              <span>Export JSON</span>
            </button>

            {/* Dev-only controls */}
            {isDev && (
              <>
                <div className="border-t border-border pt-2 mt-2">
                  <div className="text-xs text-text-muted mb-2">
                    Dev Controls
                  </div>
                </div>

                <button
                  onClick={toggleRecording}
                  className="w-full flex items-center gap-2 px-3 py-2 bg-bg-tertiary hover:bg-bg-primary rounded text-xs transition-colors"
                  title={isRecording ? 'Pause Recording' : 'Resume Recording'}
                >
                  {isRecording ? (
                    <>
                      <Pause className="w-3 h-3" />
                      <span>Pause Recording</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3" />
                      <span>Resume Recording</span>
                    </>
                  )}
                </button>

                <button
                  onClick={handleImportAndReplay}
                  disabled={isReplaying}
                  className="w-full flex items-center gap-2 px-3 py-2 bg-bg-tertiary hover:bg-bg-primary rounded text-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Import & Replay"
                >
                  <Upload className="w-3 h-3" />
                  <span>{isReplaying ? 'Replaying...' : 'Import & Replay'}</span>
                </button>

                <div className="flex items-center gap-2">
                  <label className="text-xs text-text-muted">Speed:</label>
                  <select
                    value={replaySpeed}
                    onChange={(e) => setReplaySpeed(Number(e.target.value))}
                    disabled={isReplaying}
                    className="flex-1 px-2 py-1 bg-bg-tertiary border border-border rounded text-xs"
                  >
                    <option value="0.5">0.5x</option>
                    <option value="1">1x</option>
                    <option value="2">2x</option>
                    <option value="5">5x</option>
                    <option value="10">10x</option>
                  </select>
                </div>

                <button
                  onClick={clearTimeline}
                  disabled={bufferSize === 0 || isReplaying}
                  className="w-full flex items-center gap-2 px-3 py-2 bg-bg-tertiary hover:bg-bg-primary rounded text-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Clear Timeline"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Clear Timeline</span>
                </button>
              </>
            )}

            <div className="text-xs text-text-muted pt-2 border-t border-border">
              <div>Buffer: {bufferSize}/2000</div>
              <div>Recording: {isRecording ? 'ON' : 'OFF'}</div>
              {isReplaying && <div className="text-warning">Replay in progress...</div>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}