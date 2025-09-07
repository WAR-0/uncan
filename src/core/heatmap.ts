import { watch, FSWatcher } from 'chokidar';
import { EventEmitter } from 'events';

export type FileActivityType = 'add' | 'change' | 'unlink';

export interface FileActivityEvent {
  type: FileActivityType;
  path: string;
}

/**
 * FilesystemMonitor is a simple wrapper around chokidar.
 * Its sole responsibility is to watch a directory and emit raw file activity events.
 * It holds no state about heat, layout, or hierarchy.
 */
export class FilesystemMonitor extends EventEmitter {
  private watcher: FSWatcher;
  private sandboxPath = '/Users/grey/War/projects/uncan/sandbox';

  constructor(rootPath: string = this.sandboxPath) {
    super();

    console.log(`Initializing filesystem monitor for: ${rootPath}`);

    this.watcher = watch(rootPath, {
      persistent: true,
      ignoreInitial: true,
      ignored: ['**/node_modules/**', '**/dist/**', '**/.git/**', '**/.*'],
      depth: 10, // Limit recursion depth for performance
    });

    this.watcher
      .on('add', (path) => this.emitActivity('add', path))
      .on('change', (path) => this.emitActivity('change', path))
      .on('unlink', (path) => this.emitActivity('unlink', path))
      .on('error', (error) => console.error(`Watcher error: ${error}`))
      .on('ready', () => console.log('Filesystem monitor is ready.'));
  }

  private emitActivity(type: FileActivityType, path: string) {
    const event: FileActivityEvent = { type, path };
    this.emit('activity', event);
  }

  public stop() {
    this.watcher.close();
  }
}