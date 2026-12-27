import React, { useState, useEffect, useRef } from 'react';
import {
  Heart, Shield, Zap, Crosshair, ArrowLeft, RotateCcw,
  Package, AlertTriangle, Sparkles, Droplets, Skull, Users
} from 'lucide-react';
import { SCOPES, HELMETS, ARMORS, SURVIVAL_EMOTES } from '../../../server/survivalLogic';
import { WeaponSilhouette, MedIcon } from './WeaponSilhouettes';

const AMMO_META = {
  '9mm': { label: '9MM', color: '#fbbf24' },
  '12g': { label: '12G', color: '#f97316' },
  '762': { label: '7.62', color: '#f87171' },
  '556': { label: '5.56', color: '#38bdf8' }
};

function Keycap({ label, active = false, tone = 'default', className = '' }) {
  const toneClass = active
    ? (tone === 'cyan' ? 'hud-keycap-cyan' : 'hud-keycap-active')
    : '';
  return (
    <span className={`hud-keycap ${toneClass} ${className}`}>
      {label}
    </span>
  );
}

function SurvivalHUD({
  state,
  myPlayer,
  onSwitchSlot,
  onReload,
  onUseHeal,
  onPickup,
  onLeave,
  killfeed = [],
  hideCenterDeathCard = false,
  // Optional Survival 3D tactical gadgets + radar offset integration
  hasRadar = false,
  tacticalFeatures = null,
  emoteMenuOpen = false,
  onToggleEmoteMenu = null,
  onTriggerEmote = null
}) {
  const [pickupAlert, setPickupAlert] = useState(null);
  const prevInventoryRef = useRef(null);

  // Damage lag/trail state for segmented HP bar (white/amber delayed drain behind real HP!)
  const hpPct = myPlayer ? Math.max(0, Math.min(100, (myPlayer.hp / (myPlayer.maxHp || 100)) * 100)) : 100;
  const [lagHpPct, setLagHpPct] = useState(hpPct);
  const prevHpRef = useRef(hpPct);
  const lagTimerRef = useRef(null);

  useEffect(() => {
    const prev = prevHpRef.current;
    prevHpRef.current = hpPct;
    if (hpPct < prev) {
      // Took damage: hold the trailing white/amber bar briefly, then glide down smoothly
      clearTimeout(lagTimerRef.current);
      lagTimerRef.current = setTimeout(() => {
        setLagHpPct(hpPct);
      }, 240);
    } else if (hpPct > prev) {
      // Healed: snap lag bar up immediately so it stays tucked behind live health
      clearTimeout(lagTimerRef.current);
      setLagHpPct(hpPct);
    }
    return () => clearTimeout(lagTimerRef.current);
  }, [hpPct]);

  // Monitor inventory changes for compact tactical pickup toast
  useEffect(() => {
    if (!myPlayer) return;

    if (prevInventoryRef.current) {
      const prev = prevInventoryRef.current;
      const curHeals = myPlayer.heals || {};
      const prevHeals = prev.heals || {};

      if ((curHeals.medkit || 0) > (prevHeals.medkit || 0)) {
        setPickupAlert({ tag: '+1', text: 'İLK YARDIM ÇANTASI', key: '5' });
      } else if ((curHeals.soda || 0) > (prevHeals.soda || 0)) {
        setPickupAlert({ tag: '+1', text: 'ENERJİ İÇECEĞİ', key: '6' });
      } else if ((curHeals.bandage || 0) > (prevHeals.bandage || 0)) {
        setPickupAlert({ tag: '+1', text: 'SARGI BEZİ', key: '4' });
      } else if (myPlayer.weapons?.primary?.name !== prev.weapons?.primary?.name && myPlayer.weapons?.primary) {
        setPickupAlert({ tag: 'SİLAH', text: myPlayer.weapons.primary.name.toUpperCase(), key: '1' });
      } else if (myPlayer.weapons?.secondary?.name !== prev.weapons?.secondary?.name && myPlayer.weapons?.secondary) {
        setPickupAlert({ tag: 'SİLAH', text: myPlayer.weapons.secondary.name.toUpperCase(), key: '2' });
      }
    }

    prevInventoryRef.current = {
      heals: { ...myPlayer.heals },
      weapons: { ...myPlayer.weapons }
    };
  }, [myPlayer]);

  useEffect(() => {
    if (!pickupAlert) return;
    const timer = setTimeout(() => setPickupAlert(null), 2200);
    return () => clearTimeout(timer);
  }, [pickupAlert]);

  if (!myPlayer) return null;

  const activeSlot = myPlayer.activeSlot;
  const activeWeapon = myPlayer.weapons?.[activeSlot];
  const vestMax = myPlayer.vestLevel > 0 ? (ARMORS[myPlayer.vestLevel]?.maxVest || 100) : 100;
  const vestPct = Math.max(0, Math.min(100, (myPlayer.vest / vestMax) * 100));
  const boostPct = Math.max(0, Math.min(100, myPlayer.boost || 0));

  const isAlive = myPlayer.isAlive;
  const isLowHp = isAlive && myPlayer.hp <= 40;
  const aliveCount = state?.players?.filter(p => p.isAlive)?.length || 0;
  const totalCount = state?.players?.length || 1;

  const formatTime = (secs) => {
    if (secs == null) return '0:00';
    const safe = Math.max(0, Math.floor(secs));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // Safe zone telemetry
  const z = state?.zone;
  const isOutsideZone = Boolean(
    state?.mode === 'battle_royale' &&
    z &&
    Math.hypot(myPlayer.x - z.x, myPlayer.y - z.y) > z.currentRadius
  );
  const isZoneShrinking = Boolean(z?.isShrinking);
  const zoneTimeUntilNext = z?.timeUntilNext || 0;

  // Nearby interactable detection (for mechanical [F] keycap prompt)
  const nearbyDrop = state?.airdrops?.find(d => d.landed && !d.opened && Math.hypot(myPlayer.x - d.x, myPlayer.y - d.y) <= 95);
  const nearbyLoot = state?.loot?.find(item => Math.hypot(myPlayer.x - item.x, myPlayer.y - item.y) <= 80);
  const nearbyScooter = !myPlayer.scooterId && state?.scooters?.find(s => !s.riderId && Math.hypot(myPlayer.x - s.x, myPlayer.y - s.y) <= 92);
  const interactTarget = myPlayer.scooterId
    ? "SCOOTER'DAN İN"
    : nearbyDrop
    ? 'AİRDROP SANDIĞINI AÇ'
    : nearbyLoot
    ? `AL: ${(nearbyLoot.name || nearbyLoot.itemKey || nearbyLoot.type || '').toUpperCase()}`
    : nearbyScooter
    ? "SCOOTER'A BİN"
    : null;

  const primaryW = myPlayer.weapons?.primary;
  const secondaryW = myPlayer.weapons?.secondary;
  const isPrimaryActive = activeSlot === 'primary';
  const isSecondaryActive = activeSlot === 'secondary';
  const showTacticalGadgets = Boolean(tacticalFeatures && tacticalFeatures.tacticalGrenades !== false);
  const showEmotes = Boolean(tacticalFeatures && tacticalFeatures.audioAndEmotes !== false && onToggleEmoteMenu);

  // Reusable tactical weapon slot renderer (Active = Prominent Hero Scale, Passive = Compact & Dimmed)
  const renderGunSlot = (slotKey, keyNum, weapon, isActive) => {
    const hasGun = Boolean(weapon && !weapon.isMelee);
    const ammoInfo = hasGun ? (AMMO_META[weapon.ammoType] || { label: weapon.ammoType || 'AMMO', color: '#fbbf24' }) : null;
    const reserveAmmo = hasGun ? (myPlayer.ammo?.[weapon.ammoType] || 0) : 0;
    const magLow = hasGun && weapon.ammo <= Math.max(2, Math.floor((weapon.magSize || 10) * 0.25));

    if (isActive) {
      return (
        <button
          key={slotKey}
          type="button"
          onClick={() => onSwitchSlot(slotKey)}
          className="hud-skew group relative cursor-pointer text-left transition-all duration-150 focus:outline-none"
        >
          {/* Outer High-Contrast Chamfered Border Plate */}
          <div
            className="hud-chamfer p-[1.5px] shadow-[0_10px_28px_rgba(0,0,0,0.65)]"
            style={{
              background: hasGun
                ? 'linear-gradient(135deg, #fde047 0%, #f59e0b 48%, rgba(251,191,36,0.35) 100%)'
                : 'linear-gradient(135deg, #cbd5e1 0%, #64748b 100%)'
            }}
          >
            <div
              className="hud-chamfer hud-brackets relative bg-[#080d18]/92 px-3.5 py-2.5 min-w-[205px] sm:min-w-[240px] overflow-hidden"
              style={{ '--hud-bracket': '#fde047' }}
            >
              {/* Left Tactical Accent Stripe */}
              <div className="absolute left-0 top-0 bottom-0 w-1 bg-amber-400" />

              <div className="hud-unskew">
                {/* Header Row: Keycap + Weapon Name + Caliber Tag */}
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Keycap label={keyNum} active />
                    <span className="font-hud font-bold text-xs sm:text-sm tracking-wider uppercase text-white hud-text-shadow truncate">
                      {weapon?.name || 'BOŞ SLOT'}
                    </span>
                  </div>
                  {ammoInfo && (
                    <span
                      className="font-hud text-[9px] font-bold tracking-widest px-1.5 py-0.5 uppercase shrink-0"
                      style={{
                        color: ammoInfo.color,
                        borderLeft: `2px solid ${ammoInfo.color}`,
                        backgroundColor: 'rgba(15, 23, 42, 0.85)'
                      }}
                    >
                      {ammoInfo.label}
                    </span>
                  )}
                </div>

                {/* Main Hero Row: Inline SVG Weapon Silhouette + Giant Bold Italic Ammo Readout */}
                <div className="flex items-end justify-between gap-3 pt-0.5">
                  <div className="flex items-center text-amber-100 drop-shadow-[0_2px_6px_rgba(251,191,36,0.32)]">
                    <WeaponSilhouette
                      weaponId={weapon?.id || 'fists'}
                      className="w-24 sm:w-28 h-8 sm:h-9"
                    />
                  </div>

                  {hasGun ? (
                    <div className="flex items-baseline gap-1 shrink-0">
                      <span
                        className={`font-hud-num text-4xl sm:text-[42px] leading-none ${
                          magLow ? 'text-rose-400 animate-pulse' : 'text-white'
                        }`}
                      >
                        {weapon.ammo}
                      </span>
                      <span className="font-hud-num text-xl text-slate-400 leading-none">
                        /{reserveAmmo}
                      </span>
                    </div>
                  ) : (
                    <span className="font-hud text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      BOŞ
                    </span>
                  )}
                </div>
              </div>

              {/* Reloading Overlay */}
              {weapon?.isReloading && (
                <div className="absolute inset-0 bg-amber-950/92 flex items-center justify-center gap-2 z-10">
                  <div className="hud-unskew flex items-center gap-2 font-hud text-xs font-bold tracking-widest uppercase text-amber-300">
                    <RotateCcw className="w-4 h-4 animate-spin text-amber-400" />
                    <span>ŞARJÖR DEĞİŞİYOR</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </button>
      );
    }

    // PASSIVE WEAPON SLOT: Compact, Dimmed, Clean Secondary Hierarchy
    return (
      <button
        key={slotKey}
        type="button"
        onClick={() => onSwitchSlot(slotKey)}
        className="hud-skew group relative cursor-pointer text-left opacity-72 hover:opacity-100 transition-all duration-150 focus:outline-none"
      >
        <div className="hud-chamfer-sm p-[1px] bg-slate-500/45 group-hover:bg-slate-300/70">
          <div className="hud-chamfer-sm relative bg-[#070b14]/82 px-2.5 py-1.5 min-w-[106px] sm:min-w-[122px]">
            <div className="hud-unskew">
              <div className="flex items-center justify-between gap-1.5 mb-0.5">
                <Keycap label={keyNum} />
                {hasGun ? (
                  <span className="font-hud-num text-lg text-slate-200 leading-none">
                    {weapon.ammo}
                    <span className="text-sm text-slate-500">/{reserveAmmo}</span>
                  </span>
                ) : (
                  <span className="font-hud text-[9px] font-semibold uppercase text-slate-500">BOŞ</span>
                )}
              </div>
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-hud text-[10px] font-semibold uppercase tracking-wide text-slate-300 truncate max-w-[66px]">
                  {weapon?.name || 'SLOT'}
                </span>
                {hasGun && (
                  <WeaponSilhouette weaponId={weapon.id} className="w-11 h-4 text-slate-300/80 shrink-0" />
                )}
              </div>
            </div>
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-3 sm:p-4 select-none font-hud z-20">
      {/* ==================== TOP BAR: MINIMALIST TACTICAL TELEMETRY ==================== */}
      <div className="flex items-start justify-between w-full gap-3">
        {/* TOP-LEFT: Thin-Line Tactical Lobby Tag + Match Telemetry Strip */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={onLeave}
            className="hud-ghost-btn px-2.5 py-1.5 flex items-center gap-1.5 text-slate-100 hover:text-amber-300 cursor-pointer active:scale-95"
            title="Lobiye Dön"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline text-[11px] font-bold tracking-widest uppercase hud-text-shadow">
              LOBİ
            </span>
          </button>

          {/* Angled Chamfered Match Telemetry Strip */}
          <div className="hud-skew">
            <div className="hud-chamfer-sm p-[1px] bg-white/25">
              <div className="hud-chamfer-sm bg-[#070c16]/82 px-3 py-1 flex items-center gap-3">
                <div className="hud-unskew flex items-center gap-3">
                  {state?.mode === 'battle_royale' ? (
                    <>
                      <div className="flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-[10px] font-bold tracking-widest uppercase text-slate-400 hidden sm:inline">
                          HAYATTA
                        </span>
                        <span className="font-hud-num text-2xl text-emerald-300 leading-none">
                          {aliveCount}
                        </span>
                        <span className="font-hud-num text-lg text-slate-400 leading-none">
                          /{totalCount}
                        </span>
                      </div>
                      <div className="w-[1px] h-4 bg-white/15" />
                      <div className="flex items-center gap-1">
                        <Skull className="w-3.5 h-3.5 text-amber-400" />
                        <span className="font-hud-num text-2xl text-white leading-none">
                          {myPlayer.kills || 0}
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 bg-amber-400 animate-pulse" />
                        <span className="font-hud-num text-2xl text-amber-300 leading-none">
                          {formatTime(state?.timeLeft)}
                        </span>
                      </div>
                      <div className="w-[1px] h-4 bg-white/15" />
                      <div className="flex items-center gap-1">
                        <Skull className="w-3.5 h-3.5 text-rose-400" />
                        <span className="font-hud-num text-2xl text-white leading-none">
                          {myPlayer.kills || 0}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* TOP-CENTER: Safe Zone Countdown & Tactical Warning Strip */}
        {state?.mode === 'battle_royale' && z && (
          <div className="flex flex-col items-center">
            {isOutsideZone ? (
              <div className="hud-skew">
                <div className="hud-chamfer-sm p-[1.5px] bg-red-400 shadow-[0_0_24px_rgba(239,68,68,0.55)]">
                  <div className="hud-chamfer-sm bg-red-700/95 px-4 py-1.5 flex items-center gap-2 animate-pulse">
                    <div className="hud-unskew flex items-center gap-2 text-white">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span className="text-xs font-bold tracking-widest uppercase hud-text-shadow">
                        GAZ ALANINDASIN — GÜVENLİ BÖLGEYE GEÇ
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ) : isZoneShrinking ? (
              <div className="hud-skew">
                <div className="hud-chamfer-sm p-[1.5px] bg-amber-300 shadow-[0_0_18px_rgba(245,158,11,0.45)]">
                  <div className="hud-chamfer-sm bg-amber-500/92 px-4 py-1 flex items-center gap-2.5">
                    <div className="hud-unskew flex items-center gap-2 text-slate-950">
                      <AlertTriangle className="w-3.5 h-3.5 fill-current shrink-0" />
                      <span className="text-[11px] font-bold tracking-widest uppercase">
                        ALAN DARALIYOR
                      </span>
                      <span className="font-hud-num text-2xl text-slate-950 !shadow-none leading-none">
                        {formatTime(zoneTimeUntilNext)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="hud-skew">
                <div className="hud-chamfer-sm p-[1px] bg-emerald-400/50">
                  <div className="hud-chamfer-sm bg-[#070c16]/80 px-3.5 py-1 flex items-center gap-2.5">
                    <div className="hud-unskew flex items-center gap-2">
                      <span className="w-1.5 h-1.5 bg-emerald-400 animate-pulse" />
                      <span className="text-[10px] font-bold tracking-widest uppercase text-slate-300 hud-text-shadow">
                        SONRAKİ ALAN
                      </span>
                      <span className="font-hud-num text-2xl text-emerald-300 leading-none">
                        {formatTime(zoneTimeUntilNext)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TOP-RIGHT: Clean Tactical Killfeed (Offsets automatically beside 3D Radar so zero overlap!) */}
        <div className={`flex flex-col items-end gap-1 max-w-xs overflow-hidden ${hasRadar ? 'pr-[156px]' : ''}`}>
          {killfeed.slice(-4).map((k, idx) => (
            <div key={`${k.at || idx}-${idx}`} className="hud-skew">
              <div className="hud-chamfer-sm bg-[#070c16]/78 border-r-2 border-rose-500 px-2.5 py-0.5 text-[11px] font-bold shadow-md">
                <div className="hud-unskew flex items-center gap-1.5">
                  <span className="text-rose-400 hud-text-shadow">{k.killerName || 'Biri'}</span>
                  <Skull className="w-3 h-3 text-slate-400 shrink-0" />
                  <span className="text-amber-300 hud-text-shadow">{k.victimName}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ==================== CENTER TRANSIENT STATUS NOTIFICATIONS ==================== */}
      <div className="flex flex-col items-center gap-2 pointer-events-none">
        {!isAlive && !hideCenterDeathCard && (
          <div className="hud-skew">
            <div className="hud-chamfer p-[1.5px] bg-rose-500/80 shadow-[0_0_28px_rgba(225,29,72,0.45)]">
              <div className="hud-chamfer bg-rose-950/92 px-7 py-3 text-center">
                <div className="hud-unskew">
                  <span className="font-hud-num text-4xl text-rose-400 block tracking-wider">
                    ELENDİN
                  </span>
                  <span className="text-[11px] font-semibold tracking-wider uppercase text-slate-200">
                    {state?.mode === 'deathmatch' ? '3 SN İÇİNDE YENİDEN DOĞUYORSUN' : 'İZLEYİCİ MODU AKTİF'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Healing Progress Channel Bar (Segmented) */}
        {isAlive && myPlayer.healingItem && (
          <div className="hud-skew">
            <div className="hud-chamfer p-[1.5px] bg-emerald-400/85 shadow-[0_0_20px_rgba(16,185,129,0.4)]">
              <div className="hud-chamfer bg-[#061513]/92 px-5 py-2.5 text-center">
                <div className="hud-unskew">
                  <div className="flex items-center justify-center gap-2 text-emerald-300 font-bold text-xs tracking-widest uppercase mb-1.5 hud-text-shadow">
                    <MedIcon type={myPlayer.healingItem} className="w-4 h-4 text-emerald-400" />
                    <span>
                      {myPlayer.healingItem === 'bandage'
                        ? 'SARGI BEZİ SARILIYOR'
                        : myPlayer.healingItem === 'medkit'
                        ? 'İLK YARDIM KULLANILIYOR'
                        : 'ENERJİ İÇİLİYOR'}
                    </span>
                  </div>
                  <div className="relative w-52 h-2.5 bg-slate-950 border border-emerald-500/40 overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-emerald-500 via-teal-300 to-emerald-400 animate-pulse w-full" />
                    <div className="absolute inset-0 hud-seg-grid-10 pointer-events-none" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Compact Tactical Pickup Toast */}
        {pickupAlert && (
          <div className="hud-skew">
            <div className="hud-chamfer-sm bg-[#080e1a]/88 border-l-2 border-amber-400 px-3.5 py-1 flex items-center gap-2 shadow-lg">
              <div className="hud-unskew flex items-center gap-2 text-xs font-bold tracking-wider uppercase">
                <span className="text-amber-400">{pickupAlert.tag}</span>
                <span className="text-white hud-text-shadow">{pickupAlert.text}</span>
                {pickupAlert.key && <Keycap label={pickupAlert.key} active />}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ==================== BOTTOM TACTICAL COMBAT RAIL ==================== */}
      <div className="flex items-end justify-between w-full gap-3">
        {/* BOTTOM-LEFT: Minimalist Gear Strip + Segmented Skewed Vitals with Damage Lag Trail */}
        <div className="flex flex-col gap-1.5 pointer-events-auto">
          {/* Ultra-Compact Gear Strip (ONLY displays active gear or wet alert — no bulky empty "Boş" boxes!) */}
          {(
            (myPlayer.scope && myPlayer.scope !== '1x') ||
            myPlayer.helmetLevel > 0 ||
            myPlayer.vestLevel > 0 ||
            myPlayer.isWet
          ) && (
            <div className="flex flex-wrap items-center gap-1.5 pl-1">
              {myPlayer.scope && myPlayer.scope !== '1x' && (
                <div className="hud-skew">
                  <div className="hud-chamfer-sm bg-[#0b1326]/85 border-l-2 border-indigo-400 px-2 py-0.5 flex items-center gap-1">
                    <div className="hud-unskew flex items-center gap-1 text-[10px] font-bold tracking-wider uppercase text-indigo-200">
                      <Crosshair className="w-3 h-3 text-indigo-400" />
                      <span>{SCOPES[myPlayer.scope]?.name || myPlayer.scope}</span>
                    </div>
                  </div>
                </div>
              )}

              {myPlayer.helmetLevel > 0 && HELMETS[myPlayer.helmetLevel] && (
                <div className="hud-skew">
                  <div className="hud-chamfer-sm bg-[#081a14]/85 border-l-2 border-emerald-400 px-2 py-0.5 flex items-center gap-1">
                    <div className="hud-unskew flex items-center gap-1 text-[10px] font-bold tracking-wider uppercase text-emerald-200">
                      <Shield className="w-3 h-3 text-emerald-400" />
                      <span>KASK LV{myPlayer.helmetLevel}</span>
                      <span className="text-emerald-400">+{HELMETS[myPlayer.helmetLevel].bonusHp}</span>
                    </div>
                  </div>
                </div>
              )}

              {myPlayer.vestLevel > 0 && ARMORS[myPlayer.vestLevel] && (
                <div className="hud-skew">
                  <div className="hud-chamfer-sm bg-[#071826]/85 border-l-2 border-sky-400 px-2 py-0.5 flex items-center gap-1">
                    <div className="hud-unskew flex items-center gap-1 text-[10px] font-bold tracking-wider uppercase text-sky-200">
                      <Shield className="w-3 h-3 text-sky-400 fill-sky-400/25" />
                      <span>YELEK LV{myPlayer.vestLevel}</span>
                    </div>
                  </div>
                </div>
              )}

              {myPlayer.isWet && (
                <div className="hud-skew">
                  <div className="hud-chamfer-sm bg-sky-950/90 border-l-2 border-cyan-300 px-2 py-0.5 animate-pulse">
                    <div className="hud-unskew flex items-center gap-1 text-[10px] font-bold tracking-wider uppercase text-cyan-200">
                      <Droplets className="w-3 h-3 text-cyan-300" />
                      <span>{myPlayer.inWater ? 'SUDA' : 'ISLAK'}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* MAIN VITALS PANEL (Chamfered 45deg + Skewed -6deg + Corner Brackets + Segmented Bars + Damage Lag Trail!) */}
          <div className="hud-skew">
            <div
              className={`hud-chamfer p-[1.5px] transition-all duration-150 ${
                isLowHp
                  ? 'bg-rose-500 shadow-[0_0_26px_rgba(244,63,94,0.5)]'
                  : 'bg-white/30 shadow-[0_10px_28px_rgba(0,0,0,0.6)]'
              }`}
            >
              <div
                className={`hud-chamfer hud-brackets relative w-64 sm:w-[292px] px-3.5 py-2.5 flex flex-col gap-2 ${
                  isLowHp ? 'bg-[#1f070c]/92' : 'bg-[#080d18]/88'
                }`}
                style={{ '--hud-bracket': isLowHp ? '#fb7185' : 'rgba(255,255,255,0.72)' }}
              >
                {/* Left Accent Bar */}
                <div
                  className={`absolute left-0 top-0 bottom-0 w-1 ${
                    isLowHp ? 'bg-rose-500 animate-pulse' : hpPct > 55 ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />

                <div className="hud-unskew flex flex-col gap-2">
                  {/* 1. HEALTH BAR (20-Segment Slanted + Delayed White/Amber Damage Lag Trail!) */}
                  <div>
                    <div className="flex items-end justify-between mb-1">
                      <div className="flex items-center gap-1.5">
                        <Heart
                          className={`w-3.5 h-3.5 ${
                            isLowHp ? 'text-rose-400 fill-rose-400 animate-pulse' : 'text-emerald-400 fill-emerald-400'
                          }`}
                        />
                        <span className="text-[10px] font-bold tracking-[0.14em] uppercase text-slate-300 hud-text-shadow">
                          CAN
                        </span>
                        {myPlayer.helmetLevel > 0 && HELMETS[myPlayer.helmetLevel] && (
                          <span className="text-[9px] font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-400/40 px-1">
                            +{HELMETS[myPlayer.helmetLevel].bonusHp}
                          </span>
                        )}
                      </div>
                      <div className="flex items-baseline gap-1">
                        <span
                          className={`font-hud-num text-3xl leading-none ${
                            isLowHp ? 'text-rose-400' : hpPct > 55 ? 'text-white' : 'text-amber-300'
                          }`}
                        >
                          {Math.round(myPlayer.hp)}
                        </span>
                        <span className="font-hud-num text-lg text-slate-400 leading-none">
                          /{Math.round(myPlayer.maxHp || 100)}
                        </span>
                      </div>
                    </div>

                    {/* Segmented Skewed Health Track */}
                    <div className="relative w-full h-3.5 bg-[#04070e] border border-white/15 overflow-hidden">
                      {/* Damage Lag / Trail Bar (White-Yellow delayed drain behind live HP!) */}
                      <div
                        className="absolute inset-y-0 left-0 bg-gradient-to-r from-amber-200 via-yellow-100 to-white transition-[width] duration-700 ease-out"
                        style={{ width: `${Math.max(hpPct, lagHpPct)}%` }}
                      />
                      {/* Live Health Fill */}
                      <div
                        className={`absolute inset-y-0 left-0 transition-[width] duration-100 ${
                          hpPct > 55
                            ? 'bg-gradient-to-r from-emerald-600 via-emerald-400 to-teal-300'
                            : hpPct > 28
                            ? 'bg-gradient-to-r from-amber-600 via-amber-400 to-yellow-300'
                            : 'bg-gradient-to-r from-rose-700 via-rose-500 to-red-400'
                        }`}
                        style={{ width: `${hpPct}%` }}
                      />
                      {/* Crisp 20-Segment Tactical Cut Overlay */}
                      <div className="absolute inset-0 hud-seg-grid-20 pointer-events-none" />
                    </div>
                  </div>

                  {/* 2. ARMOR / VEST BAR (10-Segment Tactical Cyan — shown when equipped) */}
                  {myPlayer.vestLevel > 0 && (
                    <div>
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="flex items-center gap-1 text-[9px] font-bold tracking-[0.14em] uppercase text-sky-300 hud-text-shadow">
                          <Shield className="w-3 h-3 text-sky-400" />
                          ZIRH LV{myPlayer.vestLevel}
                        </span>
                        <span className="font-hud-num text-lg text-sky-300 leading-none">
                          {Math.round(myPlayer.vest)}
                        </span>
                      </div>
                      <div className="relative w-full h-2 bg-[#04070e] border border-sky-400/25 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-sky-600 via-cyan-400 to-sky-300 transition-[width] duration-150"
                          style={{ width: `${vestPct}%` }}
                        />
                        <div className="absolute inset-0 hud-seg-grid-10 pointer-events-none" />
                      </div>
                    </div>
                  )}

                  {/* 3. ADRENALINE / ENERGY BAR (Bright Glowing Yellow-Orange Gradient + Segmented!) */}
                  <div>
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="flex items-center gap-1 text-[9px] font-bold tracking-[0.14em] uppercase text-amber-300 hud-text-shadow">
                        <Zap className="w-3 h-3 text-amber-400 fill-amber-400" />
                        ADRENALİN
                      </span>
                      <span className="font-hud-num text-lg text-amber-300 leading-none">
                        {Math.round(boostPct)}%
                      </span>
                    </div>
                    <div className="relative w-full h-2 bg-[#04070e] border border-amber-400/25 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-orange-500 via-amber-400 to-yellow-300 shadow-[0_0_12px_rgba(251,191,36,0.7)] transition-[width] duration-150"
                        style={{ width: `${boostPct}%` }}
                      />
                      <div className="absolute inset-0 hud-seg-grid-10 pointer-events-none" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* BOTTOM-CENTER: Ultra-Compact Chamfered Tactical Meds Strip */}
        <div className="flex flex-col items-center gap-1.5 pointer-events-auto">
          {/* Urgent Low-HP Quick-Heal Prompt (Only shown when HP <= 40 & not already healing) */}
          {isLowHp && !myPlayer.healingItem && (
            <div className="hud-skew">
              <div className="hud-chamfer-sm p-[1.5px] bg-rose-500 shadow-[0_0_20px_rgba(244,63,94,0.5)]">
                <div className="hud-chamfer-sm bg-[#21070d]/94 px-3 py-1 flex items-center gap-2.5">
                  <div className="hud-unskew flex items-center gap-2 text-[10px] font-bold tracking-wider uppercase">
                    <span className="text-rose-300 animate-pulse">KRİTİK CAN</span>
                    {(myPlayer.heals?.medkit || 0) > 0 && (
                      <button
                        type="button"
                        onClick={() => onUseHeal('medkit')}
                        className="flex items-center gap-1 text-emerald-300 hover:text-white cursor-pointer"
                      >
                        <Keycap label="5" active />
                        <span>İLK YARDIM</span>
                      </button>
                    )}
                    {(myPlayer.heals?.bandage || 0) > 0 && (
                      <button
                        type="button"
                        onClick={() => onUseHeal('bandage')}
                        className="flex items-center gap-1 text-emerald-300 hover:text-white cursor-pointer"
                      >
                        <Keycap label="4" active />
                        <span>SARGI</span>
                      </button>
                    )}
                    {(myPlayer.heals?.soda || 0) > 0 && (
                      <button
                        type="button"
                        onClick={() => onUseHeal('soda')}
                        className="flex items-center gap-1 text-amber-300 hover:text-white cursor-pointer"
                      >
                        <Keycap label="6" active />
                        <span>ENERJİ</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 3-Slot Compact Tactical Heal Rail ([4], [5], [6]) */}
          <div className="hud-skew">
            <div
              className={`hud-chamfer-sm p-[1px] ${
                isLowHp && ((myPlayer.heals?.medkit || 0) > 0 || (myPlayer.heals?.bandage || 0) > 0)
                  ? 'bg-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.4)]'
                  : 'bg-white/20'
              }`}
            >
              <div className="hud-chamfer-sm bg-[#070c16]/85 px-1.5 py-1 flex items-center gap-1.5">
                {[
                  { id: 'bandage', keyNum: '4', label: 'Sargı Bezi', count: myPlayer.heals?.bandage || 0, accent: 'text-emerald-300' },
                  { id: 'medkit', keyNum: '5', label: 'İlk Yardım', count: myPlayer.heals?.medkit || 0, accent: 'text-teal-300' },
                  { id: 'soda', keyNum: '6', label: 'Enerji İçeceği', count: myPlayer.heals?.soda || 0, accent: 'text-amber-300' }
                ].map(item => {
                  const hasItem = item.count > 0;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onUseHeal(item.id)}
                      title={`${item.label} [${item.keyNum}]`}
                      className={`hud-chamfer-sm px-2.5 py-1 flex items-center gap-1.5 transition cursor-pointer active:scale-95 ${
                        hasItem
                          ? 'bg-white/8 hover:bg-emerald-500/20 text-white border-b border-emerald-400/60'
                          : 'bg-transparent text-slate-500 opacity-45 hover:opacity-70'
                      }`}
                    >
                      <div className="hud-unskew flex items-center gap-1.5">
                        <Keycap label={item.keyNum} active={hasItem && isLowHp} />
                        <MedIcon type={item.id} className={`w-4 h-4 ${hasItem ? item.accent : 'text-slate-500'}`} />
                        <span className="font-hud-num text-xl leading-none text-white">
                          {item.count}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* BOTTOM-RIGHT: Tactical Arsenal, Mechanical Keycaps & Active Weapon Hero Dock */}
        <div className="flex flex-col items-end gap-1.5 pointer-events-auto">
          {/* Top Sub-Row: Contextual [F] Interact Prompt + Tactical Gadgets ([Q] Sis, [X] Şok, [T] Emote) */}
          <div className="flex items-center justify-end gap-1.5 flex-wrap">
            {/* Mechanical [F] Interact / Loot Prompt (prominent when target is nearby, compact otherwise) */}
            <button
              type="button"
              onClick={onPickup}
              className="hud-skew cursor-pointer active:scale-95 transition focus:outline-none"
              title="Yerden Al / Etkileş [F]"
            >
              <div
                className={`hud-chamfer-sm p-[1px] ${
                  interactTarget
                    ? 'bg-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.45)]'
                    : 'bg-white/20 hover:bg-white/40'
                }`}
              >
                <div
                  className={`hud-chamfer-sm px-2.5 py-1 flex items-center gap-1.5 ${
                    interactTarget ? 'bg-[#1a1305]/92 text-amber-200' : 'bg-[#070c16]/76 text-slate-300'
                  }`}
                >
                  <div className="hud-unskew flex items-center gap-1.5 text-[10px] font-bold tracking-wider uppercase">
                    <Keycap label="F" active={Boolean(interactTarget)} />
                    <Package className={`w-3.5 h-3.5 ${interactTarget ? 'text-amber-400' : 'text-slate-400'}`} />
                    <span className="hud-text-shadow max-w-[155px] truncate">
                      {interactTarget || 'AL / ETKİLEŞ'}
                    </span>
                  </div>
                </div>
              </div>
            </button>

            {/* Tactical Gadgets ([Q] Sis, [X] Şok) & [T] Emote — Unified Mechanical Keycap Rail */}
            {isAlive && showTacticalGadgets && (
              <>
                <button
                  type="button"
                  onClick={() => onSwitchSlot(activeSlot === 'smoke' ? 'primary' : 'smoke')}
                  title="Sis Bombası [Q]"
                  className="hud-skew cursor-pointer active:scale-95 transition focus:outline-none"
                >
                  <div className={`hud-chamfer-sm p-[1px] ${activeSlot === 'smoke' ? 'bg-white' : 'bg-white/25 hover:bg-white/50'}`}>
                    <div
                      className={`hud-chamfer-sm px-2 py-1 flex items-center gap-1.5 ${
                        activeSlot === 'smoke' ? 'bg-slate-200 text-slate-950' : 'bg-[#070c16]/82 text-slate-200'
                      }`}
                    >
                      <div className="hud-unskew flex items-center gap-1.5">
                        <Keycap label="Q" active={activeSlot === 'smoke'} />
                        <WeaponSilhouette weaponId="smoke" className="w-4 h-4" />
                        <span className="font-hud-num text-lg leading-none">
                          {myPlayer.smokeGrenades || 0}
                        </span>
                      </div>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onSwitchSlot(activeSlot === 'impulse' ? 'primary' : 'impulse')}
                  title="Şok / İtme Bombası [X]"
                  className="hud-skew cursor-pointer active:scale-95 transition focus:outline-none"
                >
                  <div className={`hud-chamfer-sm p-[1px] ${activeSlot === 'impulse' ? 'bg-cyan-300 shadow-[0_0_14px_rgba(34,211,238,0.5)]' : 'bg-cyan-400/35 hover:bg-cyan-300/70'}`}>
                    <div
                      className={`hud-chamfer-sm px-2 py-1 flex items-center gap-1.5 ${
                        activeSlot === 'impulse' ? 'bg-cyan-400 text-slate-950' : 'bg-[#07131c]/84 text-cyan-200'
                      }`}
                    >
                      <div className="hud-unskew flex items-center gap-1.5">
                        <Keycap label="X" active={activeSlot === 'impulse'} tone="cyan" />
                        <WeaponSilhouette weaponId="impulse" className="w-4 h-4" />
                        <span className="font-hud-num text-lg leading-none">
                          {myPlayer.impulseGrenades || 0}
                        </span>
                      </div>
                    </div>
                  </div>
                </button>
              </>
            )}

            {isAlive && showEmotes && (
              <div className="relative">
                <button
                  type="button"
                  onClick={onToggleEmoteMenu}
                  title="Tepki / Emote [T]"
                  className="hud-skew cursor-pointer active:scale-95 transition focus:outline-none"
                >
                  <div className="hud-chamfer-sm p-[1px] bg-amber-400/45 hover:bg-amber-300">
                    <div className="hud-chamfer-sm bg-[#090e19]/84 px-2 py-1 text-amber-300">
                      <div className="hud-unskew flex items-center gap-1">
                        <Keycap label="T" active={emoteMenuOpen} />
                        <Sparkles className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  </div>
                </button>
                {emoteMenuOpen && (
                  <div className="absolute bottom-10 right-0 flex gap-1 p-1.5 hud-chamfer bg-[#080d18]/95 border border-amber-400/60 shadow-2xl">
                    {SURVIVAL_EMOTES.map(em => (
                      <button
                        key={em.id}
                        type="button"
                        onClick={() => onTriggerEmote && onTriggerEmote(em.id)}
                        className="hud-chamfer-sm px-2.5 py-1 bg-slate-800/90 hover:bg-amber-500/25 border-b border-amber-400/50 text-[11px] font-bold text-white whitespace-nowrap cursor-pointer transition"
                      >
                        {em.icon} {em.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Primary Arsenal Loadout Row: Active Weapon Prominent Hero + Passive Slots Compact & Dimmed */}
          <div className="flex items-end gap-1.5 sm:gap-2">
            {/* Slot 3: Melee (Compact Tactical Slot) */}
            <button
              type="button"
              onClick={() => onSwitchSlot('melee')}
              title="Yumruk [3]"
              className={`hud-skew cursor-pointer transition focus:outline-none ${
                activeSlot === 'melee' ? 'opacity-100' : 'opacity-70 hover:opacity-100'
              }`}
            >
              <div className={`hud-chamfer-sm p-[1.5px] ${activeSlot === 'melee' ? 'bg-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.4)]' : 'bg-slate-500/40'}`}>
                <div className={`hud-chamfer-sm px-2 py-1.5 flex flex-col items-center justify-center min-w-[50px] ${activeSlot === 'melee' ? 'bg-[#171206]/92 text-amber-300' : 'bg-[#070b14]/82 text-slate-300'}`}>
                  <div className="hud-unskew flex flex-col items-center gap-1">
                    <Keycap label="3" active={activeSlot === 'melee'} />
                    <WeaponSilhouette weaponId="fists" className="w-5 h-5" />
                  </div>
                </div>
              </div>
            </button>

            {/* Slot 4: Frag Grenade [G] */}
            <button
              type="button"
              onClick={() => onSwitchSlot('grenade')}
              title="El Bombası [G]"
              className={`hud-skew cursor-pointer transition focus:outline-none ${
                activeSlot === 'grenade' ? 'opacity-100' : 'opacity-75 hover:opacity-100'
              }`}
            >
              <div className={`hud-chamfer-sm p-[1.5px] ${activeSlot === 'grenade' ? 'bg-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.45)]' : 'bg-slate-500/45'}`}>
                <div className={`hud-chamfer-sm px-2.5 py-1.5 min-w-[66px] ${activeSlot === 'grenade' ? 'bg-[#1a1105]/92 text-amber-300' : 'bg-[#070b14]/82 text-slate-200'}`}>
                  <div className="hud-unskew flex flex-col items-center gap-0.5">
                    <Keycap label="G" active={activeSlot === 'grenade'} />
                    <div className="flex items-center gap-1 mt-0.5">
                      <WeaponSilhouette weaponId="grenade" className="w-4 h-4" />
                      <span className={`font-hud-num text-xl leading-none ${(myPlayer.grenades || 0) > 0 ? 'text-amber-300' : 'text-slate-500'}`}>
                        {myPlayer.grenades || 0}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </button>

            {/* Weapon Slots 1 & 2 — Active Weapon Renders Hero-Sized, Passive Renders Compact! */}
            {renderGunSlot('secondary', '2', secondaryW, isSecondaryActive)}
            {renderGunSlot('primary', '1', primaryW, isPrimaryActive)}

            {/* Quick Reload Mechanical Keycap Button [R] */}
            {activeWeapon && !activeWeapon.isMelee && (
              <button
                type="button"
                onClick={onReload}
                title="Şarjör Değiştir [R]"
                className="hud-skew cursor-pointer active:scale-95 transition focus:outline-none"
              >
                <div className="hud-chamfer-sm p-[1px] bg-white/30 hover:bg-amber-400">
                  <div className="hud-chamfer-sm bg-[#070c16]/88 px-2 py-2 flex flex-col items-center justify-center gap-1">
                    <div className="hud-unskew flex flex-col items-center gap-1">
                      <RotateCcw className={`w-4 h-4 ${activeWeapon.isReloading ? 'animate-spin text-amber-400' : 'text-slate-200'}`} />
                      <Keycap label="R" active={Boolean(activeWeapon.isReloading)} />
                    </div>
                  </div>
                </div>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default React.memo(SurvivalHUD);
