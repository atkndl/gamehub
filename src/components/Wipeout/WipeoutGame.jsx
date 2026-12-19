import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useGame } from '../../context/GameContext';
import { useVoice } from '../../context/VoiceContext';
import {
  WIPEOUT_THEMES,
  WIPEOUT_THEME_IDS,
  WIPEOUT_MAPS,
  WIPEOUT_SKILLS
} from '../../../server/wipeoutLogic';
import WipeoutCanvas from './WipeoutCanvas';
import { wipeoutSfx } from './wipeoutAudio';
import LiveChat from '../Common/LiveChat';
import {
  ArrowLeft,
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  Headphones,
  MessageSquare,
  Shuffle,
  Play,
  Trophy,
  RotateCcw,
  Palette,
  Sparkles,
  Bot,
  Flag,
  Zap
} from 'lucide-react';

function formatRaceTime(ms) {
  const totalSec = Math.max(0, Math.floor((ms || 0) / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function WipeoutGame() {
  const {
    room,
    player,
    wipeoutState,
    wipeoutStateRef,
    wipeoutStaticRef,
    updateWipeoutSetup,
    triggerWipeoutRoulette,
    launchWipeoutRace,
    returnWipeoutToSetup,
    sendWipeoutInput,
    returnToLobby,
    leaveRoom
  } = useGame();

  const { micEnabled, speakerEnabled, toggleMic, toggleSpeaker } = useVoice();
  const isHost = Boolean(player?.isHost);

  const [sfxMuted, setSfxMuted] = useState(false);
  const sfxMutedRef = useRef(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [bannerMsg, setBannerMsg] = useState(null);

  // Roulette ("tık tık tık...") decelerating highlight state!
  const [rouletteHighlightIdx, setRouletteHighlightIdx] = useState(null);
  const rouletteSessionRef = useRef(0);

  // Keyboard & movement input state
  const keysRef = useRef({ w: false, a: false, s: false, d: false });
  const lastCountdownNumRef = useRef(null);

  const phase = wipeoutState?.phase || 'setup';
  const activeThemeId = wipeoutState?.themeId || 'carnival';
  const activeMapId = wipeoutState?.mapId || 'mega_parkur';
  const botCount = wipeoutState?.botCount ?? 4;

  // Trigger decelerating "tık-tık-tık-tık" theme roulette animation synchronized with server!
  useEffect(() => {
    if (phase !== 'roulette' || !wipeoutState?.rouletteTargetTheme) {
      setRouletteHighlightIdx(null);
      return;
    }

    const targetIdx = WIPEOUT_THEME_IDS.indexOf(wipeoutState.rouletteTargetTheme);
    if (targetIdx < 0) return;

    const spinId = ++rouletteSessionRef.current;
    // 18 steps ending strictly on targetIdx: fast ticks -> smooth deceleration -> dramatic final stop!
    const totalSteps = 16 + ((targetIdx + 4 - (16 % 4)) % 4);
    const delays = [];
    for (let i = 0; i < totalSteps; i++) {
      const t = i / Math.max(1, totalSteps - 1);
      // Cubic ease-in delay: 55ms -> 295ms
      delays.push(Math.round(55 + Math.pow(t, 2.3) * 240));
    }

    let step = 0;
    let timerId = null;

    const runStep = () => {
      if (rouletteSessionRef.current !== spinId) return;
      const curIdx = step % WIPEOUT_THEME_IDS.length;
      setRouletteHighlightIdx(curIdx);
      if (!sfxMutedRef.current) {
        if (step === totalSteps - 1) {
          wipeoutSfx.playRouletteWin();
        } else {
          wipeoutSfx.playRouletteTick(0.92 + (step / totalSteps) * 0.35);
        }
      }
      step += 1;
      if (step < totalSteps) {
        timerId = setTimeout(runStep, delays[step - 1]);
      }
    };

    runStep();
    return () => {
      if (timerId) clearTimeout(timerId);
    };
  }, [phase, wipeoutState?.rouletteTargetTheme, wipeoutState?.rouletteStartedAt]);

  // Countdown beep SFX (3... 2... 1...)
  useEffect(() => {
    if (phase !== 'countdown') {
      lastCountdownNumRef.current = null;
      return;
    }
    const num = Math.max(1, Math.ceil((wipeoutState?.countdownRemainingMs || 0) / 1000));
    if (num !== lastCountdownNumRef.current) {
      lastCountdownNumRef.current = num;
      if (!sfxMutedRef.current) wipeoutSfx.playCountdownBeep(false);
    }
  }, [phase, wipeoutState?.countdownRemainingMs]);

  // Live Event Banner Toasts
  useEffect(() => {
    const onEvts = (e) => {
      const evts = e.detail;
      if (!Array.isArray(evts)) return;
      const myId = player?.id;
      evts.forEach(evt => {
        if (evt.type === 'checkpoint' && evt.playerId === myId) {
          setBannerMsg(`🏁 Checkpoint ${evt.cpIndex} Geçildi!`);
        } else if (evt.type === 'skill_pickup' && evt.playerId === myId) {
          const sk = WIPEOUT_SKILLS[evt.skill];
          if (sk) setBannerMsg(`${sk.icon} ${sk.name} Aldın! [E] veya [SHIFT] ile kullan!`);
        } else if (evt.type === 'skill_freeze' && evt.targetId === myId) {
          setBannerMsg('❄️ DONDURULDUN! Rakiplerinden biri buz attı!');
        } else if (evt.type === 'skill_freeze' && evt.playerId === myId && evt.targetName) {
          setBannerMsg(`❄️ ${evt.targetName} donduruldu!`);
        } else if (evt.type === 'banana_slip' && evt.playerId === myId) {
          setBannerMsg('🍌 Muz kabuğuna bastın!');
        } else if (evt.type === 'player_finish' && evt.place === 1) {
          setBannerMsg(`🏆 ${evt.avatar || ''} ${evt.playerName} BİTİŞE ULAŞTI!`);
        }
      });
    };
    window.addEventListener('wipeout3d_events', onEvts);
    return () => window.removeEventListener('wipeout3d_events', onEvts);
  }, [player?.id]);

  useEffect(() => {
    if (!bannerMsg) return;
    const t = setTimeout(() => setBannerMsg(null), 2400);
    return () => clearTimeout(t);
  }, [bannerMsg]);

  const emitMove = useCallback((extra = {}) => {
    const k = keysRef.current;
    let mx = 0;
    let mz = 0;
    if (k.w) mz -= 1;
    if (k.s) mz += 1;
    if (k.a) mx -= 1;
    if (k.d) mx += 1;
    sendWipeoutInput({ movement: { x: mx, z: mz }, ...extra });
  }, [sendWipeoutInput]);

  // Keyboard Controls (WASD / Arrows + Space Jump + E/F/Shift Skill!)
  useEffect(() => {
    const isTyping = () => {
      const el = document.activeElement;
      return el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA');
    };

    const onKeyDown = (e) => {
      if (isTyping()) return;
      const code = e.code;
      let changed = false;
      if (code === 'KeyW' || code === 'ArrowUp') { if (!keysRef.current.w) changed = true; keysRef.current.w = true; }
      if (code === 'KeyS' || code === 'ArrowDown') { if (!keysRef.current.s) changed = true; keysRef.current.s = true; }
      if (code === 'KeyA' || code === 'ArrowLeft') { if (!keysRef.current.a) changed = true; keysRef.current.a = true; }
      if (code === 'KeyD' || code === 'ArrowRight') { if (!keysRef.current.d) changed = true; keysRef.current.d = true; }

      if (code === 'Space') {
        e.preventDefault();
        emitMove({ jump: true });
        return;
      }
      if (code === 'KeyE' || code === 'KeyF' || code === 'ShiftLeft' || code === 'ShiftRight') {
        e.preventDefault();
        emitMove({ action: 'use_skill' });
        return;
      }
      if (changed) emitMove();
    };

    const onKeyUp = (e) => {
      const code = e.code;
      let changed = false;
      if (code === 'KeyW' || code === 'ArrowUp') { if (keysRef.current.w) changed = true; keysRef.current.w = false; }
      if (code === 'KeyS' || code === 'ArrowDown') { if (keysRef.current.s) changed = true; keysRef.current.s = false; }
      if (code === 'KeyA' || code === 'ArrowLeft') { if (keysRef.current.a) changed = true; keysRef.current.a = false; }
      if (code === 'KeyD' || code === 'ArrowRight') { if (keysRef.current.d) changed = true; keysRef.current.d = false; }
      if (changed) emitMove();
    };

    const onBlur = () => {
      keysRef.current = { w: false, a: false, s: false, d: false };
      sendWipeoutInput({ movement: { x: 0, z: 0 } });
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [emitMove, sendWipeoutInput]);

  // Continuous movement heartbeat while racing
  useEffect(() => {
    if (phase !== 'racing') return;
    const iv = setInterval(() => emitMove(), 65);
    return () => clearInterval(iv);
  }, [phase, emitMove]);

  if (!room) return null;

  const players = wipeoutState?.players || [];
  const myRunner = players.find(p => p.id === player?.id);
  const mySkill = myRunner?.skill ? WIPEOUT_SKILLS[myRunner.skill] : null;

  // Compute live rank
  const sortedLive = [...players].sort((a, b) => {
    if (a.finished && b.finished) return a.finishOrder - b.finishOrder;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return a.z - b.z;
  });
  const myRank = Math.max(1, sortedLive.findIndex(p => p.id === player?.id) + 1);
  const previewTheme = rouletteHighlightIdx !== null ? WIPEOUT_THEME_IDS[rouletteHighlightIdx] : null;

  const handleLeave = () => {
    if (isHost) returnToLobby();
    else leaveRoom();
  };

  return (
    <div className="fixed inset-0 w-screen h-screen overflow-hidden select-none bg-slate-950 z-10">
      {/* Live 3D Wipeout Arena */}
      <WipeoutCanvas
        stateRef={wipeoutStateRef}
        staticRef={wipeoutStaticRef}
        myPlayerId={player?.id}
        themeId={activeThemeId}
        previewThemeId={previewTheme}
        sfxMutedRef={sfxMutedRef}
      />

      {/* TOP-LEFT COMPACT CONTROLS BAR (No backdrop-blur over WebGL for fast Safari!) */}
      <div className="fixed top-3 left-3 z-30 flex items-center gap-1.5 flex-wrap">
        <button
          onClick={handleLeave}
          className="px-3 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-white border border-white/15 font-bold text-xs flex items-center gap-1.5 shadow-lg cursor-pointer transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Lobiye Dön</span>
        </button>

        {isHost && (phase === 'racing' || phase === 'countdown') && (
          <button
            onClick={() => returnWipeoutToSetup()}
            className="px-3 py-1.5 rounded-xl bg-indigo-600/95 hover:bg-indigo-500 text-white border border-indigo-300/40 font-bold text-xs flex items-center gap-1.5 shadow-lg cursor-pointer transition"
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Tema / Parkur</span>
          </button>
        )}

        <button
          onClick={() => setChatOpen(v => !v)}
          className="px-2.5 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-white border border-white/15 font-bold text-xs flex items-center gap-1 shadow-lg cursor-pointer transition"
        >
          <MessageSquare className="w-3.5 h-3.5 text-cyan-400" />
          <span className="hidden sm:inline">Sohbet</span>
        </button>

        <button
          onClick={toggleMic}
          title={micEnabled ? 'Mikrofonu Kapat' : 'Mikrofonu Aç'}
          className={`p-1.5 rounded-xl border shadow-lg cursor-pointer transition ${
            micEnabled ? 'bg-emerald-600 text-white border-emerald-400/50' : 'bg-slate-900/90 text-slate-300 border-white/15'
          }`}
        >
          {micEnabled ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
        </button>

        <button
          onClick={toggleSpeaker}
          title={speakerEnabled ? 'Hoparlörü Kapat' : 'Hoparlörü Aç'}
          className={`p-1.5 rounded-xl border shadow-lg cursor-pointer transition ${
            speakerEnabled ? 'bg-sky-600 text-white border-sky-400/50' : 'bg-slate-900/90 text-slate-400 border-white/15'
          }`}
        >
          <Headphones className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => {
            const next = !sfxMuted;
            setSfxMuted(next);
            sfxMutedRef.current = next;
            wipeoutSfx.muted = next;
          }}
          title="Oyun Sesleri"
          className="p-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-amber-300 border border-white/15 shadow-lg cursor-pointer transition"
        >
          {sfxMuted ? <VolumeX className="w-3.5 h-3.5 text-slate-400" /> : <Volume2 className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* LIVE CHAT DRAWER */}
      {chatOpen && (
        <div className="fixed left-3 top-14 z-40 w-72 h-80 shadow-2xl rounded-2xl overflow-hidden">
          <LiveChat />
        </div>
      )}

      {/* ==================== IN-GAME SETUP & THEME ROULETTE UI ==================== */}
      {(phase === 'setup' || phase === 'roulette') && (
        <div className="fixed inset-0 z-20 flex items-center justify-center p-4 pointer-events-none">
          <div className="w-full max-w-2xl bg-slate-950/90 border border-white/15 rounded-3xl p-5 sm:p-6 text-white shadow-2xl pointer-events-auto max-h-[88vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-pink-500 via-amber-400 to-cyan-400 flex items-center justify-center text-2xl shadow-lg">
                  🎢
                </div>
                <div>
                  <h1 className="font-heading font-black text-xl sm:text-2xl tracking-tight leading-tight">
                    Wipeout 3D
                  </h1>
                  <p className="text-xs text-slate-300">
                    Parkuru & 4 temadan birini seç — düşsen de checkpoint'ten devam et, ilk bitişe ulaş!
                  </p>
                </div>
              </div>
              <div className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold text-cyan-300 shrink-0">
                {WIPEOUT_THEMES[previewTheme || activeThemeId]?.icon} {WIPEOUT_THEMES[previewTheme || activeThemeId]?.name}
              </div>
            </div>

            {/* 1. Parkur (Map) Seçimi */}
            <div className="mb-4">
              <div className="text-[11px] font-black uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                <Flag className="w-3.5 h-3.5 text-amber-400" />
                <span>Parkur Seçimi:</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {Object.values(WIPEOUT_MAPS).map(m => {
                  const selected = activeMapId === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={!isHost || phase === 'roulette'}
                      onClick={() => updateWipeoutSetup({ mapId: m.id })}
                      className={`p-3 rounded-2xl border-2 text-left transition cursor-pointer ${
                        selected
                          ? 'border-amber-400 bg-amber-500/15 shadow-md'
                          : 'border-white/10 bg-white/5 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-heading font-black text-sm text-white flex items-center gap-1.5">
                          <span>{m.icon}</span>
                          <span>{m.name}</span>
                        </span>
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                          AKTİF
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-snug">{m.description}</p>
                    </button>
                  );
                })}

                <div className="p-3 rounded-2xl border-2 border-dashed border-white/15 bg-white/3 flex flex-col justify-center items-center text-center opacity-70">
                  <span className="text-lg mb-0.5">🚧</span>
                  <span className="font-heading font-bold text-xs text-slate-300">Yeni Parkurlar Yakında!</span>
                  <span className="text-[10px] text-slate-400">Harita 2 & 3 buraya eklenecek</span>
                </div>
              </div>
            </div>

            {/* 2. 4 Tema + Rastgele Çark Modu */}
            <div className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-pink-400" />
                  <span>Görsel Tema (4 Stil):</span>
                </span>
                {isHost && (
                  <button
                    type="button"
                    disabled={phase === 'roulette'}
                    onClick={() => triggerWipeoutRoulette(false)}
                    className="px-3 py-1 rounded-xl bg-gradient-to-r from-fuchsia-600 to-amber-500 hover:from-fuchsia-500 hover:to-amber-400 text-white font-black text-[11px] flex items-center gap-1.5 shadow-md cursor-pointer transition disabled:opacity-50"
                  >
                    <Shuffle className={`w-3.5 h-3.5 ${phase === 'roulette' ? 'animate-spin' : ''}`} />
                    <span>{phase === 'roulette' ? 'Seçiliyor...' : '🎲 Rastgele Çevir'}</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {WIPEOUT_THEME_IDS.map((tId, idx) => {
                  const th = WIPEOUT_THEMES[tId];
                  const isRouletteHit = phase === 'roulette' && rouletteHighlightIdx === idx;
                  const isSelected = phase !== 'roulette' && activeThemeId === tId;
                  return (
                    <button
                      key={tId}
                      type="button"
                      disabled={!isHost || phase === 'roulette'}
                      onClick={() => updateWipeoutSetup({ themeId: tId })}
                      className={`relative p-2.5 rounded-2xl border-2 text-left transition-all cursor-pointer overflow-hidden ${
                        isRouletteHit
                          ? 'border-yellow-300 bg-yellow-400/25 scale-105 shadow-xl ring-2 ring-yellow-300'
                          : isSelected
                          ? 'border-cyan-400 bg-cyan-500/20 shadow-lg'
                          : 'border-white/10 bg-white/5 hover:border-white/25'
                      }`}
                    >
                      <div className={`w-full h-2 rounded-full bg-gradient-to-r ${th.bgClass} mb-2`} />
                      <div className="text-xl mb-0.5">{th.icon}</div>
                      <div className="font-heading font-black text-xs text-white leading-tight">{th.name}</div>
                      <div className="text-[10px] text-slate-300 leading-tight mt-0.5 line-clamp-2">{th.subtitle}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Bot Yarışçılar + Başlat Butonları */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 border-t border-white/10">
              <div className="flex items-center gap-1.5">
                <Bot className="w-4 h-4 text-cyan-400 shrink-0" />
                <span className="text-xs font-bold text-slate-300 mr-1">Botlar:</span>
                {[0, 4, 8].map(cnt => (
                  <button
                    key={cnt}
                    type="button"
                    disabled={!isHost || phase === 'roulette'}
                    onClick={() => updateWipeoutSetup({ botCount: cnt })}
                    className={`px-2.5 py-1 rounded-xl text-xs font-black border transition cursor-pointer ${
                      botCount === cnt
                        ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                        : 'bg-white/5 text-slate-300 border-white/15 hover:bg-white/10'
                    }`}
                  >
                    {cnt === 0 ? 'Yok' : `${cnt} Bot`}
                  </button>
                ))}
              </div>

              {isHost ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={phase === 'roulette'}
                    onClick={() => triggerWipeoutRoulette(true)}
                    className="px-3.5 py-2.5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-heading font-black text-xs flex items-center justify-center gap-1.5 shadow-lg cursor-pointer transition disabled:opacity-50"
                  >
                    <Shuffle className="w-4 h-4" />
                    <span>Rastgele Başlat</span>
                  </button>
                  <button
                    type="button"
                    disabled={phase === 'roulette'}
                    onClick={() => launchWipeoutRace()}
                    className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-heading font-black text-sm flex items-center justify-center gap-1.5 shadow-xl cursor-pointer transition active:scale-95 disabled:opacity-50"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Yarışı Başlat!</span>
                  </button>
                </div>
              ) : (
                <div className="text-xs font-bold text-amber-300 bg-amber-500/10 border border-amber-400/30 px-3 py-2 rounded-xl text-center">
                  Oda sahibi parkur & temayı seçiyor...
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== 3 - 2 - 1 COUNTDOWN OVERLAY ==================== */}
      {phase === 'countdown' && (
        <div className="fixed inset-0 z-25 flex flex-col items-center justify-center pointer-events-none">
          <div className="px-6 py-2 rounded-full bg-slate-950/85 border border-white/20 text-cyan-300 font-black text-xs tracking-widest uppercase mb-3">
            {WIPEOUT_THEMES[activeThemeId]?.icon} {WIPEOUT_THEMES[activeThemeId]?.name} • {WIPEOUT_MAPS[activeMapId]?.name}
          </div>
          <div className="font-heading font-black text-8xl sm:text-9xl text-amber-300 drop-shadow-[0_8px_24px_rgba(0,0,0,0.85)] animate-bounce">
            {Math.max(1, Math.ceil((wipeoutState?.countdownRemainingMs || 0) / 1000))}
          </div>
          <div className="mt-2 px-4 py-1.5 rounded-xl bg-slate-950/85 text-white font-bold text-xs">
            WASD: Koş • SPACE: Zıpla • E / SHIFT: Yetenek
          </div>
        </div>
      )}

      {/* ==================== LIVE RACING HUD ==================== */}
      {phase === 'racing' && (
        <>
          {/* Top-Center Progress & Rank Pill */}
          <div className="fixed top-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex flex-col items-center gap-1.5">
            <div className="px-4 py-2 rounded-2xl bg-slate-950/88 border border-white/20 text-white shadow-xl flex items-center gap-3">
              <div className="flex items-center gap-1 font-heading font-black text-sm text-amber-300">
                <Trophy className="w-4 h-4" />
                <span>{myRank}. / {players.length}</span>
              </div>
              <div className="w-28 sm:w-44 h-2.5 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 via-emerald-400 to-amber-300 transition-all duration-150"
                  style={{ width: `${myRunner?.progress || 0}%` }}
                />
              </div>
              <span className="font-black text-xs text-cyan-300 tabular-nums w-9 text-right">
                %{myRunner?.progress || 0}
              </span>
              <span className="text-white/25">|</span>
              <span className="font-black text-xs text-slate-200 tabular-nums">
                ⏱ {formatRaceTime(wipeoutState?.raceElapsedMs)}
              </span>
              <span className="hidden sm:inline text-xs font-bold text-emerald-300">
                CP {myRunner?.checkpointIndex || 0}/4
              </span>
            </div>

            {wipeoutState?.finishGraceMs > 0 && (
              <div className="px-3.5 py-1 rounded-full bg-amber-500 text-slate-950 font-black text-xs shadow-lg">
                🏁 {wipeoutState.winner?.name} bitirdi! Kalan süre: {Math.ceil(wipeoutState.finishGraceMs / 1000)} sn
              </div>
            )}
          </div>

          {/* Live Event Notification Pill */}
          {bannerMsg && (
            <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
              <div className="px-4 py-2 rounded-2xl bg-slate-950/92 border border-amber-400/60 text-white font-heading font-black text-xs sm:text-sm shadow-2xl">
                {bannerMsg}
              </div>
            </div>
          )}

          {/* Bottom-Center Skill Slot & Controls Hint */}
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2">
            {mySkill ? (
              <button
                type="button"
                onClick={() => emitMove({ action: 'use_skill' })}
                className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:brightness-110 text-white border-2 border-white shadow-2xl flex items-center gap-3 cursor-pointer active:scale-95 transition animate-bounce"
              >
                <span className="text-2xl">{mySkill.icon}</span>
                <div className="text-left">
                  <div className="font-heading font-black text-sm leading-tight flex items-center gap-1.5">
                    <span>{mySkill.name}</span>
                    <span className="px-1.5 py-0.5 rounded bg-black/30 text-[10px]">[E / SHIFT]</span>
                  </div>
                  <div className="text-[11px] font-bold text-amber-100">{mySkill.desc}</div>
                </div>
              </button>
            ) : (
              <div className="px-3.5 py-1.5 rounded-xl bg-slate-950/82 border border-white/15 text-slate-300 text-[11px] font-bold flex items-center gap-2 pointer-events-none">
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                <span>Sarı <strong className="text-amber-300">?</strong> kutularından rakip sataşma yeteneği topla!</span>
              </div>
            )}

            <div className="px-3.5 py-1 rounded-xl bg-slate-950/78 border border-white/10 text-[11px] font-bold text-slate-300 pointer-events-none">
              WASD: Koş • SPACE: Zıpla • E / SHIFT: Yetenek • Düşersen Checkpoint'ten Devam!
            </div>
          </div>

          {/* Mobile Quick Jump & Skill Buttons */}
          <div className="fixed bottom-5 right-4 z-30 flex sm:hidden flex-col gap-2">
            {mySkill && (
              <button
                type="button"
                onClick={() => emitMove({ action: 'use_skill' })}
                className="w-14 h-14 rounded-2xl bg-orange-500 text-white font-black text-xl shadow-xl border-2 border-white flex items-center justify-center"
              >
                {mySkill.icon}
              </button>
            )}
            <button
              type="button"
              onTouchStart={(e) => { e.preventDefault(); emitMove({ jump: true }); }}
              onClick={() => emitMove({ jump: true })}
              className="w-16 h-16 rounded-full bg-cyan-500 text-slate-950 font-black text-xs shadow-xl border-2 border-white flex items-center justify-center"
            >
              ZIPLA
            </button>
          </div>
        </>
      )}

      {/* ==================== FINISH PODIUM OVERLAY ==================== */}
      {phase === 'finished' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/60">
          <div className="w-full max-w-lg bg-slate-950/95 border border-white/20 rounded-3xl p-6 text-white shadow-2xl max-h-[88vh] overflow-y-auto">
            <div className="text-center mb-4">
              <div className="text-4xl mb-1">🏆</div>
              <h2 className="font-heading font-black text-2xl text-amber-300">
                Yarış Tamamlandı!
              </h2>
              {wipeoutState?.standings?.[0] && (
                <p className="text-sm font-bold text-slate-200 mt-0.5">
                  Şampiyon: {wipeoutState.standings[0].avatar} {wipeoutState.standings[0].name}
                </p>
              )}
            </div>

            <div className="space-y-1.5 mb-5">
              {(wipeoutState?.standings || []).map((row, i) => (
                <div
                  key={row.id}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl border ${
                    row.id === player?.id
                      ? 'bg-cyan-500/20 border-cyan-400'
                      : i === 0
                      ? 'bg-amber-500/15 border-amber-400/50'
                      : 'bg-white/5 border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-heading font-black text-sm w-6 text-center text-amber-300">
                      {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${row.rank}.`}
                    </span>
                    <span className="text-base">{row.avatar}</span>
                    <span className="font-bold text-xs sm:text-sm truncate">{row.name}</span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-bold shrink-0">
                    <span className="text-slate-400">Düşüş: {row.falls}</span>
                    {row.finished ? (
                      <span className="text-emerald-300 tabular-nums">🏁 {formatRaceTime(row.finishTimeMs)}</span>
                    ) : (
                      <span className="text-cyan-300 tabular-nums">%{row.progress}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {isHost ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  onClick={() => launchWipeoutRace()}
                  className="py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-heading font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Tekrar Yarış</span>
                </button>
                <button
                  onClick={() => triggerWipeoutRoulette(true)}
                  className="py-2.5 px-3 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-heading font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>Rastgele Tema</span>
                </button>
                <button
                  onClick={() => returnWipeoutToSetup()}
                  className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-heading font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <Palette className="w-3.5 h-3.5" />
                  <span>Tema Seç</span>
                </button>
              </div>
            ) : (
              <p className="text-center text-xs text-slate-400 font-bold">
                Oda sahibinin yeni yarışı başlatması bekleniyor...
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
