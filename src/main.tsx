import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Register service worker only in production (avoids Vite dev/HMR issues)
if ('serviceWorker' in navigator) {
  const prod = Boolean((import.meta as unknown as { env?: { PROD?: boolean } }).env?.PROD);
  if (prod) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch((error) => {
        console.log('SW registration failed:', error);
      });
    });
  } else {
    // In dev, clean up any previously registered SW/caches
    navigator.serviceWorker.getRegistrations().then((regs) => {
      regs.forEach((r) => r.unregister());
    });
    caches?.keys?.().then((keys) => keys.forEach((k) => caches.delete(k)));
  }
}

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('No se encontró el elemento #root');
}

ReactDOM.createRoot(rootEl).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
