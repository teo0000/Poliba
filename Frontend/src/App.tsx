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

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/"                    element={<LobbyPage />} />
        <Route path="/arena/:matchId"      element={<ArenaPage />} />
        <Route path="/debriefing/:matchId" element={<DebriefingPage />} />
        {/* Qualsiasi rotta sconosciuta → Lobby */}
        <Route path="*"                    element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
