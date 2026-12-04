import { MotionConfig } from 'motion/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { registerServiceWorker } from '@/lib/register-sw';
import { watchVisualViewport } from '@/lib/visual-viewport';
import '@/styles/global.css';
import { App } from './App';

const container = document.getElementById('root');

if (container) {
  createRoot(container).render(
    <StrictMode>
      <MotionConfig reducedMotion="user">
        <App />
      </MotionConfig>
    </StrictMode>,
  );
}

watchVisualViewport();
registerServiceWorker();
