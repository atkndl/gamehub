import React, { useEffect } from 'react';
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

// Synchronously parse room code from URL before components mount
try {
  const params = new URLSearchParams(window.location.search);
  const roomFromUrl = params.get('oda') || params.get('room');
  if (roomFromUrl) {
    window.__initialRoomCode = roomFromUrl.toUpperCase().trim();
  }
} catch (e) {}

function GameHubApp() {
  const { room, toastMessage } = useGame();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomFromUrl = params.get('oda') || params.get('room');
    if (roomFromUrl && !room) {
      window.__initialRoomCode = roomFromUrl.toUpperCase().trim();
    }
  }, [room]);

  const isImmersiveGame = (room?.selectedGame === 'survival' || room?.selectedGame === 'liars_bar' || room?.selectedGame === 'racing') && room?.gameState !== 'lobby';

  return (
    <div className={`min-h-screen flex flex-col ${isImmersiveGame ? 'bg-slate-950 overflow-hidden' : 'bg-slate-50 text-slate-800'}`}>
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-2xl bg-slate-900/90 text-white text-xs sm:text-sm font-bold shadow-xl backdrop-blur-xs flex items-center gap-2 animate-bounce-subtle">
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Navbar - Hidden during active Survival, Liar's Bar & Racing match */}
      {!isImmersiveGame && <Navbar />}

      {/* Main Content Router */}
      <main className={`flex-1 flex flex-col ${isImmersiveGame ? 'h-screen w-screen overflow-hidden' : ''}`}>
        {!room ? (
          <Home />
        ) : room.gameState === 'lobby' ? (
          <Lobby />
        ) : room.selectedGame === 'racing' ? (
          <RacingGame />
        ) : room.selectedGame === 'liars_bar' ? (
          <LiarsBarGame />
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
