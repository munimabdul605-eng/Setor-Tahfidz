import { Capacitor } from '@capacitor/core';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

const isNative = Capacitor.isNativePlatform();

if (
  !isNative &&
  import.meta.env.VITE_SINGLEFILE_OFFLINE !== 'true' &&
  typeof window !== 'undefined' &&
  window.location.protocol !== 'file:'
) {
  registerSW({ immediate: true });
}

createRoot(document.getElementById('root')!).render(<App />);
