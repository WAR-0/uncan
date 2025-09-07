# Uncan.AI V8 Sandbox Testing Guide

## Purpose

The sandbox at `/Users/grey/War/projects/uncan/sandbox` provides a controlled environment for testing V8's physics simulation without affecting real project files. This guide provides utilities for creating realistic test scenarios.

## Sandbox Manager Utility

Create `src/utils/sandbox-manager.ts`:

```typescript
import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';

export interface ProjectTemplate {
  name: string;
  structure: FileStructure;
  gitHistory?: boolean;
  nodeModules?: string[];
}

interface FileStructure {
  [key: string]: string | FileStructure;
}

export class SandboxManager {
  private sandboxPath = '/Users/grey/War/projects/uncan/sandbox';
  
  constructor() {
    this.ensureSandboxExists();
  }
  
  private ensureSandboxExists() {
    if (!fs.existsSync(this.sandboxPath)) {
      fs.mkdirSync(this.sandboxPath, { recursive: true });
    }
  }
  
  clearSandbox() {
    // Preserve .git if it exists
    const hasGit = fs.existsSync(path.join(this.sandboxPath, '.git'));
    
    const items = fs.readdirSync(this.sandboxPath);
    for (const item of items) {
      if (item === '.git' && hasGit) continue;
      
      const itemPath = path.join(this.sandboxPath, item);
      fs.rmSync(itemPath, { recursive: true, force: true });
    }
    
    console.log('Sandbox cleared');
  }
  
  loadTemplate(template: ProjectTemplate) {
    this.clearSandbox();
    this.createStructure(this.sandboxPath, template.structure);
    
    if (template.gitHistory) {
      this.initGitHistory();
    }
    
    if (template.nodeModules) {
      this.simulateNodeModules(template.nodeModules);
    }
    
    console.log(`Loaded template: ${template.name}`);
  }
  
  private createStructure(basePath: string, structure: FileStructure) {
    for (const [name, content] of Object.entries(structure)) {
      const fullPath = path.join(basePath, name);
      
      if (typeof content === 'string') {
        // It's a file
        fs.writeFileSync(fullPath, content);
      } else {
        // It's a directory
        fs.mkdirSync(fullPath, { recursive: true });
        this.createStructure(fullPath, content);
      }
    }
  }
  
  private initGitHistory() {
    const gitPath = path.join(this.sandboxPath, '.git');
    if (!fs.existsSync(gitPath)) {
      execSync('git init', { cwd: this.sandboxPath });
      execSync('git add .', { cwd: this.sandboxPath });
      execSync('git commit -m "Initial commit"', { cwd: this.sandboxPath });
    }
    
    // Simulate some history
    for (let i = 0; i < 5; i++) {
      const file = path.join(this.sandboxPath, `history-${i}.txt`);
      fs.writeFileSync(file, `History entry ${i}`);
      execSync(`git add . && git commit -m "Commit ${i}"`, { 
        cwd: this.sandboxPath 
      });
    }
  }
  
  private simulateNodeModules(packages: string[]) {
    const nodeModulesPath = path.join(this.sandboxPath, 'node_modules');
    
    for (const pkg of packages) {
      const pkgPath = path.join(nodeModulesPath, pkg);
      fs.mkdirSync(pkgPath, { recursive: true });
      
      // Create a realistic package structure
      fs.writeFileSync(
        path.join(pkgPath, 'package.json'),
        JSON.stringify({ name: pkg, version: '1.0.0' }, null, 2)
      );
      
      fs.writeFileSync(
        path.join(pkgPath, 'index.js'),
        `module.exports = require('./lib/${pkg}');`
      );
      
      const libPath = path.join(pkgPath, 'lib');
      fs.mkdirSync(libPath, { recursive: true });
      
      // Add some weight to simulate real packages
      for (let i = 0; i < 10; i++) {
        fs.writeFileSync(
          path.join(libPath, `module${i}.js`),
          `// ${pkg} module ${i}\n` + 'x'.repeat(1000 * (i + 1))
        );
      }
    }
  }
}
```

## Project Templates

### React TypeScript App

```typescript
export const reactTemplate: ProjectTemplate = {
  name: 'React TypeScript App',
  gitHistory: true,
  nodeModules: ['react', 'react-dom', 'typescript', '@types/react'],
  structure: {
    'src': {
      'App.tsx': `
import React, { useState } from 'react';
import { Header } from './components/Header';
import { Dashboard } from './components/Dashboard';

export const App: React.FC = () => {
  const [count, setCount] = useState(0);
  
  return (
    <div className="app">
      <Header title="Uncan Test App" />
      <Dashboard count={count} onIncrement={() => setCount(c => c + 1)} />
    </div>
  );
};`,
      'index.tsx': `
import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);`,
      'index.css': `
body { margin: 0; font-family: -apple-system, sans-serif; }
.app { padding: 20px; }`,
      'components': {
        'Header.tsx': `
export const Header = ({ title }: { title: string }) => (
  <header><h1>{title}</h1></header>
);`,
        'Dashboard.tsx': `
interface Props {
  count: number;
  onIncrement: () => void;
}

export const Dashboard = ({ count, onIncrement }: Props) => (
  <div>
    <p>Count: {count}</p>
    <button onClick={onIncrement}>Increment</button>
  </div>
);`,
        'Button.tsx': `export const Button = ({ children, onClick }) => (
  <button onClick={onClick}>{children}</button>
);`,
        'Card.tsx': `export const Card = ({ children }) => (
  <div className="card">{children}</div>
);`
      },
      'utils': {
        'api.ts': `
export async function fetchData(endpoint: string) {
  const response = await fetch(endpoint);
  return response.json();
}`,
        'helpers.ts': `
export const formatDate = (date: Date) => date.toLocaleDateString();
export const debounce = (fn: Function, ms: number) => {
  let timeout: any;
  return (...args: any[]) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => fn(...args), ms);
  };
};`
      },
      'hooks': {
        'useLocalStorage.ts': `
import { useState, useEffect } from 'react';

export function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);
  
  return [value, setValue] as const;
}`,
        'useFetch.ts': `
import { useState, useEffect } from 'react';

export function useFetch<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    fetch(url)
      .then(res => res.json())
      .then(setData)
      .finally(() => setLoading(false));
  }, [url]);
  
  return { data, loading };
}`
      }
    },
    'tests': {
      'App.test.tsx': `
import { render, screen } from '@testing-library/react';
import { App } from '../src/App';

test('renders app', () => {
  render(<App />);
  expect(screen.getByText(/Uncan Test App/i)).toBeInTheDocument();
});`,
      'utils.test.ts': `
import { formatDate } from '../src/utils/helpers';

test('formats date correctly', () => {
  const date = new Date('2024-01-01');
  expect(formatDate(date)).toMatch(/2024/);
});`
    },
    'public': {
      'index.html': `<!DOCTYPE html>
<html><head><title>App</title></head>
<body><div id="root"></div></body></html>`
    },
    'package.json': `{
  "name": "sandbox-react-app",
  "version": "1.0.0",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "test": "jest"
  }
}`,
    'tsconfig.json': `{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "jsx": "react-jsx",
    "strict": true
  }
}`,
    'vite.config.ts': `
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()]
});`,
    '.gitignore': `node_modules
dist
.env`
  }
};
```

### Node.js API Template

```typescript
export const nodeApiTemplate: ProjectTemplate = {
  name: 'Node.js Express API',
  gitHistory: true,
  nodeModules: ['express', 'cors', 'dotenv', 'mongoose'],
  structure: {
    'src': {
      'index.ts': `
import express from 'express';
import cors from 'cors';
import { router } from './routes';

const app = express();
app.use(cors());
app.use(express.json());
app.use('/api', router);

app.listen(3000, () => {
  console.log('Server running on port 3000');
});`,
      'routes': {
        'index.ts': `
import { Router } from 'express';
import { userRouter } from './users';
import { productRouter } from './products';

export const router = Router();
router.use('/users', userRouter);
router.use('/products', productRouter);`,
        'users.ts': `
import { Router } from 'express';
export const userRouter = Router();

userRouter.get('/', (req, res) => {
  res.json({ users: [] });
});`,
        'products.ts': `
import { Router } from 'express';
export const productRouter = Router();

productRouter.get('/', (req, res) => {
  res.json({ products: [] });
});`
      },
      'models': {
        'User.ts': `
export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: Date;
}`,
        'Product.ts': `
export interface Product {
  id: string;
  name: string;
  price: number;
  stock: number;
}`
      },
      'services': {
        'database.ts': `
export class DatabaseService {
  connect() { console.log('Connected to DB'); }
  disconnect() { console.log('Disconnected from DB'); }
}`,
        'auth.ts': `
export class AuthService {
  validateToken(token: string) { return true; }
  generateToken(userId: string) { return 'token'; }
}`
      }
    },
    'tests': {
      'api.test.ts': `
describe('API Tests', () => {
  test('should return users', () => {
    expect(true).toBe(true);
  });
});`
    },
    'package.json': `{
  "name": "sandbox-api",
  "version": "1.0.0",
  "scripts": {
    "dev": "nodemon src/index.ts",
    "build": "tsc",
    "test": "jest"
  }
}`
  }
};
```

## Activity Simulation Patterns

### Development Activity Simulator

```typescript
export class ActivitySimulator {
  private sandboxPath = '/Users/grey/War/projects/uncan/sandbox';
  private intervals: NodeJS.Timeout[] = [];
  
