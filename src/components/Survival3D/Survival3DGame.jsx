import React, { useEffect, useCallback, useRef, useState } from 'react';
import { useGame } from '../../context/GameContext';
import { useVoice } from '../../context/VoiceContext';
import Survival3DCanvas from './Survival3DCanvas';
import SurvivalHUD from '../Survival/SurvivalHUD';
import SurvivalMobileControls from '../Survival/SurvivalMobileControls';
import SurvivalGameOverModal from '../Survival/SurvivalGameOverModal';
import LiveChat from '../Common/LiveChat';
import { SURVIVAL_EMOTES, SURVIVAL_THEMES, SURVIVAL_THEME_IDS } from '../../../server/survivalLogic';
import { survival3DSfx } from './soundEffects';
import {
  MessageCircle, X, Mic, MicOff, Volume2, VolumeX,
  Music, Eye, Sparkles, Bike, Trophy, AlertTriangle, Shuffle, Play
} from 'lucide-react';

export default function Survival3DGame() {
  const {
    room,
    player,
    survivalState,
    survivalStateRef,
    survivalGameOverData,
    sendSurvivalInput,
    setSurvivalTheme,
    triggerSurvivalThemeRoulette,
    launchSurvivalMatch,
    returnToLobby,
    leaveRoom
  } = useGame();

  const {
    micEnabled,
    speakerEnabled,
    isSelfSpeaking,
    toggleMic,
    toggleSpeaker
  } = useVoice();

  const [killfeed, setKillfeed] = useState([]);
  const [eventBanner, setEventBanner] = useState(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [emoteMenuOpen, setEmoteMenuOpen] = useState(false);
  const [sfxMuted, setSfxMuted] = useState(false);
  const [spectatorTargetName, setSpectatorTargetName] = useState(null);
  const [rouletteHighlightIdx, setRouletteHighlightIdx] = useState(null);
  const rouletteSessionRef = useRef(0);
  const [quality, setQuality] = useState(() => {
    const isSaf = typeof navigator !== 'undefined' && /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);
    return isSaf ? 'performance' : 'balanced';
  });

  const cycleQuality = useCallback(() => {
    setQuality(prev => (prev === 'performance' ? 'balanced' : prev === 'balanced' ? 'high' : 'performance'));
  }, []);

  const sfxMutedRef = useRef(false);
  sfxMutedRef.current = sfxMuted;
  const spectatorFollowIdRef = useRef(null);

  // Local movement vector & boost state
  const keysDownRef = useRef({ w: false, a: false, s: false, d: false, shift: false });
  const mobileMoveRef = useRef({ x: 0, y: 0 });
  const aimAngleRef = useRef(0);
  const isShootingRef = useRef(false);
  const lastSentRef = useRef({ mx: 0, my: 0, angle: 0, isShooting: false, isBoosting: false, time: 0 });

  const isHost = Boolean(player?.isHost);
  const survivalPhase = survivalState?.phase || 'playing';
  const activeThemeId = survivalState?.themeId || 'forest';
  const isThemeSelecting = survivalPhase === 'theme_select' || survivalPhase === 'roulette';
  const previewThemeId = rouletteHighlightIdx !== null ? SURVIVAL_THEME_IDS[rouletteHighlightIdx] : null;

  // Synchronized "tık-tık-tık..." decelerating theme roulette animation!
  useEffect(() => {
    if (survivalPhase !== 'roulette' || !survivalState?.rouletteTargetTheme) {
      setRouletteHighlightIdx(null);
      return;
    }
    const targetIdx = SURVIVAL_THEME_IDS.indexOf(survivalState.rouletteTargetTheme);
    if (targetIdx < 0) return;

    const spinId = ++rouletteSessionRef.current;
    const totalSteps = 16 + ((targetIdx + 4 - (16 % 4)) % 4);
    const delays = [];
    for (let i = 0; i < totalSteps; i++) {
      const t = i / Math.max(1, totalSteps - 1);
      delays.push(Math.round(55 + Math.pow(t, 2.3) * 240));
    }

    let step = 0;
    let timerId = null;
    const runStep = () => {
      if (rouletteSessionRef.current !== spinId) return;
      const curIdx = step % SURVIVAL_THEME_IDS.length;
      setRouletteHighlightIdx(curIdx);
      if (!sfxMutedRef.current) {
        survival3DSfx.setMuted(false);
        if (step === totalSteps - 1) survival3DSfx.playRouletteWin();
        else survival3DSfx.playRouletteTick(0.92 + (step / totalSteps) * 0.35);
      }
      step += 1;
      if (step < totalSteps) timerId = setTimeout(runStep, delays[step - 1]);
    };
    runStep();
    return () => { if (timerId) clearTimeout(timerId); };
  }, [survivalPhase, survivalState?.rouletteTargetTheme, survivalState?.rouletteStartedAt]);

  // Listen to live server events for Killfeed & Airdrop/Bombardment banners
  useEffect(() => {
    let bannerTimer = null;
    const onEvents = (e) => {
      const evts = e?.detail;
      if (!Array.isArray(evts)) return;
      evts.forEach(evt => {
        if (evt.type === 'kill') {
          setKillfeed(prev => [...prev.slice(-4), { killerName: evt.killerName, victimName: evt.victimName, at: Date.now() }]);
        } else if (evt.type === 'airdrop_incoming') {
          setEventBanner({ text: '📦 HAVA İKMALİ (AIRDROP) İNİYOR! 3D Radar\'daki altın işareti takip et!', tone: 'gold' });
          clearTimeout(bannerTimer);
          bannerTimer = setTimeout(() => setEventBanner(null), 5000);
        } else if (evt.type === 'bombardment_warn') {
          setEventBanner({ text: '💣 BOMBARDIMAN UYARISI! Kırmızı çemberden çık veya binaya sığın!', tone: 'red' });
          clearTimeout(bannerTimer);
          bannerTimer = setTimeout(() => setEventBanner(null), 5200);
        }
      });
    };
    window.addEventListener('survival3d_events', onEvents);
    return () => {
      window.removeEventListener('survival3d_events', onEvents);
      clearTimeout(bannerTimer);
    };
  }, []);

  const sendInputWithAction = useCallback((actionData = null, force = false) => {
    const keys = keysDownRef.current;
    let mx = 0;
    let my = 0;
    if (keys.w) my -= 1;
    if (keys.s) my += 1;
    if (keys.a) mx -= 1;
    if (keys.d) mx += 1;

    if (mx === 0 && my === 0 && mobileMoveRef.current) {
      mx = mobileMoveRef.current.x || 0;
      my = mobileMoveRef.current.y || 0;
    }

    const isBoosting = Boolean(keys.shift);
    const now = Date.now();
    const last = lastSentRef.current;
    const angleDiff = Math.abs(aimAngleRef.current - last.angle);
    const changed =
      force ||
      Boolean(actionData) ||
      mx !== last.mx ||
      my !== last.my ||
      isShootingRef.current !== last.isShooting ||
      isBoosting !== last.isBoosting ||
      angleDiff > 0.015 ||
      (now - last.time >= 250);

    if (!changed) return;

    lastSentRef.current = {
      mx,
      my,
      angle: aimAngleRef.current,
      isShooting: isShootingRef.current,
      isBoosting,
      time: now
    };

    const payload = {
      movement: { x: mx, y: my },
      angle: Math.round(aimAngleRef.current * 1000) / 1000,
      isShooting: isShootingRef.current,
      isBoosting
    };

    if (actionData) Object.assign(payload, actionData);
    sendSurvivalInput(payload);
  }, [sendSurvivalInput]);

  const syncInput = useCallback((force = false) => {
    sendInputWithAction(null, force);
  }, [sendInputWithAction]);

  const cycleSpectatorTarget = useCallback(() => {
    const st = survivalStateRef?.current;
    const alive = (st?.players || []).filter(p => p.isAlive);
    if (alive.length === 0) return;
    const curIdx = alive.findIndex(p => p.id === spectatorFollowIdRef.current);
    const next = alive[(curIdx + 1) % alive.length];
    spectatorFollowIdRef.current = next.id;
    setSpectatorTargetName(`${next.avatar || ''} ${next.name}`);
  }, [survivalStateRef]);

  const handleSpectatorFreeRoam = useCallback(() => {
    spectatorFollowIdRef.current = null;
    setSpectatorTargetName(null);
  }, []);

  const triggerEmote = useCallback((emoteId) => {
    sendInputWithAction({ action: 'emote', emoteId }, true);
    setEmoteMenuOpen(false);
  }, [sendInputWithAction]);

  // Keyboard controls
  const handleKeyDown = useCallback((e) => {
    if (['INPUT', 'TEXTAREA'].includes(e.target?.tagName)) return;
    const code = e.code || '';
    const key = (e.key || '').toLowerCase();

    if (code === 'ShiftLeft' || code === 'ShiftRight') {
      if (!keysDownRef.current.shift) {
        keysDownRef.current.shift = true;
        syncInput(true);
      }
      return;
    }

    if (e.repeat) {
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
        e.preventDefault();
      }
      return;
    }

    const isW = code === 'KeyW' || code === 'ArrowUp' || key === 'w' || key === 'arrowup';
    const isS = code === 'KeyS' || code === 'ArrowDown' || key === 's' || key === 'arrowdown';
    const isA = code === 'KeyA' || code === 'ArrowLeft' || key === 'a' || key === 'arrowleft';
    const isD = code === 'KeyD' || code === 'ArrowRight' || key === 'd' || key === 'arrowright';

    if (isW || isS || isA || isD) {
      e.preventDefault();
      if (isW) keysDownRef.current.w = true;
      if (isS) keysDownRef.current.s = true;
      if (isA) keysDownRef.current.a = true;
      if (isD) keysDownRef.current.d = true;
      syncInput(true);
      return;
    }

    const liveState = survivalStateRef?.current;
    const myP = liveState?.players?.find(p => p.id === player?.id);

    // Spectator shortcuts when dead
    if (myP && !myP.isAlive) {
      if (code === 'Tab') {
        e.preventDefault();
        cycleSpectatorTarget();
      } else if (code === 'Space') {
        e.preventDefault();
        handleSpectatorFreeRoam();
      }
      return;
    }

    if (code === 'Digit1' || code === 'Numpad1' || key === '1') {
      e.preventDefault();
      sendInputWithAction({ action: 'switch_slot', slot: 'primary' });
    } else if (code === 'Digit2' || code === 'Numpad2' || key === '2') {
      e.preventDefault();
      sendInputWithAction({ action: 'switch_slot', slot: 'secondary' });
    } else if (code === 'Digit3' || code === 'Numpad3' || key === '3') {
      e.preventDefault();
      sendInputWithAction({ action: 'switch_slot', slot: 'melee' });
    } else if (code === 'KeyG' || key === 'g') {
      e.preventDefault();
      sendInputWithAction({ action: 'switch_slot', slot: myP?.activeSlot === 'grenade' ? 'primary' : 'grenade' });
    } else if (code === 'KeyQ' || key === 'q') {
      e.preventDefault();
      sendInputWithAction({ action: 'switch_slot', slot: myP?.activeSlot === 'smoke' ? 'primary' : 'smoke' });
    } else if (code === 'KeyX' || key === 'x') {
      e.preventDefault();
      sendInputWithAction({ action: 'switch_slot', slot: myP?.activeSlot === 'impulse' ? 'primary' : 'impulse' });
    } else if (code === 'KeyV' || key === 'v') {
      e.preventDefault();
      sendInputWithAction({ action: 'toggle_scooter' });
    } else if (code === 'KeyB' || key === 'b') {
      e.preventDefault();
      sendInputWithAction({ action: 'scooter_bell' });
    } else if (code === 'KeyT' || key === 't') {
      e.preventDefault();
      setEmoteMenuOpen(prev => !prev);
    } else if (code === 'Space' && myP?.scooterId) {
      e.preventDefault();
      sendInputWithAction({ action: 'toggle_scooter' });
    } else if (code === 'KeyR' || key === 'r') {
      e.preventDefault();
      sendInputWithAction({ action: 'reload' });
    } else if (code === 'KeyF' || code === 'KeyE' || key === 'f' || key === 'e') {
      e.preventDefault();
      sendInputWithAction({ action: 'pickup' });
    } else if (code === 'Digit4' || code === 'Numpad4' || key === '4') {
      e.preventDefault();
      sendInputWithAction({ action: 'use_heal', healType: 'bandage' });
    } else if (code === 'Digit5' || code === 'Numpad5' || key === '5') {
      e.preventDefault();
      sendInputWithAction({ action: 'use_heal', healType: 'medkit' });
    } else if (code === 'Digit6' || code === 'Numpad6' || key === '6') {
      e.preventDefault();
      sendInputWithAction({ action: 'use_heal', healType: 'soda' });
    } else if (code === 'KeyH' || key === 'h') {
      e.preventDefault();
      if (myP) {
        if (myP.hp < 100 && (myP.heals?.medkit || 0) > 0) sendInputWithAction({ action: 'use_heal', healType: 'medkit' });
        else if (myP.hp < 75 && (myP.heals?.bandage || 0) > 0) sendInputWithAction({ action: 'use_heal', healType: 'bandage' });
        else if ((myP.heals?.soda || 0) > 0) sendInputWithAction({ action: 'use_heal', healType: 'soda' });
      }
    }
  }, [sendInputWithAction, syncInput, survivalStateRef, player?.id, cycleSpectatorTarget, handleSpectatorFreeRoam]);

  const handleKeyUp = useCallback((e) => {
    const code = e.code || '';
    const key = (e.key || '').toLowerCase();

    if (code === 'ShiftLeft' || code === 'ShiftRight') {
      keysDownRef.current.shift = false;
      syncInput(true);
      return;
    }

    const isW = code === 'KeyW' || code === 'ArrowUp' || key === 'w' || key === 'arrowup';
    const isS = code === 'KeyS' || code === 'ArrowDown' || key === 's' || key === 'arrowdown';
    const isA = code === 'KeyA' || code === 'ArrowLeft' || key === 'a' || key === 'arrowleft';
    const isD = code === 'KeyD' || code === 'ArrowRight' || key === 'd' || key === 'arrowright';

    if (isW || isS || isA || isD) {
      if (isW) keysDownRef.current.w = false;
      if (isS) keysDownRef.current.s = false;
      if (isA) keysDownRef.current.a = false;
      if (isD) keysDownRef.current.d = false;
      syncInput(true);
    }
  }, [syncInput]);

  useEffect(() => {
    const resetInputs = () => {
      keysDownRef.current = { w: false, a: false, s: false, d: false, shift: false };
      mobileMoveRef.current = { x: 0, y: 0 };
      isShootingRef.current = false;
      syncInput(true);
    };
    const handleVisibility = () => { if (document.hidden) resetInputs(); };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', resetInputs);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', resetInputs);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [handleKeyDown, handleKeyUp, syncInput]);

  useEffect(() => {
    const interval = setInterval(() => syncInput(false), 45);
    return () => clearInterval(interval);
  }, [syncInput]);

  const handleAim = useCallback((angle) => { aimAngleRef.current = angle; }, []);
  const handleShoot = useCallback(() => { isShootingRef.current = true; syncInput(true); }, [syncInput]);
  const handleStopShoot = useCallback(() => { isShootingRef.current = false; syncInput(true); }, [syncInput]);
  const handleMobileMoveChange = useCallback(({ x, y }) => { mobileMoveRef.current = { x, y }; syncInput(true); }, [syncInput]);
  const handleMobileAimChange = useCallback((angle) => { aimAngleRef.current = angle; syncInput(false); }, [syncInput]);
  const handleSwitchSlot = useCallback((slot) => { sendInputWithAction({ action: 'switch_slot', slot }); }, [sendInputWithAction]);
  const handleReload = useCallback(() => { sendInputWithAction({ action: 'reload' }); }, [sendInputWithAction]);
  const handleUseHeal = useCallback((healType) => { sendInputWithAction({ action: 'use_heal', healType }); }, [sendInputWithAction]);
  const handlePickup = useCallback(() => { sendInputWithAction({ action: 'pickup' }); }, [sendInputWithAction]);

  if (!room) return null;

  const myPlayer = survivalState?.players?.find(p => p.id === player?.id);
  const features = survivalState?.features || {};
  const myScooter = myPlayer?.scooterId
    ? survivalState?.scooters?.find(s => s.id === myPlayer.scooterId)
    : null;
  const victoryPhase = survivalState?.victoryPhase;
  const isSpectating = Boolean(myPlayer && !myPlayer.isAlive && !survivalGameOverData && survivalState?.mode === 'battle_royale');

  const handleLeave = () => {
    if (player?.isHost) returnToLobby();
    else leaveRoom();
  };

  return (
    <div className="fixed inset-0 w-screen h-screen overflow-hidden select-none bg-slate-950 z-10">
      {/* Three.js 3D Tactical Arena Engine */}
      <Survival3DCanvas
        stateRef={survivalStateRef}
        myPlayerId={player?.id}
        keysDownRef={keysDownRef}
        mobileMoveRef={mobileMoveRef}
        spectatorFollowIdRef={spectatorFollowIdRef}
        sfxMutedRef={sfxMutedRef}
        quality={quality}
        themeId={activeThemeId}
        previewThemeId={previewThemeId}
        onAim={handleAim}
        onShoot={handleShoot}
        onStopShoot={handleStopShoot}
        onAction={sendInputWithAction}
        onSpectatorFreeRoam={handleSpectatorFreeRoam}
      />

      {/* Main Tactical HUD (hidden cleanly while choosing theme in pre-drop UI!) */}
      {!isThemeSelecting && (
        <SurvivalHUD
          state={survivalState}
          myPlayer={myPlayer}
          onSwitchSlot={handleSwitchSlot}
          onReload={handleReload}
          onUseHeal={handleUseHeal}
          onPickup={handlePickup}
          onLeave={handleLeave}
          killfeed={killfeed}
          hideCenterDeathCard={isSpectating}
        />
      )}

      {/* IN-GAME PRE-DROP THEME PICKER & ROULETTE OVERLAY */}
      {isThemeSelecting && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 pointer-events-none">
          <div className="w-full max-w-2xl bg-slate-950/90 border border-white/15 rounded-3xl p-5 sm:p-6 text-white shadow-2xl pointer-events-auto max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-emerald-500 via-amber-500 to-sky-400 flex items-center justify-center text-2xl shadow-lg">
                  🪂
                </div>
                <div>
                  <h1 className="font-heading font-black text-xl sm:text-2xl tracking-tight leading-tight">
                    Survival 3D — Harita Teması Seç
                  </h1>
                  <p className="text-xs text-slate-300">
                    Savaş alanının atmosferini seç veya çarkı çevir — ardından herkes paraşütle atlayacak!
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLeave}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-slate-200 cursor-pointer shrink-0 transition"
              >
                Lobiye Dön
              </button>
            </div>

            <div className="flex items-center justify-between mb-2.5">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>Savaş Bölgesi Temaları:</span>
              </span>
              {isHost && (
                <button
                  type="button"
                  disabled={survivalPhase === 'roulette'}
                  onClick={() => triggerSurvivalThemeRoulette(false)}
                  className="px-3 py-1 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-white font-black text-[11px] flex items-center gap-1.5 shadow-md cursor-pointer transition disabled:opacity-50"
                >
                  <Shuffle className={`w-3.5 h-3.5 ${survivalPhase === 'roulette' ? 'animate-spin' : ''}`} />
                  <span>{survivalPhase === 'roulette' ? 'Seçiliyor...' : '🎲 Rastgele Çevir'}</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-5">
              {SURVIVAL_THEME_IDS.map((tId, idx) => {
                const th = SURVIVAL_THEMES[tId];
                const isRouletteHit = survivalPhase === 'roulette' && rouletteHighlightIdx === idx;
                const isSelected = survivalPhase !== 'roulette' && activeThemeId === tId;
                return (
                  <button
                    key={tId}
                    type="button"
                    disabled={!isHost || survivalPhase === 'roulette'}
                    onClick={() => setSurvivalTheme(tId)}
                    className={`relative p-3 rounded-2xl border-2 text-left transition-all cursor-pointer overflow-hidden ${
                      isRouletteHit
                        ? 'border-yellow-300 bg-yellow-400/25 scale-105 shadow-xl ring-2 ring-yellow-300'
                        : isSelected
                        ? 'border-cyan-400 bg-cyan-500/20 shadow-lg'
                        : 'border-white/10 bg-white/5 hover:border-white/25'
                    }`}
                  >
                    <div className={`w-full h-2.5 rounded-full bg-gradient-to-r ${th.bgClass} mb-2`} />
                    <div className="text-2xl mb-1">{th.icon}</div>
                    <div className="font-heading font-black text-xs sm:text-sm text-white leading-tight">{th.name}</div>
                    <div className="text-[10px] text-slate-300 leading-tight mt-1">{th.subtitle}</div>
                  </button>
                );
              })}
            </div>

            {isHost ? (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-3 border-t border-white/10">
                <button
                  type="button"
                  disabled={survivalPhase === 'roulette'}
                  onClick={() => triggerSurvivalThemeRoulette(true)}
                  className="px-4 py-2.5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-heading font-black text-xs flex items-center justify-center gap-1.5 shadow-lg cursor-pointer transition disabled:opacity-50"
                >
                  <Shuffle className="w-4 h-4" />
                  <span>Rastgele Tema ile Atla</span>
                </button>
                <button
                  type="button"
                  disabled={survivalPhase === 'roulette'}
                  onClick={() => launchSurvivalMatch()}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-heading font-black text-sm flex items-center justify-center gap-1.5 shadow-xl cursor-pointer transition active:scale-95 disabled:opacity-50"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>🪂 Paraşütle Atla!</span>
                </button>
              </div>
            ) : (
              <div className="text-xs font-bold text-amber-300 bg-amber-500/10 border border-amber-400/30 px-3 py-2.5 rounded-xl text-center">
                Oda sahibi savaş haritasının temasını seçiyor...
              </div>
            )}
          </div>
        </div>
      )}

      {/* VICTORY LAP CELEBRATION BANNER (4.8s Winner Free-Roam before Leaderboard!) */}
      {victoryPhase && !survivalGameOverData && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 pointer-events-none animate-bounce-subtle">
          <div className="px-6 py-3 rounded-3xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 border-2 border-white shadow-2xl shadow-amber-500/50 flex items-center gap-3">
            <Trophy className="w-6 h-6 shrink-0" />
            <div className="text-left">
              <div className="font-heading font-black text-base sm:text-lg leading-tight">
                {victoryPhase.winnerId === player?.id
                  ? '🎉 ŞAMPİYON OLDUN! Zafer Turu!'
                  : `🏆 ŞAMPİYON: ${victoryPhase.winnerAvatar || ''} ${victoryPhase.winnerName}`}
              </div>
              <div className="text-[11px] font-bold opacity-85">
                Sıralama tablosu {Math.max(1, Math.ceil((victoryPhase.remainingMs || 0) / 1000))} sn içinde açılıyor...
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PARACHUTE DROP-IN BANNER (Soft Match Start Descent!) */}
      {!isThemeSelecting && myPlayer?.isParachuting && !victoryPhase && !survivalGameOverData && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
          <div className="px-4 py-2 rounded-2xl bg-sky-600/95 text-white border border-sky-300/80 shadow-xl flex items-center gap-2 font-heading font-black text-xs sm:text-sm tracking-wide">
            <span className="text-base">🪂</span>
            <span>Paraşütle İniş Yapılıyor...</span>
            <span className="text-[11px] font-bold text-sky-100 hidden sm:inline">• WASD ile hafif yön ver</span>
          </div>
        </div>
      )}

      {/* AIRDROP / BOMBARDMENT LIVE EVENT BANNER */}
      {eventBanner && !victoryPhase && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
          <div className={`px-5 py-2 rounded-2xl border-2 text-xs sm:text-sm font-black shadow-2xl flex items-center gap-2 ${
            eventBanner.tone === 'red'
              ? 'bg-red-600/95 border-red-300 text-white animate-pulse'
              : 'bg-amber-500/95 border-yellow-200 text-slate-950'
          }`}>
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{eventBanner.text}</span>
          </div>
        </div>
      )}

      {/* FREE-ROAM SPECTATOR CONTROL BAR (No backdrop-blur over WebGL -> cool GPU!) */}
      {isSpectating && !victoryPhase && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 pointer-events-auto flex items-center gap-2 px-4 py-2 rounded-2xl bg-slate-900/95 border border-cyan-400/50 text-white shadow-2xl">
          <Eye className="w-4 h-4 text-cyan-400 shrink-0" />
          <div className="text-xs font-bold">
            <span className="text-cyan-300">İZLEYİCİ MODU:</span>{' '}
            <span>{spectatorTargetName ? `Takip: ${spectatorTargetName}` : 'Serbest Gezinme (WASD + Scroll)'}</span>
          </div>
          <button
            type="button"
            onClick={cycleSpectatorTarget}
            className="ml-2 px-2.5 py-1 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/50 text-[11px] font-black text-cyan-200 cursor-pointer transition"
          >
            [Tab] Oyuncu İzle
          </button>
          {spectatorTargetName && (
            <button
              type="button"
              onClick={handleSpectatorFreeRoam}
              className="px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] font-bold text-slate-200 cursor-pointer transition"
            >
              [Space] Serbest Gez
            </button>
          )}
        </div>
      )}

      {/* SCOOTER RIDING HUD */}
      {myScooter && myPlayer?.isAlive && (
        <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-30 pointer-events-auto flex items-center gap-3 px-4 py-2 rounded-2xl bg-slate-900/95 border-2 border-amber-400/80 text-white shadow-xl">
          <Bike className="w-5 h-5 text-amber-400" />
          <div className="w-32">
            <div className="flex justify-between text-[10px] font-black text-amber-300 mb-0.5">
              <span>⚡ TURBO [SHIFT]</span>
              <span>{Math.round(myScooter.boost || 0)}%</span>
            </div>
            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-400 to-yellow-300 transition-all duration-75"
                style={{ width: `${Math.max(0, Math.min(100, myScooter.boost || 0))}%` }}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => sendInputWithAction({ action: 'scooter_bell' })}
            className="px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 text-[10px] font-black text-amber-200 cursor-pointer"
          >
            🔔 [B] Zil
          </button>
          <button
            type="button"
            onClick={() => sendInputWithAction({ action: 'toggle_scooter' })}
            className="px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-[10px] font-black text-rose-200 cursor-pointer"
          >
            [E / Space] İn
          </button>
        </div>
      )}

      {/* COMPACT TACTICAL GADGETS & EMOTE BAR (Smoke [Q], Shock [X], Emote [T]) */}
      {myPlayer?.isAlive && (features.tacticalGrenades !== false || features.audioAndEmotes !== false) && (
        <div className="fixed bottom-28 right-4 z-30 pointer-events-auto flex items-center gap-1.5">
          {features.tacticalGrenades !== false && (
            <>
              <button
                type="button"
                onClick={() => handleSwitchSlot(myPlayer.activeSlot === 'smoke' ? 'primary' : 'smoke')}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-black shadow-lg transition cursor-pointer flex items-center gap-1.5 ${
                  myPlayer.activeSlot === 'smoke'
                    ? 'bg-slate-200 text-slate-900 border-white ring-2 ring-white/60'
                    : 'bg-slate-900/92 hover:bg-slate-800 border-slate-700 text-slate-200'
                }`}
                title="Sis Bombası [Tuş: Q]"
              >
                <span>🌫️</span>
                <span>[Q] Sis</span>
                <span className="font-mono text-amber-400">x{myPlayer.smokeGrenades || 0}</span>
              </button>
              <button
                type="button"
                onClick={() => handleSwitchSlot(myPlayer.activeSlot === 'impulse' ? 'primary' : 'impulse')}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-black shadow-lg transition cursor-pointer flex items-center gap-1.5 ${
                  myPlayer.activeSlot === 'impulse'
                    ? 'bg-cyan-400 text-slate-950 border-cyan-200 ring-2 ring-cyan-300/60'
                    : 'bg-slate-900/92 hover:bg-slate-800 border-slate-700 text-cyan-200'
                }`}
                title="Şok / İtme Bombası [Tuş: X]"
              >
                <span>⚡</span>
                <span>[X] Şok</span>
                <span className="font-mono text-cyan-300">x{myPlayer.impulseGrenades || 0}</span>
              </button>
            </>
          )}

          {features.audioAndEmotes !== false && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setEmoteMenuOpen(prev => !prev)}
                className="px-2.5 py-1.5 rounded-xl bg-slate-900/92 hover:bg-slate-800 border border-amber-400/50 text-xs font-black text-amber-300 shadow-lg transition cursor-pointer flex items-center gap-1"
                title="Tepki / Emote Gönder [Tuş: T]"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>[T]</span>
              </button>
              {emoteMenuOpen && (
                <div className="absolute bottom-11 right-0 flex gap-1.5 p-1.5 rounded-2xl bg-slate-900/95 border border-amber-400/50 shadow-2xl">
                  {SURVIVAL_EMOTES.map(em => (
                    <button
                      key={em.id}
                      type="button"
                      onClick={() => triggerEmote(em.id)}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-amber-500/25 border border-slate-700 hover:border-amber-400 text-xs font-bold text-white whitespace-nowrap cursor-pointer transition"
                    >
                      {em.icon} {em.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Mobile Touch Joysticks */}
      <SurvivalMobileControls
        onMoveChange={handleMobileMoveChange}
        onAimChange={handleMobileAimChange}
        onShoot={handleShoot}
        onStopShoot={handleStopShoot}
        onReload={handleReload}
        onPickup={handlePickup}
      />

      {/* Floating Chat, Voice & SFX Mute Controls */}
      <div className="absolute top-16 left-3 sm:left-5 z-30 pointer-events-auto">
        {isChatOpen ? (
          <div className="w-72 sm:w-80 shadow-2xl relative animate-in fade-in zoom-in-95">
            <button
              type="button"
              onClick={() => setIsChatOpen(false)}
              className="absolute -top-2.5 -right-2.5 z-20 p-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-white border border-slate-600 cursor-pointer transition shadow-lg"
              title="Sohbeti Kapat"
            >
              <X className="w-3.5 h-3.5" />
            </button>
            <LiveChat title="Oda Sohbeti" />
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                keysDownRef.current = { w: false, a: false, s: false, d: false, shift: false };
                syncInput(true);
                setIsChatOpen(true);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/92 hover:bg-slate-800 border border-slate-700/80 text-xs font-bold text-white shadow-md transition active:scale-95 cursor-pointer"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
              <span>Sohbet</span>
            </button>

            <button
              type="button"
              onClick={toggleMic}
              title={micEnabled ? 'Mikrofon Açık — Kapat' : 'Mikrofon Kapalı — Aç'}
              className={`p-1.5 rounded-xl border shadow-md transition active:scale-95 cursor-pointer ${
                micEnabled
                  ? `bg-emerald-500/95 hover:bg-emerald-600 border-emerald-400 text-white ${isSelfSpeaking ? 'ring-2 ring-emerald-300' : ''}`
                  : 'bg-slate-900/92 hover:bg-slate-800 border-slate-700/80 text-slate-300'
              }`}
            >
              {micEnabled ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={toggleSpeaker}
              title={speakerEnabled ? 'Sesli Sohbet Sesi Açık — Kapat' : 'Sesli Sohbet Sesi Kapalı — Aç'}
              className={`p-1.5 rounded-xl border shadow-md transition active:scale-95 cursor-pointer ${
                speakerEnabled
                  ? 'bg-slate-900/92 hover:bg-slate-800 border-slate-700/80 text-sky-400'
                  : 'bg-rose-500/95 hover:bg-rose-600 border-rose-400 text-white'
              }`}
            >
              {speakerEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>

            {features.audioAndEmotes !== false && (
              <button
                type="button"
                onClick={() => setSfxMuted(m => !m)}
                title={sfxMuted ? 'Oyun Ses Efektleri Kapalı — Aç' : 'Oyun Ses Efektleri Açık — Kapat'}
                className={`p-1.5 rounded-xl border shadow-md transition active:scale-95 cursor-pointer ${
                  sfxMuted
                    ? 'bg-slate-800/95 border-slate-600 text-slate-500 line-through'
                    : 'bg-slate-900/92 hover:bg-slate-800 border-slate-700/80 text-amber-400'
                }`}
              >
                <Music className="w-3.5 h-3.5" />
              </button>
            )}

            {/* 1-Click GPU Quality / Thermal Mode Switcher (Auto-defaults to Cool/Serin on Safari!) */}
            <button
              type="button"
              onClick={cycleQuality}
              title="Grafik & Isınma Modunu Değiştir (Serin / Dengeli / Yüksek)"
              className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-black shadow-md transition active:scale-95 cursor-pointer ${
                quality === 'performance'
                  ? 'bg-emerald-950/95 border-emerald-400/70 text-emerald-300'
                  : quality === 'balanced'
                  ? 'bg-slate-900/92 border-cyan-400/60 text-cyan-300'
                  : 'bg-amber-950/95 border-amber-400/70 text-amber-300'
              }`}
            >
              {quality === 'performance' ? '⚡ Serin' : quality === 'balanced' ? '✨ Dengeli' : '💎 Yüksek'}
            </button>
          </div>
        )}
      </div>

      {/* Game Over Modal (appears AFTER the 4.8s Victory Lap ends!) */}
      {survivalGameOverData && (
        <SurvivalGameOverModal data={survivalGameOverData} />
      )}
    </div>
  );
}
