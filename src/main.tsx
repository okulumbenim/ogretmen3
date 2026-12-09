import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

declare global {
  interface Window {
    __DERSPUSULA_BOOTED__?: boolean;
  }
}

window.__DERSPUSULA_BOOTED__ = true;

const rootEl = document.getElementById('root');
if (rootEl) {
  try {
    createRoot(rootEl).render(<App />);
  } catch (err) {
    console.error('App render error:', err);
    rootEl.innerHTML =
      '<div style="padding:24px;font-family:sans-serif"><h2>Uygulama başlatılamadı</h2><p>Lütfen sayfayı yenileyin veya tarayıcı önbelleğini temizleyin.</p></div>';
  }
}
