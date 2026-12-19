import React, { useState, useEffect } from 'react';
import { useGame } from '../../context/GameContext';
import { DEFAULT_SURVIVAL_FEATURES, normalizeBotMix } from '../../../server/survivalLogic';
import { X, Flame, Swords, Check, Bot, Sliders, Minus, Plus } from 'lucide-react';

const FEATURE_LIST = [
  { key: 'scooters', label: '🛴 Elektrikli 3D Scooterlar (A)' },
  { key: 'randomZone', label: '🎯 Rastgele Noktaya Daralan Alan (B)' },
  { key: 'biomesAndRoads', label: '🗺️ Temalı Bölgeler & Yollar (1)' },
  { key: 'jumpPads', label: '🚀 Zıplama Pedleri / Jump Pads (2)' },
  { key: 'airdrops', label: '📦 Paraşütlü Airdrop + AWM/RPG (4)' },
  { key: 'tacticalGrenades', label: '🌫️ Sis & Şok Bombaları (5)' },
  { key: 'aiBots', label: '🤖 Akıllı AI Botlar (6)' },
  { key: 'bombardment', label: '💣 Bombardıman Etkinliği (7)' },
  { key: 'audioAndEmotes', label: '🔊 Ses Efektleri, Emote & Şapkalar (8)' },
  { key: 'landmarks', label: '🏛️ Dünya İkonları (Boğaz, Trevi, Eyfel...)' }
];

