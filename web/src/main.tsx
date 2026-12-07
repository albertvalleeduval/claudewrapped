import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import { App } from './App';
import { devParam } from './data';
import { ExportPreview } from './share/Preview';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      {devParam('preview') ? <ExportPreview /> : <App />}
    </MotionConfig>
  </StrictMode>,
);
