import React, { useEffect, useState, Suspense, lazy } from 'react';
import { GameProvider, useGame } from './context/GameContext';
import { VoiceProvider } from './context/VoiceContext';
import Navbar from './components/Navbar';
import Home from './components/Home/Home';
import Lobby from './components/Lobby/Lobby';
import WordleGame from './components/Wordle/WordleGame';
import SnakeGame from './components/Snake/SnakeGame';
import SurvivalGame from './components/Survival/SurvivalGame';
import LiarsBarGame from './components/LiarsBar/LiarsBarGame';
import RacingGame from './components/Racing/RacingGame';
import OfficePartyGame from './components/OfficeParty/OfficePartyGame';
import OfficeAdminPanel from './components/OfficeParty/OfficeAdminPanel';

const Survival3DGame = lazy(() => import('./components/Survival3D/Survival3DGame'));
const WipeoutGame = lazy(() => import('./components/Wipeout/WipeoutGame'));

// Synchronously parse room code from URL before components mount
try {
  const params = new URLSearchParams(window.location.search);
  const roomFromUrl = params.get('oda') || params.get('room');
  if (roomFromUrl) {
    window.__initialRoomCode = roomFromUrl.toUpperCase().trim();
  }
} catch (e) {}

function isAdminPanelUrl() {
  try {
    const p = window.location.pathname.toLowerCase();
    const params = new URLSearchParams(window.location.search);
    return p.startsWith('/yilbasi-panel') || p.startsWith('/ofis-panel') || params.get('panel') === 'yilbasi';
  } catch {
    return false;
  }
}

function GameHubApp() {
  const { room, toastMessage } = useGame();
  const [showAdminPanel, setShowAdminPanel] = useState(() => isAdminPanelUrl());

  useEffect(() => {
    const onPopState = () => setShowAdminPanel(isAdminPanelUrl());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const openAdminPanel = () => {
    setShowAdminPanel(true);
    try {
      if (!window.location.pathname.startsWith('/yilbasi-panel')) {
        window.history.pushState({}, '', '/yilbasi-panel');
      }
    } catch {}
  };

  const closeAdminPanel = () => {
    setShowAdminPanel(false);
    try {
      if (window.location.pathname.startsWith('/yilbasi-panel') || window.location.pathname.startsWith('/ofis-panel')) {
        window.history.pushState({}, '', '/');
      }
    } catch {}
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomFromUrl = params.get('oda') || params.get('room');
    if (roomFromUrl && !room) {
      window.__initialRoomCode = roomFromUrl.toUpperCase().trim();
    }
  }, [room]);

  if (showAdminPanel) {
    return <OfficeAdminPanel onBack={closeAdminPanel} />;
  }

  const isImmersiveGame = (room?.selectedGame === 'office_party' || room?.selectedGame === 'survival' || room?.selectedGame === 'survival3d' || room?.selectedGame === 'liars_bar' || room?.selectedGame === 'racing' || room?.selectedGame === 'wipeout') && room?.gameState !== 'lobby';

  return (
    <div className={`min-h-screen flex flex-col ${isImmersiveGame ? 'bg-slate-950 overflow-hidden' : 'bg-slate-50 text-slate-800'}`}>
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-2xl bg-slate-900/90 text-white text-xs sm:text-sm font-bold shadow-xl backdrop-blur-xs flex items-center gap-2 animate-bounce-subtle">
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Navbar - Hidden during active Survival, Liar's Bar, Racing & Office Party match */}
      {!isImmersiveGame && <Navbar />}

      {/* Main Content Router */}
      <main className={`flex-1 flex flex-col ${isImmersiveGame ? 'h-[100dvh] w-screen overflow-hidden' : ''}`}>
        {!room ? (
          <Home onOpenAdminPanel={openAdminPanel} />
        ) : room.gameState === 'lobby' ? (
          <Lobby onOpenAdminPanel={openAdminPanel} />
        ) : room.selectedGame === 'office_party' ? (
          <OfficePartyGame onOpenAdminPanel={openAdminPanel} />
        ) : room.selectedGame === 'racing' ? (
          <RacingGame />
        ) : room.selectedGame === 'liars_bar' ? (
          <LiarsBarGame />
        ) : room.selectedGame === 'wipeout' ? (
          <Suspense
            fallback={
              <div className="fixed inset-0 bg-slate-950 text-white flex flex-col items-center justify-center gap-3">
                <div className="w-10 h-10 rounded-full border-4 border-pink-500 border-t-transparent animate-spin" />
                <p className="font-heading font-bold text-sm text-pink-300">Wipeout 3D Parkuru Hazırlanıyor...</p>
              </div>
            }
          >
            <WipeoutGame />
          </Suspense>
        ) : room.selectedGame === 'survival3d' ? (
          <Suspense
            fallback={
              <div className="fixed inset-0 bg-slate-950 text-white flex flex-col items-center justify-center gap-3">
                <div className="w-10 h-10 rounded-full border-4 border-cyan-500 border-t-transparent animate-spin" />
                <p className="font-heading font-bold text-sm text-cyan-300">Survival 3D Motoru Yükleniyor...</p>
              </div>
            }
          >
            <Survival3DGame />
          </Suspense>
        ) : room.selectedGame === 'survival' ? (
          <SurvivalGame />
        ) : room.selectedGame === 'snake' ? (
          <SnakeGame />
        ) : (
          <WordleGame />
        )}
      </main>

      {/* Footer - Hidden during active Survival & Liar's Bar match */}
      {!isImmersiveGame && (
        <footer className="py-4 border-t border-slate-200/60 bg-white/50 text-center text-xs text-slate-400">
          <p>GameHub • Çok Oyunculu Türkçe Wordle & Parti Oyunları</p>
        </footer>
      )}
    </div>
  );
}

export default function App() {
  return (
    <GameProvider>
      <VoiceProvider>
        <GameHubApp />
      </VoiceProvider>
    </GameProvider>
  );
}
