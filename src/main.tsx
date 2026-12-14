import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { applyWhenIdle } from './lib/appUpdate';
import { StoreProvider } from './lib/store';
import { AuthProvider } from './lib/auth';
import { DialogProvider } from './components/Dialog';
import './styles.css';

// Offline support and updates. A new version's service worker takes over as soon as it's installed; the
// page then reloads into it, or once no training session is running. New versions are looked for on every
// load, whenever the app comes back to the screen, and every 30 minutes.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  const sw = navigator.serviceWorker;
  let controlled = !!sw.controller;
  let reloading = false;
  sw.addEventListener('controllerchange', () => {
    // The very first install takes control of this page too: nothing to reload.
    if (!controlled) {
      controlled = true;
      return;
    }
    applyWhenIdle(() => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    });
  });
  sw.register('/sw.js', { scope: '/' })
    .then((reg) => {
      const check = () => {
        if (reg.installing || !navigator.onLine) return;
        reg.update().catch(() => {});
      };
      window.setInterval(check, 30 * 60 * 1000);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check();
      });
    })
    .catch(() => {});
}

// Old links (and installed apps) used hash URLs like "/#/learn/jab"; move them to the clean path.
if (window.location.hash.startsWith('#/')) {
  window.history.replaceState(null, '', window.location.hash.slice(1) + window.location.search);
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <StoreProvider>
      <AuthProvider>
        <DialogProvider>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </DialogProvider>
      </AuthProvider>
    </StoreProvider>
  </React.StrictMode>,
);

// The app has rendered: fade out the start-up loader from index.html.
requestAnimationFrame(() => {
  const boot = document.getElementById('boot-loader');
  if (!boot) return;
  boot.classList.add('done');
  window.setTimeout(() => boot.remove(), 400);
});
