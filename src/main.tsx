import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

registerSW({
  immediate: true,
  onRegisterError() {
    // Graceful no-op in restricted iframe or private contexts
  },
});

createRoot(document.getElementById('root')!).render(<App />);
