import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';

// never run inside another site's frame (clickjacking)
if (window.top !== window.self) throw new Error('TalkAmigo Admin cannot be shown inside another page.');

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
