import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import './index.css';
import './i18n';
import { registerServiceWorker } from './serviceWorkerRegistration';

const configuredApiBase = (
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_WS_BASE_URL ||
  ''
)
  .trim()
  .replace(/\/+$/, '')
  .replace(/^wss:/i, 'https:')
  .replace(/^ws:/i, 'http:');

if (configuredApiBase) {
  axios.defaults.baseURL = configuredApiBase;
}

// Google Maps Platform Demo Key Client-Side Quota Defense (Tier 1)
if (typeof window !== 'undefined') {
  (window as any).gm_authFailure = () => {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  };
  const origError = console.error;
  console.error = (...args: unknown[]) => {
    origError.apply(console, args);
    const msg = args.map((a) => String(a)).join(' ');
    if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
  };
}

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  );
}

registerServiceWorker();


