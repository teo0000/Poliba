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
 * HashRouter mantiene le rotte dopo #, così l'hosting statico serve sempre
 * index.html anche quando si apre direttamente una pagina interna.
 */
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import LobbyPage from './pages/LobbyPage';
import ArenaPage from './pages/ArenaPage';
import DebriefingPage from './pages/DebriefingPage';
import { LanguageProvider, useLanguage } from './i18n';

export default function App() {
  return (
    <LanguageProvider>
      <HashRouter>
        <LanguageSwitcher />
        <Routes>
          <Route path="/"                    element={<LobbyPage />} />
          <Route path="/arena/:matchId"      element={<ArenaPage />} />
          <Route path="/debriefing/:matchId" element={<DebriefingPage />} />
          {/* Qualsiasi rotta sconosciuta → Lobby */}
          <Route path="*"                    element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </LanguageProvider>
  );
}

function LanguageSwitcher() {
  const { language, setLanguage, t } = useLanguage();

  return (
    <div className="language-switcher" role="group" aria-label={t('language')}>
      <button type="button" aria-label={t('italian')} aria-pressed={language === 'it'} onClick={() => setLanguage('it')}>
        IT
      </button>
      <button type="button" aria-label={t('english')} aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>
        EN
      </button>
    </div>
  );
}
