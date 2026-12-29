import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { readRoute } from '../shared/route';
import type { Catalog } from '../shared/shop';
import { App } from './App';
import './style.css';

const data = document.getElementById('catalog')?.textContent;
const first = data ? (JSON.parse(data) as Catalog) : null;

// Drawn at once, so the browser can go to #contact and back to where people were
flushSync(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App route={readRoute(location.pathname, 'admin' in document.documentElement.dataset)} first={first} />
    </StrictMode>,
  ),
);
if (location.hash.length > 1) document.getElementById(location.hash.slice(1))?.scrollIntoView();