  startCodingSession() {
    // Simulate active development
    this.intervals.push(
      setInterval(() => this.editRandomFile(), 2000),
      setInterval(() => this.runTests(), 10000),
      setInterval(() => this.buildProject(), 30000)
    );
  }
  
  startDebuggingSession() {
    // Simulate debugging - lots of reads, fewer writes
    this.intervals.push(
      setInterval(() => this.readFile(), 500),
      setInterval(() => this.addConsoleLog(), 5000),
      setInterval(() => this.editRandomFile(), 8000)
    );
  }
  
  startRefactoringSession() {
    // Simulate refactoring - moving and renaming files
    this.intervals.push(
      setInterval(() => this.moveFile(), 15000),
      setInterval(() => this.createFile(), 10000),
      setInterval(() => this.deleteFile(), 20000)
    );
  }
  
  private editRandomFile() {
    const files = this.getAllFiles(this.sandboxPath);
    if (files.length === 0) return;
    
    const file = files[Math.floor(Math.random() * files.length)];
    const content = fs.readFileSync(file, 'utf-8');
    fs.writeFileSync(file, content + `\n// Edit at ${Date.now()}`);
  }
  
  private runTests() {
    const testDir = path.join(this.sandboxPath, 'tests');
    if (!fs.existsSync(testDir)) return;
    
    const tests = fs.readdirSync(testDir)
      .filter(f => f.endsWith('.test.ts') || f.endsWith('.spec.ts'));
    
    tests.forEach(test => {
      const testPath = path.join(testDir, test);
      // Simulate test execution by reading
      fs.readFileSync(testPath);
      // Mark as executed
      fs.utimesSync(testPath, new Date(), new Date());
    });
  }
  
