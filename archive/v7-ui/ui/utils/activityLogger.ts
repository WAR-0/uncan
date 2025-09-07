// Activity logger for debugging agent system
interface LogEntry {
  timestamp: Date;
  type: 'info' | 'error' | 'warning' | 'debug';
  source: string;
  message: string;
  data?: any;
}

class ActivityLogger {
  private logs: LogEntry[] = [];
  private maxLogs = 1000;
  private listeners: ((logs: LogEntry[]) => void)[] = [];

  log(type: LogEntry['type'], source: string, message: string, data?: any) {
    const entry: LogEntry = {
      timestamp: new Date(),
      type,
      source,
      message,
      data
    };

    this.logs.push(entry);
    
    // Keep only last maxLogs entries
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs);
    }

    // Log to console with styling
    const style = this.getConsoleStyle(type);
    console.log(
      `%c[${source}] ${message}`,
      style,
      data || ''
    );

    // Notify listeners
    this.notifyListeners();
  }

  private getConsoleStyle(type: LogEntry['type']): string {
    switch (type) {
      case 'error':
        return 'color: #ff6b6b; font-weight: bold;';
      case 'warning':
        return 'color: #feca57; font-weight: bold;';
      case 'info':
        return 'color: #48dbfb;';
      case 'debug':
        return 'color: #a29bfe;';
      default:
        return '';
    }
  }

  info(source: string, message: string, data?: any) {
    this.log('info', source, message, data);
  }

  error(source: string, message: string, data?: any) {
    this.log('error', source, message, data);
  }

  warning(source: string, message: string, data?: any) {
    this.log('warning', source, message, data);
  }

  debug(source: string, message: string, data?: any) {
    this.log('debug', source, message, data);
  }

  getLogs(): LogEntry[] {
    return [...this.logs];
  }

  getLogsBySource(source: string): LogEntry[] {
    return this.logs.filter(log => log.source === source);
  }

  getLogsByType(type: LogEntry['type']): LogEntry[] {
    return this.logs.filter(log => log.type === type);
  }

  clear() {
    this.logs = [];
    this.notifyListeners();
  }

  subscribe(listener: (logs: LogEntry[]) => void) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notifyListeners() {
    this.listeners.forEach(listener => listener(this.getLogs()));
  }

  exportLogs(): string {
    return this.logs.map(log => {
      const timestamp = log.timestamp.toISOString();
      const data = log.data ? JSON.stringify(log.data) : '';
      return `[${timestamp}] [${log.type.toUpperCase()}] [${log.source}] ${log.message} ${data}`;
    }).join('\n');
  }

  downloadLogs() {
    const content = this.exportLogs();
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `activity-logs-${new Date().toISOString()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}

// Singleton instance
export const activityLogger = new ActivityLogger();

// Convenience functions
export const logInfo = (source: string, message: string, data?: any) => 
  activityLogger.info(source, message, data);

export const logError = (source: string, message: string, data?: any) => 
  activityLogger.error(source, message, data);

export const logWarning = (source: string, message: string, data?: any) => 
  activityLogger.warning(source, message, data);

export const logDebug = (source: string, message: string, data?: any) => 
  activityLogger.debug(source, message, data);