export default function SurvivalConfigModal({ isOpen, onClose }) {
  const { room, player, updateSurvivalConfig } = useGame();
  const isHost = player?.isHost;

  const currentConfig = room?.survivalConfig || {
    mode: 'battle_royale',
    matchDuration: 180,
    botCount: 5,
    botMix: { easy: 2, medium: 2, hard: 1 },
    features: { ...DEFAULT_SURVIVAL_FEATURES }
  };

  const [mode, setMode] = useState(currentConfig.mode || 'battle_royale');
  const [matchDuration, setMatchDuration] = useState(currentConfig.matchDuration || 180);
  const [botCount, setBotCount] = useState(currentConfig.botCount ?? 5);
  const [botMix, setBotMix] = useState(() => normalizeBotMix(currentConfig.botCount ?? 5, currentConfig.botMix));
  const [features, setFeatures] = useState({
    ...DEFAULT_SURVIVAL_FEATURES,
    ...(currentConfig.features || {})
  });

  useEffect(() => {
    if (isOpen && room?.survivalConfig) {
      const nextCount = room.survivalConfig.botCount ?? 5;
      setMode(room.survivalConfig.mode || 'battle_royale');
      setMatchDuration(room.survivalConfig.matchDuration || 180);
      setBotCount(nextCount);
      setBotMix(normalizeBotMix(nextCount, room.survivalConfig.botMix));
      setFeatures({ ...DEFAULT_SURVIVAL_FEATURES, ...(room.survivalConfig.features || {}) });
    }
  }, [isOpen, room?.survivalConfig]);

  if (!isOpen) return null;

  const handleSelectBotCount = (val) => {
    if (!isHost) return;
    setBotCount(val);
    setBotMix(prev => normalizeBotMix(val, val === 0 ? null : prev));
  };

  const adjustTier = (tierKey, delta) => {
    if (!isHost || botCount <= 0) return;
    setBotMix(prev => {
      const next = { ...prev };
      if (delta > 0) {
        if (next[tierKey] >= botCount) return prev;
        // Borrow 1 from sibling tier (prefer medium, then easy, then hard)
        const donors = ['medium', 'easy', 'hard'].filter(k => k !== tierKey && next[k] > 0);
        if (donors.length === 0) return prev;
        next[tierKey] += 1;
        next[donors[0]] -= 1;
      } else if (delta < 0) {
        if (next[tierKey] <= 0) return prev;
        // Give 1 to sibling tier (prefer medium, or easy if decrementing medium)
        const receiver = tierKey === 'medium' ? 'easy' : 'medium';
        next[tierKey] -= 1;
        next[receiver] += 1;
      }
      return next;
    });
  };

  const applyMixPreset = (preset) => {
    if (!isHost || botCount <= 0) return;
    if (preset === 'balanced') setBotMix(normalizeBotMix(botCount, null));
    else if (preset === 'easy') setBotMix({ easy: botCount, medium: 0, hard: 0 });
    else if (preset === 'medium') setBotMix({ easy: 0, medium: botCount, hard: 0 });
    else if (preset === 'hard') setBotMix({ easy: 0, medium: 0, hard: botCount });
  };

  const toggleFeature = (key) => {
    if (!isHost) return;
    setFeatures(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSave = () => {
    if (!isHost) {
      onClose();
      return;
    }
    updateSurvivalConfig({ mode, matchDuration, botCount, botMix: normalizeBotMix(botCount, botMix), features });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-fade-in overflow-y-auto">
      <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col p-6 text-slate-800 animate-scale-up my-auto max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🧊</span>
            <div>
              <h2 className="font-heading font-black text-xl text-slate-900 leading-tight">
                Survival & 3D Ayarları
              </h2>
              <p className="text-xs text-slate-500">Mod, Bot Sayısı & Aç/Kapat Özellik Bayrakları</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Selector */}
        <div className="mb-4">
          <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-2">
            Oyun Modu:
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={!isHost}
              onClick={() => setMode('battle_royale')}
              className={`p-3 rounded-2xl border-2 text-left transition flex flex-col justify-between cursor-pointer ${
                mode === 'battle_royale'
                  ? 'border-emerald-500 bg-emerald-50/70 shadow-xs'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <Flame className="w-4 h-4 text-emerald-600" />
                {mode === 'battle_royale' && <span className="w-2 h-2 rounded-full bg-emerald-500" />}
              </div>
              <div>
                <span className="font-heading font-black text-sm text-slate-900 block">Alan Modu</span>
                <span className="text-[11px] text-slate-500 leading-tight block">Kızıl gaz daralır, sona kalan kazanır!</span>
              </div>
            </button>

            <button
              type="button"
              disabled={!isHost}
              onClick={() => setMode('deathmatch')}
              className={`p-3 rounded-2xl border-2 text-left transition flex flex-col justify-between cursor-pointer ${
                mode === 'deathmatch'
                  ? 'border-amber-500 bg-amber-50/70 shadow-xs'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <Swords className="w-4 h-4 text-amber-600" />
                {mode === 'deathmatch' && <span className="w-2 h-2 rounded-full bg-amber-500" />}
              </div>
              <div>
                <span className="font-heading font-black text-sm text-slate-900 block">Maç Modu</span>
                <span className="text-[11px] text-slate-500 leading-tight block">Süre boyunca en çok leş alan kazanır!</span>
              </div>
            </button>
          </div>
        </div>

        {/* Match Duration (Deathmatch) */}
        {mode === 'deathmatch' && (
          <div className="mb-4">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-2">
              Maç Süresi:
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[{ label: '2 Dakika', val: 120 }, { label: '3 Dakika', val: 180 }, { label: '5 Dakika', val: 300 }].map(opt => (
                <button
                  key={opt.val}
                  type="button"
                  disabled={!isHost}
                  onClick={() => setMatchDuration(opt.val)}
                  className={`py-2 px-3 rounded-xl border-2 text-center text-xs font-bold transition cursor-pointer ${
                    matchDuration === opt.val
                      ? 'border-amber-500 bg-amber-50 text-amber-900'
                      : 'border-slate-200 hover:border-slate-300 text-slate-600 bg-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* AI Bot Count & Difficulty Mix Selector (Feature 6) */}
        <div className="mb-4">
          <label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5 mb-2">
            <Bot className="w-3.5 h-3.5 text-cyan-600" />
            <span>Akıllı AI Bot Sayısı & Seviye Dağılımı:</span>
          </label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: 'Bot Yok (0)', val: 0 },
              { label: '5 Bot', val: 5 },
              { label: '10 Bot', val: 10 }
            ].map(opt => (
              <button
                key={opt.val}
                type="button"
                disabled={!isHost}
                onClick={() => handleSelectBotCount(opt.val)}
                className={`py-2 px-3 rounded-xl border-2 text-center text-xs font-bold transition cursor-pointer ${
                  botCount === opt.val
                    ? 'border-cyan-500 bg-cyan-50 text-cyan-900 shadow-2xs'
                    : 'border-slate-200 hover:border-slate-300 text-slate-600 bg-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {botCount > 0 && features.aiBots !== false && (
            <div className="mt-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-2.5">
              {/* Quick Presets */}
              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                <span className="text-[11px] font-bold text-slate-600">
                  {botCount} Botun Seviyesi:
                </span>
                <div className="flex items-center gap-1 flex-wrap">
                  {[
                    { id: 'balanced', label: '⚖️ Dengeli' },
                    { id: 'easy', label: '🟢 Hepsi Düşük' },
                    { id: 'medium', label: '🟡 Hepsi Orta' },
                    { id: 'hard', label: '🔴 Hepsi İyi' }
                  ].map(pr => (
                    <button
                      key={pr.id}
                      type="button"
                      disabled={!isHost}
                      onClick={() => applyMixPreset(pr.id)}
                      className="px-2 py-0.5 rounded-lg bg-white hover:bg-cyan-50 border border-slate-200 text-[10px] font-bold text-slate-700 transition cursor-pointer disabled:opacity-50"
                    >
                      {pr.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Visual Proportions Bar */}
              <div className="w-full h-2.5 rounded-full overflow-hidden bg-slate-200 flex">
                {botMix.easy > 0 && (
                  <div
                    className="h-full bg-emerald-500 transition-all duration-200"
                    style={{ width: `${(botMix.easy / botCount) * 100}%` }}
                  />
                )}
                {botMix.medium > 0 && (
                  <div
                    className="h-full bg-amber-400 transition-all duration-200"
                    style={{ width: `${(botMix.medium / botCount) * 100}%` }}
                  />
                )}
                {botMix.hard > 0 && (
                  <div
                    className="h-full bg-rose-500 transition-all duration-200"
                    style={{ width: `${(botMix.hard / botCount) * 100}%` }}
                  />
                )}
              </div>

              {/* 3 Individual Tier Steppers */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { key: 'easy', label: 'Düşük', icon: '🟢', desc: 'Rahat / Yavaş', ring: 'border-emerald-200 bg-emerald-50/70', text: 'text-emerald-800' },
                  { key: 'medium', label: 'Orta', icon: '🟡', desc: 'Dengeli Taktik', ring: 'border-amber-200 bg-amber-50/70', text: 'text-amber-800' },
                  { key: 'hard', label: 'İyi', icon: '🔴', desc: 'Keskin / Pro', ring: 'border-rose-200 bg-rose-50/70', text: 'text-rose-800' }
                ].map(tier => (
                  <div
                    key={tier.key}
                    className={`rounded-xl border p-2 flex flex-col items-center justify-between ${tier.ring}`}
                  >
                    <div className="text-center mb-1.5">
                      <div className={`text-xs font-black ${tier.text}`}>
                        {tier.icon} {tier.label}
                      </div>
                      <div className="text-[9px] font-semibold text-slate-500 leading-tight">{tier.desc}</div>
                    </div>
                    <div className="flex items-center justify-between w-full gap-1">
                      <button
                        type="button"
                        disabled={!isHost || botMix[tier.key] <= 0}
                        onClick={() => adjustTier(tier.key, -1)}
                        className="w-6 h-6 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 disabled:opacity-35 cursor-pointer transition"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className={`font-heading font-black text-base tabular-nums ${tier.text}`}>
                        {botMix[tier.key]}
                      </span>
                      <button
                        type="button"
                        disabled={!isHost || botMix[tier.key] >= botCount}
                        onClick={() => adjustTier(tier.key, 1)}
                        className="w-6 h-6 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 disabled:opacity-35 cursor-pointer transition"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Modular Feature Toggles (Enable/Disable individually!) */}
        <div className="mb-5">
          <label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5 mb-2">
            <Sliders className="w-3.5 h-3.5 text-indigo-600" />
            <span>Modüler Özellikler (İstediğini Aç / Kapat):</span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
            {FEATURE_LIST.map(f => {
              const active = Boolean(features[f.key]);
              return (
                <button
                  key={f.key}
                  type="button"
                  disabled={!isHost}
                  onClick={() => toggleFeature(f.key)}
                  className={`flex items-center justify-between px-2.5 py-2 rounded-xl border text-left text-[11px] font-bold transition cursor-pointer ${
                    active
                      ? 'bg-white border-cyan-400 text-slate-800 shadow-2xs'
                      : 'bg-slate-100/70 border-slate-200 text-slate-400 line-through'
                  }`}
                >
                  <span className="truncate pr-1">{f.label}</span>
                  <span className={`px-1.5 py-0.5 rounded-md text-[9px] font-black shrink-0 ${
                    active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'
                  }`}>
                    {active ? 'AÇIK' : 'KAPALI'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-heading font-bold text-xs transition cursor-pointer"
          >
            Vazgeç
          </button>
          {isHost && (
            <button
              type="button"
              onClick={handleSave}
              className="flex-1 py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-heading font-bold text-xs shadow-md shadow-blue-500/20 active:scale-95 transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              Kaydet
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
