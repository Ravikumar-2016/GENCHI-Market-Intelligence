import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { initLocal } from './api';
import './index.css';

const root = createRoot(document.getElementById('root')!);
initLocal().then(
  () => root.render(
    <StrictMode>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </StrictMode>,
  ),
  (err: Error) => root.render(
    <div className="m-6 max-w-xl rounded border border-red-300 bg-red-50 p-4 text-sm text-red-900">
      <p className="font-semibold">This browser cannot open the local storage this prototype needs.</p>
      <p className="mt-1">Data is kept in your browser (IndexedDB). Private browsing modes or blocked site data can prevent this. Please use a normal window of a current browser. ({err.message})</p>
    </div>,
  ),
);
