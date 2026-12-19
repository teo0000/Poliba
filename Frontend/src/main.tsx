/*
 * main.tsx — Entry Point dell'applicazione React
 * ================================================
 * Monta l'app nel div #root dell'index.html.
 * StrictMode attiva controlli aggiuntivi in sviluppo
 * (es. rileva side-effect nei render, hook obsoleti).
 */
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { LanguageProvider } from './i18n';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </React.StrictMode>,
);
