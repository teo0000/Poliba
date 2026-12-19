/*
 * App.tsx — Router principale dell'applicazione
 * ===============================================
 * Usa React Router v6 per la navigazione SPA (Single Page Application).
 *
 * ROTTE:
 *   /                      → LobbyPage   (crea/entra in una partita)
 *   /arena/:matchId        → ArenaPage   (gioco in tempo reale)
 *   /debriefing/:matchId   → DebriefingPage (replay step-by-step)
 *
 * Il BrowserRouter usa la History API del browser per la navigazione
 * senza reload di pagina. Nginx (nginx.conf: try_files ... /index.html)
 * garantisce che qualsiasi URL venga servito come index.html in produzione.
 */
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import LobbyPage from './pages/LobbyPage';
import ArenaPage from './pages/ArenaPage';
import DebriefingPage from './pages/DebriefingPage';
import { LanguageProvider, useLanguage } from './i18n';

export default function App() {
  return (
    <LanguageProvider>
      <BrowserRouter>
        <LanguageSwitcher />
        <Routes>
          <Route path="/"                    element={<LobbyPage />} />
          <Route path="/arena/:matchId"      element={<ArenaPage />} />
          <Route path="/debriefing/:matchId" element={<DebriefingPage />} />
          {/* Qualsiasi rotta sconosciuta → Lobby */}
          <Route path="*"                    element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </LanguageProvider>
  );
}

function LanguageSwitcher() {
  const { language, setLanguage, t } = useLanguage();

  return (
    <div
      role="group"
      aria-label={t('language')}
      style={{ position: 'fixed', top: '0.5rem', right: '0.5rem', zIndex: 10, display: 'flex' }}
    >
      <button type="button" className="btn btn-ghost" aria-pressed={language === 'it'} onClick={() => setLanguage('it')}>
        IT
      </button>
      <button type="button" className="btn btn-ghost" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>
        EN
      </button>
    </div>
  );
}
