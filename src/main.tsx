import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { createWebBridge, isElectronRuntime } from './platform/webBridge';
import './styles/index.css';

// When deployed to Netlify / opened in a mobile browser, install the web + sync bridge.
// On Electron desktop, window.memoSpace is injected securely by preload.ts (SQLite + IPC).
if (!isElectronRuntime()) {
  window.memoSpace = createWebBridge();
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
