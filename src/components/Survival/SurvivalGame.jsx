import React, { useEffect, useCallback, useRef, useState } from 'react';
import { useGame } from '../../context/GameContext';
import { useVoice } from '../../context/VoiceContext';
import SurvivalCanvas from './SurvivalCanvas';
import SurvivalHUD from './SurvivalHUD';
import SurvivalMobileControls from './SurvivalMobileControls';
import SurvivalGameOverModal from './SurvivalGameOverModal';
import LiveChat from '../Common/LiveChat';
import { MessageCircle, X, Mic, MicOff, Volume2, VolumeX } from 'lucide-react';

export default function SurvivalGame() {
  const {
    room,
    player,
    survivalState,
    survivalStateRef,
    survivalGameOverData,
    sendSurvivalInput,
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
  const [isChatOpen, setIsChatOpen] = useState(false);

  // Local movement vector state
  const keysDownRef = useRef({ w: false, a: false, s: false, d: false });
  const mobileMoveRef = useRef({ x: 0, y: 0 });
  const aimAngleRef = useRef(0);
  const isShootingRef = useRef(false);
  const lastSentRef = useRef({ mx: 0, my: 0, angle: 0, isShooting: false, time: 0 });

  // Send player input update to server with optional immediate action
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

    const now = Date.now();
    const last = lastSentRef.current;
    const angleDiff = Math.abs(aimAngleRef.current - last.angle);
    const changed =
      force ||
      Boolean(actionData) ||
      mx !== last.mx ||
      my !== last.my ||
      isShootingRef.current !== last.isShooting ||
      angleDiff > 0.015 ||
      (now - last.time >= 250);

    if (!changed) return;

    lastSentRef.current = {
      mx,
      my,
      angle: aimAngleRef.current,
      isShooting: isShootingRef.current,
      time: now
    };

    const payload = {
      movement: { x: mx, y: my },
      angle: Math.round(aimAngleRef.current * 1000) / 1000,
      isShooting: isShootingRef.current
    };

    if (actionData) {
      Object.assign(payload, actionData);
    }

    sendSurvivalInput(payload);
  }, [sendSurvivalInput]);

  const syncInput = useCallback((force = false) => {
    sendInputWithAction(null, force);
  }, [sendInputWithAction]);

  // Keyboard navigation - strictly layout agnostic using e.code + e.key
  const handleKeyDown = useCallback((e) => {
    // Ignore if typing in chat
    if (['INPUT', 'TEXTAREA'].includes(e.target?.tagName)) return;
    // Ignore OS key-repeat floods while holding WASD
    if (e.repeat) {
      const code = e.code || '';
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
        e.preventDefault();
      }
      return;
    }

    const code = e.code || '';
    const key = (e.key || '').toLowerCase();

    // Check WASD and Arrow Keys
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

    // Number keys 1, 2, 3 for weapon slots, G for grenade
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
      const myPlayer = liveState?.players?.find(p => p.id === player?.id);
      const targetSlot = myPlayer?.activeSlot === 'grenade' ? 'primary' : 'grenade';
      sendInputWithAction({ action: 'switch_slot', slot: targetSlot });
    } else if (code === 'KeyR' || key === 'r') {
      e.preventDefault();
      sendInputWithAction({ action: 'reload' });
    } else if (code === 'KeyF' || code === 'KeyE' || key === 'f' || key === 'e') {
      e.preventDefault();
      sendInputWithAction({ action: 'pickup' });
    } else if (code === 'Digit4' || code === 'Numpad4' || key === '4' || code === 'Digit7' || code === 'Numpad7' || key === '7') {
      e.preventDefault();
      sendInputWithAction({ action: 'use_heal', healType: 'bandage' });
    } else if (code === 'Digit5' || code === 'Numpad5' || key === '5' || code === 'Digit8' || code === 'Numpad8' || key === '8') {
      e.preventDefault();
      sendInputWithAction({ action: 'use_heal', healType: 'medkit' });
    } else if (code === 'Digit6' || code === 'Numpad6' || key === '6' || code === 'Digit9' || code === 'Numpad9' || key === '9') {
      e.preventDefault();
      sendInputWithAction({ action: 'use_heal', healType: 'soda' });
    } else if (code === 'KeyH' || key === 'h') {
      e.preventDefault();
      const myPlayer = liveState?.players?.find(p => p.id === player?.id);
      if (myPlayer) {
        if (myPlayer.hp < 100 && (myPlayer.heals?.medkit || 0) > 0) {
          sendInputWithAction({ action: 'use_heal', healType: 'medkit' });
        } else if (myPlayer.hp < 75 && (myPlayer.heals?.bandage || 0) > 0) {
          sendInputWithAction({ action: 'use_heal', healType: 'bandage' });
        } else if ((myPlayer.heals?.soda || 0) > 0) {
          sendInputWithAction({ action: 'use_heal', healType: 'soda' });
        }
      }
    }
  }, [sendInputWithAction, syncInput, survivalStateRef, player?.id]);

  const handleKeyUp = useCallback((e) => {
    const code = e.code || '';
    const key = (e.key || '').toLowerCase();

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

  // Window listeners for keyboard, blur & tab visibility (prevents stuck keys!)
  useEffect(() => {
    const resetInputs = () => {
      keysDownRef.current = { w: false, a: false, s: false, d: false };
      mobileMoveRef.current = { x: 0, y: 0 };
      isShootingRef.current = false;
      syncInput(true);
    };
    const handleVisibility = () => {
      if (document.hidden) resetInputs();
    };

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

  // Smart input sync loop (only sends when state changed or 250ms heartbeat)
  useEffect(() => {
    const interval = setInterval(() => syncInput(false), 45);
    return () => clearInterval(interval);
  }, [syncInput]);

  // Mouse aim handler
  const handleAim = useCallback((angle) => {
    aimAngleRef.current = angle;
  }, []);

  const handleShoot = useCallback(() => {
    isShootingRef.current = true;
    syncInput(true);
  }, [syncInput]);

  const handleStopShoot = useCallback(() => {
    isShootingRef.current = false;
    syncInput(true);
  }, [syncInput]);

  // Mobile controls
  const handleMobileMoveChange = useCallback(({ x, y }) => {
    mobileMoveRef.current = { x, y };
    syncInput(true);
  }, [syncInput]);

  const handleMobileAimChange = useCallback((angle) => {
    aimAngleRef.current = angle;
    syncInput(false);
  }, [syncInput]);

  // Actions from HUD
  const handleSwitchSlot = useCallback((slot) => {
    sendInputWithAction({ action: 'switch_slot', slot });
  }, [sendInputWithAction]);

  const handleReload = useCallback(() => {
    sendInputWithAction({ action: 'reload' });
  }, [sendInputWithAction]);

  const handleUseHeal = useCallback((healType) => {
    sendInputWithAction({ action: 'use_heal', healType });
  }, [sendInputWithAction]);

  const handlePickup = useCallback(() => {
    sendInputWithAction({ action: 'pickup' });
  }, [sendInputWithAction]);

  if (!room) return null;

  const myPlayer = survivalState?.players?.find(p => p.id === player?.id);

  const handleLeave = () => {
    if (player?.isHost) {
      returnToLobby();
    } else {
      leaveRoom();
    }
  };

  return (
    <div className="fixed inset-0 w-screen h-screen overflow-hidden select-none bg-slate-950 z-10">
      {/* 2D Canvas Engine */}
      <SurvivalCanvas
        stateRef={survivalStateRef}
        myPlayerId={player?.id}
        keysDownRef={keysDownRef}
        mobileMoveRef={mobileMoveRef}
        onAim={handleAim}
        onShoot={handleShoot}
        onStopShoot={handleStopShoot}
        onAction={sendInputWithAction}
      />

      {/* Modern HUD Display */}
      <SurvivalHUD
        state={survivalState}
        myPlayer={myPlayer}
        onSwitchSlot={handleSwitchSlot}
        onReload={handleReload}
        onUseHeal={handleUseHeal}
        onPickup={handlePickup}
        onLeave={handleLeave}
        killfeed={killfeed}
      />

      {/* Mobile Controls for Touch Devices */}
      <SurvivalMobileControls
        onMoveChange={handleMobileMoveChange}
        onAimChange={handleMobileAimChange}
        onShoot={handleShoot}
        onStopShoot={handleStopShoot}
        onReload={handleReload}
        onPickup={handlePickup}
      />

      {/* Floating Live Chat Drawer & Quick Voice Controls (Non-intrusive) */}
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
                keysDownRef.current = { w: false, a: false, s: false, d: false };
                syncInput(true);
                setIsChatOpen(true);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/85 hover:bg-slate-800 border border-slate-700/80 text-xs font-bold text-white backdrop-blur-md shadow-md transition active:scale-95 cursor-pointer"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
              <span>Sohbet</span>
            </button>

            <button
              type="button"
              onClick={toggleMic}
              title={micEnabled ? 'Mikrofon Açık — Kapat' : 'Mikrofon Kapalı — Aç'}
              className={`p-1.5 rounded-xl border backdrop-blur-md shadow-md transition active:scale-95 cursor-pointer ${
                micEnabled
                  ? `bg-emerald-500/90 hover:bg-emerald-600 border-emerald-400 text-white ${isSelfSpeaking ? 'ring-2 ring-emerald-300' : ''}`
                  : 'bg-slate-900/85 hover:bg-slate-800 border-slate-700/80 text-slate-300'
              }`}
            >
              {micEnabled ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={toggleSpeaker}
              title={speakerEnabled ? 'Sesli Sohbet Sesi Açık — Kapat' : 'Sesli Sohbet Sesi Kapalı — Aç'}
              className={`p-1.5 rounded-xl border backdrop-blur-md shadow-md transition active:scale-95 cursor-pointer ${
                speakerEnabled
                  ? 'bg-slate-900/85 hover:bg-slate-800 border-slate-700/80 text-sky-400'
                  : 'bg-rose-500/90 hover:bg-rose-600 border-rose-400 text-white'
              }`}
            >
              {speakerEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>
          </div>
        )}
      </div>

      {/* Game Over Modal */}
      {survivalGameOverData && (
        <SurvivalGameOverModal data={survivalGameOverData} />
      )}
    </div>
  );
}
