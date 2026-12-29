import React, { useState, useEffect, useCallback, useRef } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft, Trophy, Sparkles, Crown, Check, Copy, Settings,
  Delete, ChevronRight, RotateCcw, Users, X, Play, History
} from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { socket } from '../../socket';
import { syncAndFetchOfficeSets, mirrorServerSetsLocally } from '../../utils/officePartyClientStore';

const TR_KEY_ROWS = [
  ['E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', 'Ğ', 'Ü'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ş', 'İ'],
  ['ENTER', 'Z', 'C', 'V', 'B', 'N', 'M', 'Ö', 'Ç', 'BACKSPACE']
];

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];
const OPTION_STYLES = [
  'from-rose-600/90 to-rose-700/90 border-rose-400/50',
  'from-sky-600/90 to-blue-700/90 border-sky-400/50',
  'from-amber-500/90 to-orange-600/90 border-amber-300/50',
  'from-emerald-600/90 to-teal-700/90 border-emerald-400/50'
];

function fireCelebration() {
  try {
    confetti({
      particleCount: 55,
      spread: 68,
      origin: { y: 0.62 },
      colors: ['#fbbf24', '#34d399', '#f43f5e', '#38bdf8', '#ffffff']
    });
  } catch {}
}

export default function OfficePartyGame({ onOpenAdminPanel }) {
  const {
    room,
    player,
    officePartyState,
    showToast,
    returnToLobby,
    leaveRoom,
    selectOfficeSet,
    startOfficeMiniGame,
    submitOfficeTrivia,
    submitOfficeWordlairon,
    submitOfficeAwardVote,
    advanceOfficePhase,
    backOfficeToHub,
    resetOfficeScores,
    requestOfficeSync
  } = useGame();

  const [availableSets, setAvailableSets] = useState([]);
  const [wordCountPick, setWordCountPick] = useState(3);
  const [scoresModalOpen, setScoresModalOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Trivia countdown display
  const [timeLeftSec, setTimeLeftSec] = useState(20);

  // Wordlairon local typing state
  const [currentGuess, setCurrentGuess] = useState('');
  const [wordFeedback, setWordFeedback] = useState(null);
  const [submittingWord, setSubmittingWord] = useState(false);

  const lastConfettiKeyRef = useRef('');

  const isHost = Boolean(player?.isHost);
  const op = officePartyState;
  const session = op?.session || null;

  // Hydrate office sets, ensure sync with server & subscribe to live cross-device set updates!
  useEffect(() => {
    requestOfficeSync();
    syncAndFetchOfficeSets().then(list => {
      setAvailableSets(list);
    });
    const onSetsUpdated = (remoteSets) => {
      if (Array.isArray(remoteSets) && remoteSets.length > 0) {
        mirrorServerSetsLocally(remoteSets).catch(() => {});
        setAvailableSets(remoteSets);
      }
    };
    socket.on('office_sets_updated', onSetsUpdated);
    return () => {
      socket.off('office_sets_updated', onSetsUpdated);
    };
  }, [requestOfficeSync]);

  // Countdown timer for Ben Kimim / Ben Kimim Resimli
  useEffect(() => {
    if (!session || (session.type !== 'who_am_i' && session.type !== 'who_am_i_photo') || session.phase !== 'question') {
      return;
    }
    const tick = () => {
      const rem = Math.max(0, Math.ceil(((session.startedAt + session.durationMs) - Date.now()) / 1000));
      setTimeLeftSec(rem);
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [session?.type, session?.phase, session?.qIndex, session?.startedAt, session?.durationMs]);

  // Confetti bursts on dramatic reveals & summaries!
  useEffect(() => {
    if (!session) return;
    const key = `${session.type}-${session.phase}-${session.qIndex ?? session.topicIndex ?? 0}`;
    if (key === lastConfettiKeyRef.current) return;
    if (
      (session.type === 'office_awards' && (session.phase === 'reveal' || session.phase === 'summary')) ||
      ((session.type === 'who_am_i' || session.type === 'who_am_i_photo') && session.phase === 'summary') ||
      (session.type === 'wordlairon' && session.phase === 'summary')
    ) {
      lastConfettiKeyRef.current = key;
      fireCelebration();
    }
  }, [session?.type, session?.phase, session?.qIndex, session?.topicIndex]);

  // Reset typed Wordlairon letters whenever wordIndex changes
  const wlWordIdx = session?.type === 'wordlairon' ? session.myBoard?.wordIndex : -1;
  const wlWordLen = session?.type === 'wordlairon' ? (session.myBoard?.wordLength || 5) : 5;
  useEffect(() => {
    setCurrentGuess('');
  }, [wlWordIdx, session?.type]);

  // Wordlairon key press handler (both on-screen Turkish mobile keyboard & physical keyboard!)
  const handleWordKey = useCallback(async (key) => {
    if (!session || session.type !== 'wordlairon' || session.phase !== 'playing') return;
    if (session.myBoard?.finishedAll || submittingWord) return;

    if (key === 'BACKSPACE') {
      setCurrentGuess(prev => prev.slice(0, -1));
      return;
    }

    if (key === 'ENTER') {
      if (currentGuess.length < wlWordLen) {
        setWordFeedback({ text: `Tam ${wlWordLen} harf yazmalısın!`, tone: 'warn' });
        setTimeout(() => setWordFeedback(null), 1600);
        return;
      }
      setSubmittingWord(true);
      const res = await submitOfficeWordlairon(currentGuess);
      setSubmittingWord(false);
      if (!res?.success) {
        setWordFeedback({ text: res?.error || 'Geçersiz deneme', tone: 'warn' });
        setTimeout(() => setWordFeedback(null), 1800);
      } else {
        setCurrentGuess('');
        if (res.solved) {
          fireCelebration();
          setWordFeedback({ text: `🎉 BİLDİN! +${res.earned} Puan (${res.revealedTarget})`, tone: 'ok' });
          setTimeout(() => setWordFeedback(null), 2200);
        } else if (res.failed) {
          setWordFeedback({ text: `Kelime: ${res.revealedTarget}`, tone: 'warn' });
          setTimeout(() => setWordFeedback(null), 2400);
        }
      }
      return;
    }

    if (/^[A-ZÇĞİÖŞÜ]$/.test(key) && currentGuess.length < wlWordLen) {
      setCurrentGuess(prev => prev + key);
    }
  }, [session, submittingWord, currentGuess, wlWordLen, submitOfficeWordlairon]);

  // Physical keyboard listener for desktop Wordlairon players
  useEffect(() => {
    if (!session || session.type !== 'wordlairon' || session.phase !== 'playing') return;
    const onKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target?.tagName)) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        handleWordKey('ENTER');
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleWordKey('BACKSPACE');
      } else if (e.key && e.key.length === 1) {
        const up = e.key.toLocaleUpperCase('tr-TR');
        if (/^[A-ZÇĞİÖŞÜ]$/.test(up)) {
          e.preventDefault();
          handleWordKey(up);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [session?.type, session?.phase, handleWordKey]);

  const activeSetMeta = availableSets.find(s => s.id === op?.selectedSetId) || availableSets[0] || null;
  const leaderboard = op?.leaderboard || [];
  const playedHistory = op?.playedHistory || [];

  const handleCopyRoomCode = () => {
    if (!room?.code) return;
    navigator.clipboard.writeText(room.code);
    setCopiedCode(true);
    showToast(`Oda kodu (${room.code}) kopyalandı!`);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleLeaveOrBack = () => {
    if (session && isHost) {
      backOfficeToHub();
    } else if (isHost) {
      returnToLobby();
    } else {
      leaveRoom();
    }
  };

  return (
    <div className="fixed inset-0 h-[100dvh] w-screen overflow-hidden flex flex-col bg-gradient-to-b from-[#0b1022] via-[#131a30] to-[#090d1a] text-white select-none">
      {/* Subtle festive top ambient glow */}
      <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[480px] h-52 rounded-full bg-amber-500/15 blur-3xl" />

      {/* ==================== STICKY COMPACT TOP BAR (ALWAYS 1-LINE ON MOBILE!) ==================== */}
      <header className="relative z-20 shrink-0 px-3 py-2 border-b border-amber-400/20 bg-slate-950/85 backdrop-blur-md flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={handleLeaveOrBack}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white active:scale-95 transition cursor-pointer shrink-0"
            title={session && isHost ? 'Parti Panosuna Dön' : 'Lobiye Dön'}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-sm sm:text-base">🎄</span>
              <span className="font-heading font-black text-xs sm:text-sm tracking-wide text-amber-300 truncate">
                OFİS YILBAŞI ÖZEL
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
              <button
                type="button"
                onClick={handleCopyRoomCode}
                className="inline-flex items-center gap-1 font-mono font-bold text-emerald-300 hover:text-emerald-200 cursor-pointer"
              >
                <span>ODA: {room?.code}</span>
                {copiedCode ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              </button>
              <span>•</span>
              <span className="inline-flex items-center gap-0.5">
                <Users className="w-3 h-3" />
                {room?.players?.length || 1}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setScoresModalOpen(true)}
            className="px-2.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-[11px] font-black flex items-center gap-1 cursor-pointer active:scale-95"
          >
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span>Skorlar</span>
          </button>

          {!session && onOpenAdminPanel && (
            <button
              type="button"
              onClick={onOpenAdminPanel}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
              title="Yılbaşı Soru & Set Paneli"
            >
              <Settings className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* ==================== MAIN SINGLE-SCREEN CONTENT ==================== */}
      <main className="relative z-10 flex-1 min-h-0 w-full max-w-2xl mx-auto px-3 py-2 flex flex-col overflow-hidden">
        {/* ==================== VIEW 0: PARTY HUB (4 MINI-GAMES + PERSISTENT ROOM SCORES) ==================== */}
        {!session && (
          <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden">
            {/* Compact Set Picker Bar */}
            <div className="shrink-0 rounded-2xl bg-slate-900/90 border border-amber-400/25 p-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="text-[9px] font-black uppercase tracking-wider text-amber-300/90 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  <span>AKTİF OYUN SETİ</span>
                </div>
                {isHost ? (
                  <select
                    value={op?.selectedSetId || activeSetMeta?.id || ''}
                    onChange={(e) => selectOfficeSet(e.target.value)}
                    className="w-full mt-0.5 bg-slate-950 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs font-bold text-white focus:border-amber-400 focus:outline-none"
                  >
                    {availableSets.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="text-xs font-black text-white truncate mt-0.5">
                    {op?.selectedSetName || activeSetMeta?.name || 'Yılbaşı Seti'}
                  </div>
                )}
              </div>

              {onOpenAdminPanel && (
                <button
                  type="button"
                  onClick={onOpenAdminPanel}
                  className="px-2.5 py-2 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-200 text-[10px] font-black shrink-0 cursor-pointer"
                >
                  ⚙️ Soruları Düzenle
                </button>
              )}
            </div>

            {/* 2x2 MINI-GAME LAUNCHER GRID (Fits cleanly in single mobile viewport!) */}
            <div className="flex-1 min-h-0 grid grid-cols-2 gap-2">
              {/* 1. Ben Kimim */}
              <div className="rounded-2xl bg-gradient-to-br from-rose-950/80 via-slate-900/95 to-slate-950 border border-rose-400/35 p-2.5 sm:p-3 flex flex-col justify-between overflow-hidden">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xl sm:text-2xl">💬</span>
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-rose-500/20 text-rose-200">
                      {activeSetMeta?.whoAmI?.length ?? 0} Soru
                    </span>
                  </div>
                  <h3 className="font-heading font-black text-xs sm:text-sm text-white mt-1 leading-tight">
                    1. Ben Kimim?
                  </h3>
                  <p className="text-[10px] text-slate-300/85 leading-snug mt-0.5 line-clamp-2">
                    Meşhur ofis cümlesi kimin? 4 şıklı hızlı tahmin!
                  </p>
                </div>

                {isHost ? (
                  <button
                    type="button"
                    onClick={() => startOfficeMiniGame('who_am_i', { setId: op?.selectedSetId || activeSetMeta?.id })}
                    className="mt-2 w-full py-2 rounded-xl bg-gradient-to-r from-rose-500 to-pink-500 hover:brightness-110 text-white font-heading font-black text-xs flex items-center justify-center gap-1 shadow-md active:scale-95 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Başlat</span>
                  </button>
                ) : (
                  <div className="mt-2 text-center text-[10px] font-bold text-slate-400 py-1.5 rounded-xl bg-white/5">
                    Host başlatacak
                  </div>
                )}
              </div>

              {/* 2. Ben Kimim - Resimli */}
              <div className="rounded-2xl bg-gradient-to-br from-amber-950/80 via-slate-900/95 to-slate-950 border border-amber-400/35 p-2.5 sm:p-3 flex flex-col justify-between overflow-hidden">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xl sm:text-2xl">🎭</span>
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-200">
                      {activeSetMeta?.whoAmIPhoto?.length ?? 0} Foto
                    </span>
                  </div>
                  <h3 className="font-heading font-black text-xs sm:text-sm text-white mt-1 leading-tight">
                    2. Ben Kimim - Resimli
                  </h3>
                  <p className="text-[10px] text-slate-300/85 leading-snug mt-0.5 line-clamp-2">
                    Silüetten ofis arkadaşını tanı, gerçek foto açılsın!
                  </p>
                </div>

                {isHost ? (
                  <button
                    type="button"
                    onClick={() => startOfficeMiniGame('who_am_i_photo', { setId: op?.selectedSetId || activeSetMeta?.id })}
                    className="mt-2 w-full py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 text-slate-950 font-heading font-black text-xs flex items-center justify-center gap-1 shadow-md active:scale-95 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Başlat</span>
                  </button>
                ) : (
                  <div className="mt-2 text-center text-[10px] font-bold text-slate-400 py-1.5 rounded-xl bg-white/5">
                    Host başlatacak
                  </div>
                )}
              </div>

              {/* 3. Wordlairon (1-3-5-10 Selector Built Right In!) */}
              <div className="rounded-2xl bg-gradient-to-br from-emerald-950/80 via-slate-900/95 to-slate-950 border border-emerald-400/35 p-2.5 sm:p-3 flex flex-col justify-between overflow-hidden">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xl sm:text-2xl">🟩</span>
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-200">
                      {activeSetMeta?.wordlaironWords?.length ?? 0} Kelime
                    </span>
                  </div>
                  <h3 className="font-heading font-black text-xs sm:text-sm text-white mt-1 leading-tight">
                    3. Wordlairon
                  </h3>
                  {/* 1 - 3 - 5 - 10 Word Count Picker */}
                  <div className="grid grid-cols-4 gap-1 mt-1.5">
                    {[1, 3, 5, 10].map(cnt => (
                      <button
                        key={cnt}
                        type="button"
                        disabled={!isHost}
                        onClick={() => setWordCountPick(cnt)}
                        className={`py-1 rounded-lg font-mono text-[10px] font-black transition cursor-pointer ${
                          wordCountPick === cnt
                            ? 'bg-emerald-400 text-slate-950 shadow'
                            : 'bg-white/10 text-slate-300 hover:bg-white/15'
                        }`}
                      >
                        {cnt}
                      </button>
                    ))}
                  </div>
                </div>

                {isHost ? (
                  <button
                    type="button"
                    onClick={() =>
                      startOfficeMiniGame('wordlairon', {
                        setId: op?.selectedSetId || activeSetMeta?.id,
                        wordCount: wordCountPick
                      })
                    }
                    className="mt-2 w-full py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 hover:brightness-110 text-slate-950 font-heading font-black text-xs flex items-center justify-center gap-1 shadow-md active:scale-95 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{wordCountPick} Kelime Başlat</span>
                  </button>
                ) : (
                  <div className="mt-2 text-center text-[10px] font-bold text-slate-400 py-1.5 rounded-xl bg-white/5">
                    Herkese aynı havuz
                  </div>
                )}
              </div>

              {/* 4. Ofisin Enleri */}
              <div className="rounded-2xl bg-gradient-to-br from-purple-950/80 via-slate-900/95 to-slate-950 border border-purple-400/35 p-2.5 sm:p-3 flex flex-col justify-between overflow-hidden">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xl sm:text-2xl">🏆</span>
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-purple-500/20 text-purple-200">
                      {activeSetMeta?.officeAwards?.topics?.length ?? 0} Ödül
                    </span>
                  </div>
                  <h3 className="font-heading font-black text-xs sm:text-sm text-white mt-1 leading-tight">
                    4. Ofisin Enleri
                  </h3>
                  <p className="text-[10px] text-slate-300/85 leading-snug mt-0.5 line-clamp-2">
                    Canlı oylama, yüzdeler & yılbaşı ödül töreni özeti!
                  </p>
                </div>

                {isHost ? (
                  <button
                    type="button"
                    onClick={() => startOfficeMiniGame('office_awards', { setId: op?.selectedSetId || activeSetMeta?.id })}
                    className="mt-2 w-full py-2 rounded-xl bg-gradient-to-r from-fuchsia-500 to-purple-500 hover:brightness-110 text-white font-heading font-black text-xs flex items-center justify-center gap-1 shadow-md active:scale-95 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Oylamayı Başlat</span>
                  </button>
                ) : (
                  <div className="mt-2 text-center text-[10px] font-bold text-slate-400 py-1.5 rounded-xl bg-white/5">
                    Host başlatacak
                  </div>
                )}
              </div>
            </div>

            {/* PERSISTENT LIVE ROOM SCOREBOARD STRIP (Never disappears while in room!) */}
            <div
              onClick={() => setScoresModalOpen(true)}
              className="shrink-0 rounded-2xl bg-slate-900/95 border border-amber-400/35 px-3 py-2 cursor-pointer hover:border-amber-400/70 transition"
            >
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-300">
                  <Crown className="w-3.5 h-3.5 text-amber-400" />
                  <span>KALICI ODA SKOR TABLOSU</span>
                  {playedHistory.length > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-300 font-mono">
                      {playedHistory.length} Oyun
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-bold text-slate-400 flex items-center gap-0.5">
                  <span>Detay</span>
                  <ChevronRight className="w-3 h-3" />
                </span>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {leaderboard.slice(0, 6).map((p, idx) => (
                  <div
                    key={p.id}
                    className={`shrink-0 px-2 py-1 rounded-xl border flex items-center gap-1.5 text-xs ${
                      idx === 0 && p.total > 0
                        ? 'bg-amber-400/15 border-amber-400/60 text-amber-200'
                        : p.id === player?.id
                        ? 'bg-emerald-500/15 border-emerald-400/50 text-white'
                        : 'bg-white/5 border-white/10 text-slate-200'
                    }`}
                  >
                    <span className="font-mono text-[10px] font-black text-amber-400">#{idx + 1}</span>
                    <span>{p.avatar}</span>
                    <span className="font-bold max-w-[68px] truncate">{p.name}</span>
                    <span className="font-mono font-black text-amber-300">{p.total}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ==================== VIEW 1 & 2: BEN KİMİM (SÖZLÜ & RESİMLİ SİLÜET) ==================== */}
        {session && (session.type === 'who_am_i' || session.type === 'who_am_i_photo') && (
          <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden">
            {session.phase === 'summary' ? (
              /* Trivia Summary Podium */
              <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden">
                <div className="text-center py-2">
                  <div className="text-3xl mb-1">{session.type === 'who_am_i_photo' ? '🎭' : '💬'}</div>
                  <h2 className="font-heading font-black text-xl text-amber-300">
                    {session.type === 'who_am_i_photo' ? 'BEN KİMİM — RESİMLİ BİTTİ!' : 'BEN KİMİM BİTTİ!'}
                  </h2>
                  <p className="text-xs text-slate-400">Puanlar Kalıcı Oda Skor Tablosuna eklendi!</p>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-0.5">
                  {(session.sessionRanking || []).map((r, idx) => (
                    <div
                      key={r.id}
                      className={`px-3.5 py-2.5 rounded-2xl border flex items-center justify-between ${
                        idx === 0
                          ? 'bg-gradient-to-r from-amber-500/25 to-yellow-500/10 border-amber-400'
                          : 'bg-slate-900/90 border-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono font-black text-sm w-6 text-amber-300">
                          {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                        </span>
                        <span className="text-xl">{r.avatar}</span>
                        <span className="font-bold text-sm text-white truncate">{r.name}</span>
                      </div>
                      <span className="font-mono font-black text-base text-amber-300">+{r.points} P</span>
                    </div>
                  ))}
                </div>

                {isHost ? (
                  <button
                    type="button"
                    onClick={backOfficeToHub}
                    className="shrink-0 w-full py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 font-heading font-black text-sm cursor-pointer active:scale-95"
                  >
                    🎄 Parti Panosuna Dön (Skorlar Saklanır)
                  </button>
                ) : (
                  <div className="shrink-0 text-center text-xs text-slate-400 py-2">
                    Oda sahibi sıradaki oyuna geçecek...
                  </div>
                )}
              </div>
            ) : (
              /* Active Question / Reveal Single-Screen Layout */
              <>
                {/* Top Progress & Timer */}
                <div className="shrink-0 space-y-1">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-amber-300 font-mono">
                      Soru {session.qIndex + 1} / {session.totalQuestions}
                    </span>
                    <span className="text-slate-300">
                      {session.answeredCount}/{session.totalPlayers} Cevapladı
                    </span>
                    <span className={`font-mono font-black px-2 py-0.5 rounded-lg ${
                      session.phase === 'reveal'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : timeLeftSec <= 5
                        ? 'bg-rose-500/30 text-rose-300 animate-pulse'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}>
                      {session.phase === 'reveal' ? 'AÇIKLANDI' : `${timeLeftSec} sn`}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        session.phase === 'reveal'
                          ? 'bg-emerald-400 w-full'
                          : timeLeftSec <= 5
                          ? 'bg-rose-500'
                          : 'bg-gradient-to-r from-amber-400 to-yellow-300'
                      }`}
                      style={{
                        width: session.phase === 'reveal' ? '100%' : `${Math.max(0, Math.min(100, (timeLeftSec / 20) * 100))}%`
                      }}
                    />
                  </div>
                </div>

                {/* Center Prompt Card (Quote OR Silhouette Portrait) */}
                <div className="flex-1 min-h-0 flex flex-col items-center justify-center">
                  {session.type === 'who_am_i_photo' ? (
                    <div className="flex flex-col items-center justify-center gap-1.5 w-full">
                      <div className={`relative h-[33dvh] max-h-[250px] aspect-square rounded-3xl overflow-hidden border-2 shadow-2xl transition-all duration-500 ${
                        session.phase === 'reveal'
                          ? 'border-emerald-400 shadow-emerald-500/30 scale-[1.03]'
                          : 'border-amber-400/70 shadow-amber-500/20'
                      }`}>
                        <img
                          src={session.question?.image}
                          alt="Ben Kimim"
                          className="w-full h-full object-cover"
                        />
                        <div className={`absolute bottom-2 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full text-[11px] font-black whitespace-nowrap shadow-lg ${
                          session.phase === 'reveal'
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-slate-950/85 text-amber-300 border border-amber-400/40'
                        }`}>
                          {session.phase === 'reveal'
                            ? `✨ ${session.question?.options?.[session.question?.correctIndex]}`
                            : '🎭 BU SİLÜET KİMİN?'}
                        </div>
                      </div>
                      {session.question?.hint && (
                        <div className="text-[11px] font-bold text-amber-200/90 bg-white/5 px-3 py-0.5 rounded-full">
                          💡 İpucu: {session.question.hint}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="w-full rounded-3xl bg-gradient-to-br from-slate-900 via-[#18223d] to-slate-900 border border-amber-400/35 p-4 sm:p-6 shadow-2xl text-center">
                      <div className="text-[10px] font-black uppercase tracking-widest text-amber-400 mb-2">
                        BU CÜMLEYİ OFİSTE KİM SÖYLER?
                      </div>
                      <p className="font-heading font-black text-base sm:text-xl text-white leading-snug">
                        {session.question?.quote}
                      </p>
                      {session.phase === 'reveal' && (
                        <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400 text-emerald-300 text-xs font-black">
                          <Check className="w-3.5 h-3.5" />
                          <span>Doğru Cevap: {session.question?.options?.[session.question?.correctIndex]}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Player personal feedback during question / reveal */}
                  {session.myAnswer && (
                    <div className={`mt-1.5 text-xs font-black px-3 py-1 rounded-full ${
                      session.phase === 'question'
                        ? 'bg-sky-500/20 text-sky-200'
                        : session.myAnswer.isCorrect
                        ? 'bg-emerald-500/25 text-emerald-300'
                        : 'bg-rose-500/25 text-rose-300'
                    }`}>
                      {session.phase === 'question'
                        ? 'Cevabın kilitlendi! Diğerleri bekleniyor...'
                        : session.myAnswer.isCorrect
                        ? `🎯 DOĞRU! +${session.myAnswer.points} Puan kazandın!`
                        : '❌ Bu turda olmadı, sıradakinde yakala!'}
                    </div>
                  )}
                </div>

                {/* 4-Option 2x2 Thumb-Friendly Grid */}
                <div className="shrink-0 grid grid-cols-2 gap-2">
                  {(session.question?.options || []).map((opt, idx) => {
                    if (!opt) return null;
                    const isPicked = session.myAnswer?.optionIndex === idx;
                    const isCorrect = session.phase === 'reveal' && session.question?.correctIndex === idx;
                    const isWrongPick = session.phase === 'reveal' && isPicked && !isCorrect;
                    const voteCount = session.optionCounts?.[idx] || 0;

                    let cardCls = `bg-gradient-to-br ${OPTION_STYLES[idx]} text-white`;
                    if (session.phase === 'reveal') {
                      if (isCorrect) cardCls = 'bg-emerald-500 border-emerald-200 text-slate-950 ring-2 ring-emerald-300 scale-[1.02]';
                      else if (isWrongPick) cardCls = 'bg-rose-600/80 border-rose-300 text-white opacity-90';
                      else cardCls = 'bg-slate-900/75 border-white/10 text-slate-400 opacity-55';
                    } else if (isPicked) {
                      cardCls += ' ring-2 ring-white scale-[1.02]';
                    } else if (session.myAnswer) {
                      cardCls += ' opacity-55';
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={session.phase !== 'question' || Boolean(session.myAnswer)}
                        onClick={() => submitOfficeTrivia(idx)}
                        className={`min-h-[54px] sm:min-h-[60px] px-3 py-2 rounded-2xl border font-heading font-black text-xs sm:text-sm flex items-center justify-between gap-2 shadow-lg transition cursor-pointer active:scale-95 ${cardCls}`}
                      >
                        <div className="flex items-center gap-2 min-w-0 text-left">
                          <span className="w-6 h-6 rounded-lg bg-black/25 flex items-center justify-center text-[11px] font-mono shrink-0">
                            {OPTION_LETTERS[idx]}
                          </span>
                          <span className="truncate">{opt}</span>
                        </div>
                        {session.phase === 'reveal' && (
                          <span className="text-[11px] font-mono font-black shrink-0 px-1.5 py-0.5 rounded-md bg-black/20">
                            {voteCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Host Next / Reveal Action Bar */}
                {isHost && (
                  <button
                    type="button"
                    onClick={advanceOfficePhase}
                    className="shrink-0 w-full py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 font-heading font-black text-xs sm:text-sm shadow-lg cursor-pointer active:scale-95"
                  >
                    {session.phase === 'question'
                      ? '⏱️ Cevabı Şimdi Açıkla'
                      : session.qIndex + 1 < session.totalQuestions
                      ? 'Sonraki Soru →'
                      : '🏆 Skorları Göster'}
                  </button>
                )}
              </>
            )}
          </div>
        )}

        {/* ==================== VIEW 3: WORDLAIRON (1/3/5/10 SAME-POOL OFFICE WORDLE!) ==================== */}
        {session && session.type === 'wordlairon' && (
          <div className="flex-1 min-h-0 flex flex-col justify-between gap-1.5 overflow-hidden">
            {session.phase === 'summary' ? (
              <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden">
                <div className="text-center py-1">
                  <div className="text-2xl">🟩</div>
                  <h2 className="font-heading font-black text-lg sm:text-xl text-emerald-300">
                    WORDLAIRON SONUÇLARI
                  </h2>
                  {/* Reveal all office words of this match */}
                  <div className="flex flex-wrap justify-center gap-1.5 mt-2">
                    {(session.allWords || []).map((w, i) => (
                      <span key={i} className="px-2.5 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 font-mono text-xs font-black text-emerald-200">
                        {i + 1}. {w}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-0.5">
                  {(session.playersProgress || []).map((p, idx) => (
                    <div
                      key={p.id}
                      className={`px-3 py-2 rounded-2xl border flex items-center justify-between ${
                        idx === 0 ? 'bg-emerald-500/20 border-emerald-400' : 'bg-slate-900/90 border-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono font-black text-xs text-amber-300 w-6">
                          {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                        </span>
                        <span>{p.avatar}</span>
                        <span className="font-bold text-xs sm:text-sm truncate">{p.name}</span>
                        <span className="text-[10px] font-mono text-emerald-300">
                          ({p.solvedCount}/{session.wordCount})
                        </span>
                      </div>
                      <span className="font-mono font-black text-sm text-amber-300">+{p.points} P</span>
                    </div>
                  ))}
                </div>

                {isHost ? (
                  <button
                    type="button"
                    onClick={backOfficeToHub}
                    className="shrink-0 w-full py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 font-heading font-black text-sm cursor-pointer"
                  >
                    🎄 Parti Panosuna Dön
                  </button>
                ) : (
                  <div className="shrink-0 text-center text-xs text-slate-400 py-2">
                    Oda sahibi parti panosuna dönecek...
                  </div>
                )}
              </div>
            ) : (
              /* Active Single-Screen Wordlairon Playing View */
              <>
                {/* Compact Word Dots + Live Room Progress */}
                <div className="shrink-0 flex items-center justify-between gap-2 bg-slate-900/85 border border-white/10 rounded-xl px-2.5 py-1.5">
                  <div className="flex items-center gap-1 overflow-x-auto">
                    {Array.from({ length: session.wordCount }).map((_, idx) => {
                      const solved = session.myBoard?.solvedWords?.[idx];
                      const failed = session.myBoard?.failedWords?.[idx];
                      const isCur = !session.myBoard?.finishedAll && session.myBoard?.wordIndex === idx;
                      return (
                        <span
                          key={idx}
                          className={`w-5 h-5 rounded-md font-mono text-[10px] font-black flex items-center justify-center shrink-0 ${
                            solved
                              ? 'bg-emerald-500 text-slate-950'
                              : failed
                              ? 'bg-rose-500 text-white'
                              : isCur
                              ? 'bg-amber-400 text-slate-950 ring-2 ring-amber-200'
                              : 'bg-white/10 text-slate-400'
                          }`}
                        >
                          {idx + 1}
                        </span>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] font-mono font-black text-amber-300">
                      {session.myBoard?.points || 0} P
                    </span>
                    {isHost && (
                      <button
                        type="button"
                        onClick={advanceOfficePhase}
                        className="px-2 py-1 rounded-lg bg-rose-500/25 hover:bg-rose-500/40 border border-rose-400/50 text-[10px] font-black text-rose-200 cursor-pointer"
                      >
                        Bitir
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Opponent Mini Progress Strip */}
                <div className="shrink-0 flex items-center gap-1.5 overflow-x-auto">
                  {(session.playersProgress || []).slice(0, 8).map(p => (
                    <div
                      key={p.id}
                      className={`shrink-0 px-2 py-0.5 rounded-lg text-[10px] font-bold flex items-center gap-1 border ${
                        p.finishedAll
                          ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                          : 'bg-white/5 border-white/10 text-slate-300'
                      }`}
                    >
                      <span>{p.avatar}</span>
                      <span className="max-w-[52px] truncate">{p.name}</span>
                      <span className="font-mono text-amber-300">{p.solvedCount}/{session.wordCount}</span>
                    </div>
                  ))}
                </div>

                {/* Feedback Toast */}
                {wordFeedback && (
                  <div className={`shrink-0 text-center text-xs font-black py-1 px-3 rounded-xl ${
                    wordFeedback.tone === 'ok'
                      ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50'
                      : 'bg-amber-500/25 text-amber-200 border border-amber-400/50'
                  }`}>
                    {wordFeedback.text}
                  </div>
                )}

                {/* Center Dynamic-Width Wordle Grid OR Finished Waiting Card */}
                <div className="flex-1 min-h-0 flex items-center justify-center overflow-hidden py-0.5">
                  {session.myBoard?.finishedAll ? (
                    <div className="w-full max-w-sm rounded-3xl bg-slate-900/90 border border-emerald-400/40 p-4 text-center space-y-2.5">
                      <div className="text-3xl">🎉</div>
                      <div className="font-heading font-black text-base text-emerald-300">
                        Tüm Kelimeleri Tamamladın!
                      </div>
                      <div className="text-xs text-slate-300">
                        {session.myBoard.solvedCount}/{session.wordCount} doğru • <strong className="text-amber-300">{session.myBoard.points} Puan</strong>
                      </div>
                      <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                        {(session.myBoard.revealedHistory || []).map((w, i) => (
                          <span
                            key={i}
                            className={`px-2 py-0.5 rounded-lg font-mono text-[11px] font-black ${
                              session.myBoard.solvedWords[i]
                                ? 'bg-emerald-500/25 text-emerald-200'
                                : 'bg-rose-500/25 text-rose-200'
                            }`}
                          >
                            {w}
                          </span>
                        ))}
                      </div>
                      <p className="text-[11px] text-slate-400">Diğer oyuncular bitirdiğinde sonuçlar açılacak...</p>
                    </div>
                  ) : (
                    <div
                      className="w-full flex flex-col gap-1 items-center justify-center"
                      style={{ maxWidth: `${Math.min(420, wlWordLen * 54)}px` }}
                    >
                      {Array.from({ length: 6 }).map((_, rIdx) => {
                        const submitted = session.myBoard?.guesses?.[rIdx];
                        const isActiveRow = rIdx === (session.myBoard?.guesses?.length || 0);
                        return (
                          <div
                            key={rIdx}
                            className="grid gap-1 w-full"
                            style={{ gridTemplateColumns: `repeat(${wlWordLen}, minmax(0, 1fr))` }}
                          >
                            {Array.from({ length: wlWordLen }).map((__, cIdx) => {
                              const letter = submitted
                                ? submitted.word[cIdx]
                                : isActiveRow
                                ? (currentGuess[cIdx] || '')
                                : '';
                              const status = submitted ? submitted.statuses[cIdx] : null;
                              let tileCls = 'bg-slate-900/80 border-slate-700/80 text-white';
                              if (status === 'correct') tileCls = 'bg-emerald-500 border-emerald-400 text-slate-950';
                              else if (status === 'present') tileCls = 'bg-amber-400 border-amber-300 text-slate-950';
                              else if (status === 'absent') tileCls = 'bg-slate-800 border-slate-700 text-slate-400';
                              else if (letter) tileCls = 'bg-slate-800/95 border-amber-300/80 text-white scale-[1.03]';

                              return (
                                <div
                                  key={cIdx}
                                  className={`aspect-square max-h-[44px] sm:max-h-[48px] rounded-lg border-2 font-heading font-black flex items-center justify-center transition-all ${
                                    wlWordLen >= 9 ? 'text-xs sm:text-sm' : wlWordLen >= 7 ? 'text-sm sm:text-base' : 'text-base sm:text-lg'
                                  } ${tileCls}`}
                                >
                                  {letter}
                                </div>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Built-in 100% Mobile-Friendly Turkish QWERTY Keyboard */}
                {!session.myBoard?.finishedAll && (
                  <div className="shrink-0 w-full flex flex-col gap-1 pb-1">
                    {TR_KEY_ROWS.map((row, rIdx) => (
                      <div key={rIdx} className="flex justify-center gap-1 w-full">
                        {row.map(key => {
                          const isSpec = key === 'ENTER' || key === 'BACKSPACE';
                          const st = session.myBoard?.keyStatuses?.[key];
                          let keyCls = 'bg-slate-800 text-white active:bg-slate-600';
                          if (st === 'correct') keyCls = 'bg-emerald-500 text-slate-950';
                          else if (st === 'present') keyCls = 'bg-amber-400 text-slate-950';
                          else if (st === 'absent') keyCls = 'bg-slate-900 text-slate-500';
                          if (key === 'ENTER') keyCls = 'bg-emerald-500 text-slate-950 px-2';
                          if (key === 'BACKSPACE') keyCls = 'bg-rose-500/80 text-white px-2';

                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() => handleWordKey(key)}
                              className={`h-10 sm:h-11 rounded-lg font-heading font-black text-xs flex items-center justify-center transition active:scale-90 cursor-pointer ${
                                isSpec ? 'min-w-[42px] sm:min-w-[54px] text-[10px]' : 'flex-1'
                              } ${keyCls}`}
                            >
                              {key === 'BACKSPACE' ? (
                                <Delete className="w-4 h-4" />
                              ) : key === 'ENTER' ? (
                                'GÖNDER'
                              ) : (
                                key
                              )}
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ==================== VIEW 4: OFİSİN ENLERİ (LIVE VOTING, % BARS & GALA SUMMARY!) ==================== */}
        {session && session.type === 'office_awards' && (
          <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden">
            {session.phase === 'summary' ? (
              /* GRAND AWARD GALA SUMMARY — Every category + Elected Winner! */
              <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden">
                <div className="text-center py-1 shrink-0">
                  <div className="text-2xl">🏆✨</div>
                  <h2 className="font-heading font-black text-lg sm:text-xl text-amber-300">
                    OFİSİN ENLERİ — FİNAL ÖZETİ
                  </h2>
                  <p className="text-[11px] text-slate-400">Tüm kategorilerin seçilen kazananları</p>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-0.5">
                  {(session.allResults || []).map((res, idx) => (
                    <div
                      key={res.topicId || idx}
                      className="rounded-2xl bg-gradient-to-r from-amber-500/15 via-slate-900/95 to-slate-900 border border-amber-400/40 px-3.5 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-2xl shrink-0">{res.emoji || '🏆'}</span>
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-slate-300 truncate">{res.title}</div>
                          <div className="font-heading font-black text-sm sm:text-base text-amber-300 truncate">
                            👑 {res.winners?.length ? res.winners.join(' & ') : 'Oy Kullanılmadı'}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 px-2.5 py-1 rounded-xl bg-amber-400 text-slate-950 font-mono font-black text-xs">
                        %{res.winnerPercent || 0}
                      </span>
                    </div>
                  ))}
                </div>

                {isHost ? (
                  <button
                    type="button"
                    onClick={backOfficeToHub}
                    className="shrink-0 w-full py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 font-heading font-black text-sm cursor-pointer active:scale-95"
                  >
                    🎄 Parti Panosuna Dön
                  </button>
                ) : (
                  <div className="shrink-0 text-center text-xs text-slate-400 py-2">
                    Oda sahibi sıradaki oyuna geçecek...
                  </div>
                )}
              </div>
            ) : session.phase === 'reveal' && session.currentResult ? (
              /* ROUND REVEAL: Spotlight Winner + Animated Percentage Bars! */
              <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden">
                <div className="shrink-0 text-center rounded-3xl bg-gradient-to-br from-amber-400 via-yellow-300 to-amber-500 text-slate-950 p-3.5 shadow-2xl shadow-amber-500/25">
                  <div className="text-[10px] font-black uppercase tracking-widest opacity-80">
                    {session.currentResult.emoji} {session.currentResult.title}
                  </div>
                  <div className="font-heading font-black text-2xl sm:text-3xl mt-1 leading-tight">
                    👑 {session.currentResult.winners?.length ? session.currentResult.winners.join(' & ') : 'Oy Yok'}
                  </div>
                  <div className="mt-1 inline-block px-3 py-0.5 rounded-full bg-slate-950/15 font-mono font-black text-xs">
                    %{session.currentResult.winnerPercent} Oy ({session.currentResult.totalVotes} Kişi)
                  </div>
                </div>

                {/* Live Percentage Breakdown Bars */}
                <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-0.5">
                  {session.currentResult.breakdown
                    .filter((b, i) => b.votes > 0 || i < 5)
                    .map((item, idx) => {
                      const isWinner = session.currentResult.winners.includes(item.name);
                      return (
                        <div
                          key={item.name}
                          className={`rounded-xl p-2 border ${
                            isWinner ? 'bg-amber-500/15 border-amber-400/70' : 'bg-slate-900/85 border-white/10'
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs font-bold mb-1">
                            <span className={isWinner ? 'text-amber-300 font-black' : 'text-slate-200'}>
                              {isWinner ? '👑 ' : `${idx + 1}. `}{item.name}
                            </span>
                            <span className="font-mono text-amber-200">
                              %{item.percent} <span className="text-slate-400 text-[10px]">({item.votes})</span>
                            </span>
                          </div>
                          <div className="h-2.5 rounded-full bg-slate-950 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-700 ${
                                isWinner
                                  ? 'bg-gradient-to-r from-amber-400 to-yellow-300'
                                  : 'bg-gradient-to-r from-indigo-500 to-purple-400'
                              }`}
                              style={{ width: `${Math.max(item.percent, item.votes > 0 ? 6 : 0)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                </div>

                {isHost ? (
                  <button
                    type="button"
                    onClick={advanceOfficePhase}
                    className="shrink-0 w-full py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 font-heading font-black text-sm cursor-pointer active:scale-95"
                  >
                    {session.topicIndex + 1 < session.totalTopics
                      ? 'Sonraki Kategori →'
                      : '🏆 Büyük Final Özetini Göster'}
                  </button>
                ) : (
                  <div className="shrink-0 text-center text-xs text-slate-400 py-2">
                    Sıradaki kategori bekleniyor...
                  </div>
                )}
              </div>
            ) : (
              /* VOTING PHASE */
              <>
                <div className="shrink-0 flex items-center justify-between text-xs font-bold">
                  <span className="px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-200 font-mono">
                    Ödül {session.topicIndex + 1} / {session.totalTopics}
                  </span>
                  <span className="text-amber-300 font-mono">
                    {session.votedCount}/{session.totalPlayers} Oy Verdi
                  </span>
                </div>

                <div className="shrink-0 rounded-2xl bg-gradient-to-br from-purple-950/90 via-slate-900 to-slate-950 border border-purple-400/40 p-3.5 text-center shadow-xl">
                  <div className="text-3xl mb-1">{session.topic?.emoji || '🏆'}</div>
                  <h2 className="font-heading font-black text-base sm:text-xl text-white leading-tight">
                    {session.topic?.title}
                  </h2>
                  <p className="text-[11px] text-purple-200/80 mt-0.5">
                    {session.myVote
                      ? `Oyun: ${session.myVote} ✓ (Sonuç açılana kadar değiştirebilirsin)`
                      : 'Aşağıdan oyunu ver — herkes oy verince yüzdeler açılır!'}
                  </p>
                </div>

                {/* Candidate Vote Grid */}
                <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-2 content-start pr-0.5">
                  {(session.candidates || []).map(cand => {
                    const selected = session.myVote === cand;
                    return (
                      <button
                        key={cand}
                        type="button"
                        onClick={() => submitOfficeAwardVote(cand)}
                        className={`min-h-[48px] px-3 py-2 rounded-2xl border font-heading font-black text-xs sm:text-sm flex items-center justify-between gap-1.5 transition cursor-pointer active:scale-95 ${
                          selected
                            ? 'bg-gradient-to-r from-amber-400 to-yellow-300 border-yellow-200 text-slate-950 shadow-lg'
                            : 'bg-slate-900/90 hover:bg-slate-800 border-white/15 text-white'
                        }`}
                      >
                        <span className="truncate">{cand}</span>
                        {selected && <Check className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                {isHost && (
                  <button
                    type="button"
                    onClick={advanceOfficePhase}
                    className="shrink-0 w-full py-2.5 rounded-2xl bg-gradient-to-r from-fuchsia-500 to-purple-500 text-white font-heading font-black text-xs sm:text-sm shadow-lg cursor-pointer active:scale-95"
                  >
                    📊 Oylamayı Bitir & Yüzdeleri Açıkla
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </main>

      {/* ==================== PERSISTENT ROOM SCOREBOARD & HISTORY MODAL ==================== */}
      {scoresModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-3">
          <div className="w-full max-w-md max-h-[84dvh] rounded-3xl bg-slate-900 border border-amber-400/40 p-4 flex flex-col gap-3 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-400" />
                <h3 className="font-heading font-black text-base text-amber-300">
                  Oda Skorları & Geçmiş
                </h3>
              </div>
              <div className="flex items-center gap-1.5">
                {isHost && (
                  <button
                    type="button"
                    onClick={resetOfficeScores}
                    className="px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-[10px] font-bold text-rose-200 flex items-center gap-1 cursor-pointer"
                    title="Skorları Sıfırla"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Sıfırla</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setScoresModalOpen(false)}
                  className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-0.5">
              {/* Total Leaderboard with Per-Game Breakdown */}
              <div className="space-y-1.5">
                {leaderboard.map((p, idx) => (
                  <div
                    key={p.id}
                    className={`p-2.5 rounded-2xl border flex items-center justify-between gap-2 ${
                      idx === 0 && p.total > 0
                        ? 'bg-amber-400/15 border-amber-400/60'
                        : 'bg-slate-950/70 border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono font-black text-xs text-amber-400 w-6">
                        {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                      </span>
                      <span className="text-lg">{p.avatar}</span>
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-white truncate">{p.name}</div>
                        <div className="text-[10px] text-slate-400 flex items-center gap-2 font-mono">
                          <span>💬{p.who_am_i || 0}</span>
                          <span>🎭{p.who_am_i_photo || 0}</span>
                          <span>🟩{p.wordlairon || 0}</span>
                        </div>
                      </div>
                    </div>
                    <span className="font-mono font-black text-base text-amber-300 shrink-0">
                      {p.total} P
                    </span>
                  </div>
                ))}
              </div>

              {/* Played Mini-Games History (Including Ofisin Enleri Winners!) */}
              {playedHistory.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-white/10">
                  <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <History className="w-3.5 h-3.5" />
                    <span>Bu Odada Oynanan Oyunlar</span>
                  </div>
                  {playedHistory.map(h => (
                    <div key={h.id} className="p-2.5 rounded-2xl bg-slate-950/70 border border-white/10 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-white">
                          {h.icon} {h.title}
                        </span>
                        <span className="font-bold text-amber-300">
                          {h.winnerAvatar} {h.winnerName}
                        </span>
                      </div>
                      {Array.isArray(h.awardsSummary) && h.awardsSummary.length > 0 && (
                        <div className="space-y-0.5 pt-1 border-t border-white/5">
                          {h.awardsSummary.map((aw, ai) => (
                            <div key={ai} className="flex items-center justify-between text-[10px] text-slate-300">
                              <span className="truncate mr-2">{aw.emoji} {aw.title}</span>
                              <span className="font-bold text-amber-300 shrink-0">👑 {aw.winner} (%{aw.percent})</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
