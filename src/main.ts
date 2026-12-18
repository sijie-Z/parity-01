import './styles.css';
import { App } from './ui/app';

function boot(): void {
  const app = new App();
  if (import.meta.env.DEV) {
    (window as unknown as { __parityApp?: App }).__parityApp = app;
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
