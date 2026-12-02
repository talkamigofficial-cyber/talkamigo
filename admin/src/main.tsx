import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';

// never run inside another site's frame (clickjacking)
if (window.top !== window.self) throw new Error('TalkAmigo Admin cannot be shown inside another page.');

// the chosen look, before the first paint
const look = localStorage.getItem('ta_admin_theme');
if (look === 'light' || look === 'dark') document.documentElement.dataset.theme = look;

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
