import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { log } from './core/logger';
import './ui/fonts';
import './index.css';
import { initPwa } from './services/pwa';

window.addEventListener('error', (e) => log.error('window', e.message));
window.addEventListener('unhandledrejection', (e) => log.error('promise', String((e.reason as Error)?.message ?? e.reason)));

void initPwa();

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <ErrorBoundary><App /></ErrorBoundary>
  </StrictMode>,
);