  private getAllFiles(dir: string, files: string[] = []): string[] {
    const items = fs.readdirSync(dir);
    
    for (const item of items) {
      if (item.startsWith('.')) continue;
      if (item === 'node_modules') continue;
      
      const fullPath = path.join(dir, item);
      const stat = fs.statSync(fullPath);
      
      if (stat.isDirectory()) {
        this.getAllFiles(fullPath, files);
      } else {
        files.push(fullPath);
      }
    }
    
    return files;
  }
  
  stop() {
    this.intervals.forEach(clearInterval);
    this.intervals = [];
  }
}
```

## Usage in Development

```typescript
// In your main app setup
import { SandboxManager } from './utils/sandbox-manager';
import { ActivitySimulator } from './utils/activity-simulator';
import { reactTemplate } from './templates/react';

// Initialize sandbox with template
const sandbox = new SandboxManager();
sandbox.loadTemplate(reactTemplate);

// Start activity simulation
const simulator = new ActivitySimulator();
simulator.startCodingSession();

// Your heatmap will now show realistic activity patterns
```

## Testing Scenarios

### 1. Heavy Refactoring
Simulates massive structural changes:
```bash
# Move all components to new structure
cd /Users/grey/War/projects/uncan/sandbox
mkdir -p src/features/{auth,dashboard,settings}
mv src/components/* src/features/dashboard/
```

### 2. Build Process
Simulates webpack/vite build:
```bash
# Generate bundle files with increasing size
for i in {1..100}; do
  echo "// Bundle chunk $i" >> dist/bundle.js
  sleep 0.1
done
```

### 3. Git Merge Conflict
Simulates conflict resolution activity:
```bash
# Create conflicting changes
git checkout -b feature
echo "Feature change" > src/main.ts
git add . && git commit -m "Feature"
git checkout main
echo "Main change" > src/main.ts
git add . && git commit -m "Main"
git merge feature  # Creates conflict
```

### 4. Package Installation
Simulates npm install activity:
```bash
# Simulate downloading packages
for pkg in react vue angular svelte; do
  mkdir -p node_modules/$pkg
  for file in {1..20}; do
    echo "Package content" > node_modules/$pkg/file$file.js
    sleep 0.05
  done
done
```

## Performance Testing

### Stress Test Configuration

```typescript
export const stressTestTemplate: ProjectTemplate = {
  name: 'Stress Test',
  structure: {
    // 1000 small files
    ...Object.fromEntries(
      Array.from({ length: 1000 }, (_, i) => [
        `file${i}.ts`,
        `export const value${i} = ${i};`
      ])
    ),
    // 10 large files
    ...Object.fromEntries(
      Array.from({ length: 10 }, (_, i) => [
        `large${i}.ts`,
        'x'.repeat(1000000) // 1MB each
      ])
    )
  }
};
```

## Validation Checklist

Before running V8 against the sandbox:

- [ ] Sandbox populated with realistic structure
- [ ] File count between 50-500 for initial testing
- [ ] Mix of file sizes (small configs to large bundles)
- [ ] Some deep nesting (3-5 levels)
- [ ] Activity simulator running
- [ ] Git history initialized (for mass calculations)
- [ ] Node_modules simulated (for heavy mass testing)

## Troubleshooting

### Issue: Heatmap not showing activity
- Check sandbox path is correct: `/Users/grey/War/projects/uncan/sandbox`
- Verify files are being modified: `ls -la /Users/grey/War/projects/uncan/sandbox/src`
- Check file watcher is not ignoring patterns

### Issue: Mass calculations incorrect
- Ensure git is initialized in sandbox
- Check file stats are readable
- Verify no permission issues

### Issue: Too much activity overwhelming visualization
- Reduce activity simulator frequency
- Filter file types in watcher
- Increase decay rate in heatmap
