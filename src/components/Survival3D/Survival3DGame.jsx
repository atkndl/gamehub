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
          hasRadar
          tacticalFeatures={features}
          emoteMenuOpen={emoteMenuOpen}
          onToggleEmoteMenu={() => setEmoteMenuOpen(prev => !prev)}
          onTriggerEmote={triggerEmote}
        />
      )}

      {/* IN-GAME PRE-DROP THEME PICKER & ROULETTE OVERLAY (Tactical Chamfered Briefing Panel) */}
      {isThemeSelecting && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 pointer-events-none font-hud">
          <div className="w-full max-w-2xl hud-chamfer-lg p-[1.5px] bg-gradient-to-br from-amber-400/80 via-white/30 to-cyan-400/60 shadow-[0_24px_60px_rgba(0,0,0,0.85)] pointer-events-auto">
            <div
              className="hud-chamfer-lg hud-brackets bg-[#070c16]/94 p-5 sm:p-6 text-white max-h-[88vh] overflow-y-auto"
              style={{ '--hud-bracket': '#fbbf24' }}
            >
              <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b border-white/15">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 hud-chamfer-sm bg-gradient-to-tr from-emerald-500 via-amber-500 to-cyan-400 flex items-center justify-center text-2xl shadow-lg">
                    🪂
                  </div>
                  <div>
                    <div className="text-[10px] font-bold tracking-[0.2em] uppercase text-amber-400">
                      OPERASYON BRİFİNGİ
                    </div>
                    <h1 className="font-hud font-bold text-lg sm:text-2xl tracking-wider uppercase leading-tight hud-text-shadow">
                      SURVIVAL 3D — HARİTA TEMASI SEÇ
                    </h1>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLeave}
                  className="hud-ghost-btn px-3 py-1.5 text-[11px] font-bold tracking-widest uppercase text-slate-200 hover:text-amber-300 cursor-pointer shrink-0"
                >
                  LOBİ
                </button>
              </div>

              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>SAVAŞ BÖLGESİ ATMOSFERİ</span>
                </span>
                {isHost && (
                  <button
                    type="button"
                    disabled={survivalPhase === 'roulette'}
                    onClick={() => triggerSurvivalThemeRoulette(false)}
                    className="hud-skew cursor-pointer disabled:opacity-50"
                  >
                    <div className="hud-chamfer-sm bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 px-3 py-1 text-slate-950 font-bold text-[11px] tracking-wider uppercase shadow-md">
                      <div className="hud-unskew flex items-center gap-1.5">
                        <Shuffle className={`w-3.5 h-3.5 ${survivalPhase === 'roulette' ? 'animate-spin' : ''}`} />
                        <span>{survivalPhase === 'roulette' ? 'SEÇİLİYOR...' : 'RASTGELE ÇEVİR'}</span>
                      </div>
                    </div>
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
                      className={`hud-chamfer p-[1.5px] text-left transition-all cursor-pointer ${
                        isRouletteHit
                          ? 'bg-yellow-300 scale-105 shadow-[0_0_24px_rgba(253,224,71,0.5)]'
                          : isSelected
                          ? 'bg-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.35)]'
                          : 'bg-white/15 hover:bg-white/40'
                      }`}
                    >
                      <div className={`hud-chamfer p-3 h-full ${isSelected ? 'bg-[#121928]' : 'bg-[#0a101d]'}`}>
                        <div className={`w-full h-1.5 bg-gradient-to-r ${th.bgClass} mb-2.5`} />
                        <div className="text-2xl mb-1">{th.icon}</div>
                        <div className="font-hud font-bold text-xs sm:text-sm tracking-wider uppercase text-white leading-tight">
                          {th.name}
                        </div>
                        <div className="text-[10px] text-slate-400 leading-snug mt-1">{th.subtitle}</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {isHost ? (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-3 border-t border-white/15">
                  <button
                    type="button"
                    disabled={survivalPhase === 'roulette'}
                    onClick={() => triggerSurvivalThemeRoulette(true)}
                    className="hud-skew cursor-pointer disabled:opacity-50"
                  >
                    <div className="hud-chamfer-sm bg-fuchsia-600 hover:bg-fuchsia-500 px-4 py-2 text-white font-bold text-xs tracking-wider uppercase shadow-lg">
                      <div className="hud-unskew flex items-center justify-center gap-1.5">
                        <Shuffle className="w-4 h-4" />
                        <span>RASTGELE TEMA İLE ATLA</span>
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    disabled={survivalPhase === 'roulette'}
                    onClick={() => launchSurvivalMatch()}
                    className="hud-skew cursor-pointer active:scale-95 disabled:opacity-50"
                  >
                    <div className="hud-chamfer-sm bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400 hover:brightness-110 px-6 py-2 text-slate-950 font-bold text-sm tracking-widest uppercase shadow-[0_0_24px_rgba(251,191,36,0.4)]">
                      <div className="hud-unskew flex items-center justify-center gap-1.5">
                        <Play className="w-4 h-4 fill-current" />
                        <span>PARAŞÜTLE ATLA</span>
                      </div>
                    </div>
                  </button>
                </div>
              ) : (
                <div className="hud-chamfer-sm text-xs font-bold tracking-wider uppercase text-amber-300 bg-amber-500/10 border-l-2 border-amber-400 px-3 py-2 text-center">
                  ODA SAHİBİ SAVAŞ HARİTASI TEMASINI SEÇİYOR...
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* VICTORY LAP CELEBRATION BANNER (Chamfered Tactical Banner) */}
      {victoryPhase && !survivalGameOverData && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-30 pointer-events-none font-hud">
          <div className="hud-skew">
            <div className="hud-chamfer p-[2px] bg-white shadow-[0_0_32px_rgba(251,191,36,0.65)]">
              <div className="hud-chamfer bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 px-6 py-2.5 text-slate-950 flex items-center gap-3">
                <div className="hud-unskew flex items-center gap-3">
                  <Trophy className="w-6 h-6 shrink-0" />
                  <div className="text-left">
                    <div className="font-hud font-bold text-base sm:text-lg tracking-wider uppercase leading-tight">
                      {victoryPhase.winnerId === player?.id
                        ? 'ŞAMPİYON OLDUN — ZAFER TURU'
                        : `ŞAMPİYON: ${victoryPhase.winnerAvatar || ''} ${victoryPhase.winnerName}`}
                    </div>
                    <div className="text-[11px] font-bold tracking-wider uppercase opacity-85">
                      SKOR TABLOSU {Math.max(1, Math.ceil((victoryPhase.remainingMs || 0) / 1000))} SN
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PARACHUTE DROP-IN BANNER */}
      {!isThemeSelecting && myPlayer?.isParachuting && !victoryPhase && !survivalGameOverData && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-30 pointer-events-none font-hud">
          <div className="hud-skew">
            <div className="hud-chamfer-sm p-[1px] bg-cyan-300/80 shadow-[0_0_20px_rgba(34,211,238,0.4)]">
              <div className="hud-chamfer-sm bg-[#071928]/92 px-4 py-1.5 text-cyan-200">
                <div className="hud-unskew flex items-center gap-2 text-xs font-bold tracking-widest uppercase hud-text-shadow">
                  <span>🪂 PARAŞÜT İNİŞİ</span>
                  <span className="text-slate-400 hidden sm:inline">//</span>
                  <span className="text-amber-300 hidden sm:inline">WASD İLE YÖN VER</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* AIRDROP / BOMBARDMENT LIVE EVENT BANNER */}
      {eventBanner && !victoryPhase && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-30 pointer-events-none font-hud">
          <div className="hud-skew">
            <div className={`hud-chamfer-sm p-[1.5px] shadow-2xl ${eventBanner.tone === 'red' ? 'bg-red-300' : 'bg-yellow-200'}`}>
              <div className={`hud-chamfer-sm px-5 py-1.5 text-xs sm:text-sm font-bold tracking-wider uppercase ${
                eventBanner.tone === 'red'
                  ? 'bg-red-700/95 text-white animate-pulse'
                  : 'bg-amber-500/95 text-slate-950'
              }`}>
                <div className="hud-unskew flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{eventBanner.text}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FREE-ROAM SPECTATOR CONTROL BAR */}
      {isSpectating && !victoryPhase && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-30 pointer-events-auto font-hud">
          <div className="hud-skew">
            <div className="hud-chamfer-sm p-[1px] bg-cyan-400/70 shadow-2xl">
              <div className="hud-chamfer-sm bg-[#070e1c]/92 px-4 py-1.5 text-white">
                <div className="hud-unskew flex items-center gap-2.5 text-xs font-bold tracking-wider uppercase">
                  <Eye className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span className="text-cyan-300">İZLEYİCİ:</span>
                  <span className="text-white">{spectatorTargetName ? spectatorTargetName : 'SERBEST KAMERA'}</span>
                  <button
                    type="button"
                    onClick={cycleSpectatorTarget}
                    className="ml-1 flex items-center gap-1 text-[10px] text-cyan-200 hover:text-white cursor-pointer"
                  >
                    <span className="hud-keycap hud-keycap-cyan">TAB</span>
                    <span>TAKİP</span>
                  </button>
                  {spectatorTargetName && (
                    <button
                      type="button"
                      onClick={handleSpectatorFreeRoam}
                      className="flex items-center gap-1 text-[10px] text-slate-300 hover:text-white cursor-pointer"
                    >
                      <span className="hud-keycap">SPC</span>
                      <span>SERBEST</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SCOOTER RIDING HUD (Segmented Yellow-Orange Boost + Mechanical Keycaps) */}
      {myScooter && myPlayer?.isAlive && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-30 pointer-events-auto font-hud">
          <div className="hud-skew">
            <div className="hud-chamfer p-[1.5px] bg-amber-400/85 shadow-[0_8px_24px_rgba(0,0,0,0.6)]">
              <div className="hud-chamfer bg-[#080d18]/92 px-4 py-2 text-white">
                <div className="hud-unskew flex items-center gap-3">
                  <Bike className="w-5 h-5 text-amber-400" />
                  <div className="w-36">
                    <div className="flex justify-between items-center text-[10px] font-bold tracking-wider uppercase text-amber-300 mb-0.5">
                      <span className="flex items-center gap-1">
                        <span className="hud-keycap hud-keycap-active">SHIFT</span>
                        <span>TURBO</span>
                      </span>
                      <span className="font-hud-num text-xl leading-none text-amber-300">
                        {Math.round(myScooter.boost || 0)}%
                      </span>
                    </div>
                    <div className="relative h-2 bg-[#04070e] border border-amber-400/30 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-orange-500 via-amber-400 to-yellow-300 transition-all duration-75"
                        style={{ width: `${Math.max(0, Math.min(100, myScooter.boost || 0))}%` }}
                      />
                      <div className="absolute inset-0 hud-seg-grid-10 pointer-events-none" />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => sendInputWithAction({ action: 'scooter_bell' })}
                    className="flex items-center gap-1 text-[10px] font-bold uppercase text-amber-200 hover:text-white cursor-pointer"
                  >
                    <span className="hud-keycap">B</span>
                    <span>ZİL</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => sendInputWithAction({ action: 'toggle_scooter' })}
                    className="flex items-center gap-1 text-[10px] font-bold uppercase text-rose-300 hover:text-white cursor-pointer"
                  >
                    <span className="hud-keycap">F</span>
                    <span>İN</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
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

      {/* TOP-LEFT MINIMALIST TACTICAL CONTROLS (Icon + Thin-Line Tag — Zero Heavy Dark Bubbles!) */}
      <div className="absolute top-[52px] left-3 sm:left-4 z-30 pointer-events-auto font-hud">
        {isChatOpen ? (
          <div className="w-72 sm:w-80 shadow-2xl relative animate-in fade-in zoom-in-95">
            <button
              type="button"
              onClick={() => setIsChatOpen(false)}
              className="hud-chamfer-sm absolute -top-2 -right-2 z-20 p-1.5 bg-slate-900 hover:bg-rose-600 text-white border border-white/30 cursor-pointer transition shadow-lg"
              title="Sohbeti Kapat"
            >
              <X className="w-3.5 h-3.5" />
            </button>
            <LiveChat title="Oda Sohbeti" />
          </div>
        ) : (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                keysDownRef.current = { w: false, a: false, s: false, d: false, shift: false };
                syncInput(true);
                setIsChatOpen(true);
              }}
              className="hud-ghost-btn px-2 py-1 flex items-center gap-1.5 text-[10px] font-bold tracking-widest uppercase text-slate-200 hover:text-amber-300 cursor-pointer active:scale-95"
              title="Oda Sohbeti"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hud-text-shadow">SOHBET</span>
            </button>

            <button
              type="button"
              onClick={toggleMic}
              title={micEnabled ? 'Mikrofon Açık — Kapat' : 'Mikrofon Kapalı — Aç'}
              className={`hud-ghost-btn p-1.5 cursor-pointer active:scale-95 ${
                micEnabled
                  ? `text-emerald-300 !border-b-emerald-400 ${isSelfSpeaking ? '!bg-emerald-500/30' : ''}`
                  : 'text-slate-300'
              }`}
            >
              {micEnabled ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={toggleSpeaker}
              title={speakerEnabled ? 'Sesli Sohbet Sesi Açık — Kapat' : 'Sesli Sohbet Sesi Kapalı — Aç'}
              className={`hud-ghost-btn p-1.5 cursor-pointer active:scale-95 ${
                speakerEnabled ? 'text-sky-300' : 'text-rose-400 !border-b-rose-500'
              }`}
            >
              {speakerEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>

            {features.audioAndEmotes !== false && (
              <button
                type="button"
                onClick={() => setSfxMuted(m => !m)}
                title={sfxMuted ? 'Oyun Ses Efektleri Kapalı — Aç' : 'Oyun Ses Efektleri Açık — Kapat'}
                className={`hud-ghost-btn p-1.5 cursor-pointer active:scale-95 ${
                  sfxMuted ? 'text-slate-500 line-through' : 'text-amber-300'
                }`}
              >
                <Music className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={cycleQuality}
              title="Grafik & Isınma Modunu Değiştir (Serin / Dengeli / Yüksek)"
              className={`hud-ghost-btn px-2 py-1 text-[10px] font-bold tracking-widest uppercase cursor-pointer active:scale-95 hud-text-shadow ${
                quality === 'performance'
                  ? 'text-emerald-300 !border-b-emerald-400'
                  : quality === 'balanced'
                  ? 'text-cyan-300 !border-b-cyan-400'
                  : 'text-amber-300 !border-b-amber-400'
              }`}
            >
              {quality === 'performance' ? 'SERİN' : quality === 'balanced' ? 'DENGELİ' : 'YÜKSEK'}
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
