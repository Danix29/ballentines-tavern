import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { preloadTab } from './screens';
import { initialTab } from './services/lastTab';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { log } from './core/logger';
import './ui/fonts';
import './index.css';
import { initPwa } from './services/pwa';
import { initBackNavigation } from './services/back';

window.addEventListener('error', (e) => log.error('window', e.message, { stack: (e.error as Error | undefined)?.stack?.slice(0, 1500) }));
window.addEventListener('unhandledrejection', (e) => log.error('promise', String((e.reason as Error)?.message ?? e.reason), { stack: (e.reason as Error | undefined)?.stack?.slice(0, 1500) }));

void initPwa();
initBackNavigation();

const start = () =>
  createRoot(document.getElementById('root') as HTMLElement).render(
    <StrictMode>
      <ErrorBoundary><App /></ErrorBoundary>
    </StrictMode>,
  );
// Con red lenta no se espera más de medio segundo: entonces sí se ve «Cargando…».
void Promise.race([preloadTab(initialTab()).catch(() => undefined), new Promise((r) => setTimeout(r, 500))]).then(start);
