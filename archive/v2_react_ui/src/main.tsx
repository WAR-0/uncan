import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/index.css';
import { EventTimeline } from './lib/eventTimeline';

console.log('[Main] Uncan AI UI starting...');
console.log('[Main] Environment:', {
  isTauri: typeof window !== 'undefined' && !!(window as any).__TAURI__,
  userAgent: navigator.userAgent,
  protocol: window.location.protocol,
  host: window.location.host
});

// Initialize EventTimeline to start capturing events
console.log('[Main] EventTimeline initialized');
// The EventTimeline constructor automatically sets up event capture

ReactDOM.createRoot(document.getElementById('root')!).render(
  // Temporarily disable StrictMode to prevent double-mounting that causes terminal cycling
  // <React.StrictMode>
    <App />
  // </React.StrictMode>,
);