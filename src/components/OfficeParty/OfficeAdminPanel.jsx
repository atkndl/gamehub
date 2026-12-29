import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles, Plus, Trash2, Save, ArrowLeft, Upload, Users,
  MessageSquareQuote, Image as ImageIcon, Type, Trophy,
  Download, FolderUp, Check, Copy, Wand2, SlidersHorizontal, RefreshCw
} from 'lucide-react';
import {
  syncAndFetchOfficeSets,
  saveOfficeSet,
  removeOfficeSet,
  mirrorServerSetsLocally,
  processPortraitFile,
  regenerateSilhouetteFromPhoto
} from '../../utils/officePartyClientStore';
import { socket } from '../../socket';

const TABS = [
  { id: 'roster', label: 'Kadro', icon: Users },
  { id: 'whoAmI', label: 'Ben Kimim', icon: MessageSquareQuote },
  { id: 'whoAmIPhoto', label: 'Resimli', icon: ImageIcon },
  { id: 'wordlairon', label: 'Wordlairon', icon: Type },
  { id: 'awards', label: 'Enler', icon: Trophy }
];

function createEmptySet(name = 'Yeni Yılbaşı Seti 2026 🎄') {
  return {
    id: `set-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    description: 'Ofis Yılbaşı Özel oyun seti',
    updatedAt: Date.now(),
    roster: [],
    whoAmI: [],
    whoAmIPhoto: [],
    wordlaironWords: [],
    officeAwards: {
      candidates: [],
      topics: []
    }
  };
}

export default function OfficeAdminPanel({ onBack }) {
  const [sets, setSets] = useState([]);
  const [selectedSetId, setSelectedSetId] = useState('');
  const [draft, setDraft] = useState(null);
  const [activeTab, setActiveTab] = useState('whoAmI');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);

  // Quick-add form states
  const [rosterInput, setRosterInput] = useState('');
  const [newQuote, setNewQuote] = useState('');
  const [newQuoteOpts, setNewQuoteOpts] = useState(['', '', '', '']);
  const [newQuoteCorrect, setNewQuoteCorrect] = useState(0);

  const [newPhotoData, setNewPhotoData] = useState('');
  const [newSilhouetteData, setNewSilhouetteData] = useState('');
  const [newPhotoHint, setNewPhotoHint] = useState('');
  const [newPhotoThreshold, setNewPhotoThreshold] = useState(48);
  const [newPhotoOpts, setNewPhotoOpts] = useState(['', '', '', '']);
  const [newPhotoCorrect, setNewPhotoCorrect] = useState(0);
  const [processingPhoto, setProcessingPhoto] = useState(false);

  const [wordBulkInput, setWordBulkInput] = useState('');
  const [newAwardTitle, setNewAwardTitle] = useState('');
  const [newAwardEmoji, setNewAwardEmoji] = useState('🏆');
  const [newCandidateInput, setNewCandidateInput] = useState('');

  const importFileRef = useRef(null);
  const photoInputRef = useRef(null);
  const autoSaveTimerRef = useRef(null);
  const draftRef = useRef(null);
  draftRef.current = draft;

  const flash = (msg, tone = 'ok') => {
    setStatusMsg({ msg, tone });
    setTimeout(() => {
      setStatusMsg(prev => (prev?.msg === msg ? null : prev));
    }, 2800);
  };

  useEffect(() => {
    let alive = true;
    setLoading(true);
    syncAndFetchOfficeSets()
      .then(list => {
        if (!alive) return;
        setSets(list);
        if (list.length > 0) {
          setSelectedSetId(list[0].id);
          setDraft(structuredClone(list[0]));
        } else {
          const fresh = createEmptySet();
          setSets([fresh]);
          setSelectedSetId(fresh.id);
          setDraft(fresh);
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    // Live cross-device sync when another device updates a set!
    const handleRemoteSetsUpdated = (remoteSets) => {
      if (!alive || !Array.isArray(remoteSets) || remoteSets.length === 0) return;
      mirrorServerSetsLocally(remoteSets).catch(() => {});
      setSets(remoteSets);
    };
    socket.on('office_sets_updated', handleRemoteSetsUpdated);

    return () => {
      alive = false;
      clearTimeout(autoSaveTimerRef.current);
      socket.off('office_sets_updated', handleRemoteSetsUpdated);
    };
  }, []);

  const persistSet = async (target, silent = false) => {
    if (!target) return;
    setSaving(true);
    try {
      const saved = await saveOfficeSet(target);
      setSets(prev => {
        const exists = prev.some(s => s.id === saved.id);
        const next = exists ? prev.map(s => (s.id === saved.id ? saved : s)) : [saved, ...prev];
        return next.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      });
      setSelectedSetId(saved.id);
      setDirty(false);
      if (!silent) flash('Tüm cihazlara kaydedildi ✅');
    } catch (err) {
      flash(err.message || 'Sunucuya kaydedilemedi — bağlantıyı kontrol et!', 'err');
    } finally {
      setSaving(false);
    }
  };

  const updateDraft = (updater) => {
    setDraft(prev => {
      if (!prev) return prev;
      const next = typeof updater === 'function' ? updater(prev) : updater;
      // Schedule automatic background save to server so you NEVER lose changes across devices!
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = setTimeout(() => {
        persistSet(next, true);
      }, 550);
      return next;
    });
    setDirty(true);
  };

  const handleSelectSet = (id) => {
    clearTimeout(autoSaveTimerRef.current);
    if (dirty && draftRef.current) {
      persistSet(draftRef.current, true);
    }
    const found = sets.find(s => s.id === id);
    if (!found) return;
    setSelectedSetId(id);
    setDraft(structuredClone(found));
    setDirty(false);
  };

  const handleSave = async (customSet = null) => {
    clearTimeout(autoSaveTimerRef.current);
    const target = customSet || draft;
    if (!target) return;
    await persistSet(target, false);
    if (customSet) {
      setDraft(structuredClone(customSet));
    }
  };

  const handleCreateNewSet = async () => {
    const fresh = createEmptySet(`Ofis Seti ${sets.length + 1} 🎄`);
    await handleSave(fresh);
    flash('Yeni oyun seti oluşturuldu! 🎄');
  };

  const handleDuplicateSet = async () => {
    if (!draft) return;
    const copy = {
      ...structuredClone(draft),
      id: `set-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${draft.name} (Kopya)`,
      updatedAt: Date.now()
    };
    await handleSave(copy);
    flash('Set kopyalandı! 📋');
  };

  const handleDeleteSet = async () => {
    if (!draft || sets.length <= 1) {
      flash('En az 1 oyun seti kalmalıdır.', 'err');
      return;
    }
    if (!window.confirm(`"${draft.name}" setini silmek istediğine emin misin?`)) return;
    const delId = draft.id;
    await removeOfficeSet(delId);
    const remaining = sets.filter(s => s.id !== delId);
    setSets(remaining);
    if (remaining[0]) {
      setSelectedSetId(remaining[0].id);
      setDraft(structuredClone(remaining[0]));
    }
    setDirty(false);
    flash('Set silindi.');
  };

  const handleExportJson = () => {
    if (!draft) return;
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${draft.name.replace(/[^a-zA-Z0-9ğüşöçıİĞÜŞÖÇ_-]+/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flash('Set JSON olarak indirildi! 📥');
  };

  const handleImportJson = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const imported = {
        ...createEmptySet(parsed.name || 'İçe Aktarılan Set'),
        ...parsed,
        id: parsed.id || `set-${Date.now()}`,
        updatedAt: Date.now()
      };
      await handleSave(imported);
      flash('Set başarıyla içe aktarıldı! 🚀');
    } catch {
      flash('Geçersiz JSON dosyası.', 'err');
    } finally {
      e.target.value = '';
    }
  };

  // Helper: Pick 3 random wrong options from Roster around the chosen correct person!
  const fillOptionsFromRoster = (currentOpts, correctIdx, setOptsFn) => {
    const roster = draft?.roster || [];
    if (roster.length < 2) {
      flash('Önce "Kadro" sekmesinden en az 4 ofis ismi ekle!', 'err');
      return;
    }
    const chosen = currentOpts[correctIdx]?.trim();
    const pool = roster.filter(n => n !== chosen);
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const next = [...currentOpts];
    if (!chosen && shuffled.length > 0) {
      next[correctIdx] = shuffled.shift();
    }
    for (let i = 0; i < 4; i++) {
      if (i === correctIdx) continue;
      if (!next[i]?.trim() || !roster.includes(next[i])) {
        next[i] = shuffled.shift() || next[i] || '';
      }
    }
    setOptsFn(next);
  };

  // ---- TAB 0: ROSTER ----
  const handleAddRoster = () => {
    const names = rosterInput
      .split(/[\n,;]+/)
      .map(s => s.trim())
      .filter(Boolean);
    if (!names.length) return;
    updateDraft(prev => {
      const merged = [...new Set([...(prev.roster || []), ...names])];
      const mergedCand = [...new Set([...(prev.officeAwards?.candidates || []), ...names])];
      return {
        ...prev,
        roster: merged,
        officeAwards: {
          ...(prev.officeAwards || { topics: [] }),
          candidates: mergedCand
        }
      };
    });
    setRosterInput('');
  };

  const handleRemoveRoster = (name) => {
    updateDraft(prev => ({
      ...prev,
      roster: (prev.roster || []).filter(n => n !== name)
    }));
  };

  // ---- TAB 1: BEN KİMİM ----
  const handleAddWhoAmI = () => {
    const q = newQuote.trim();
    const cleanOpts = newQuoteOpts.map(o => o.trim());
    if (!q) return flash('Lütfen ofis cümlesini yaz.', 'err');
    if (cleanOpts.filter(Boolean).length < 2) return flash('En az 2 şık doldurmalısın (önerilen: 4 şık).', 'err');
    if (!cleanOpts[newQuoteCorrect]) return flash('Doğru şık boş olamaz.', 'err');

    updateDraft(prev => ({
      ...prev,
      whoAmI: [
        ...(prev.whoAmI || []),
        {
          id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          quote: q,
          options: cleanOpts,
          correctIndex: newQuoteCorrect
        }
      ]
    }));
    setNewQuote('');
    setNewQuoteOpts(['', '', '', '']);
    setNewQuoteCorrect(0);
    flash('Soru listeye eklendi! Kaydetmeyi unutma ✨');
  };

  // ---- TAB 2: BEN KİMİM RESİMLİ ----
  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessingPhoto(true);
    try {
      const { photoData, silhouetteData } = await processPortraitFile(file, newPhotoThreshold);
      setNewPhotoData(photoData);
      setNewSilhouetteData(silhouetteData);
    } catch (err) {
      flash(err.message || 'Fotoğraf işlenemedi.', 'err');
    } finally {
      setProcessingPhoto(false);
      e.target.value = '';
    }
  };

  const handleThresholdChange = async (val) => {
    const num = Number(val);
    setNewPhotoThreshold(num);
    if (!newPhotoData) return;
    try {
      const sil = await regenerateSilhouetteFromPhoto(newPhotoData, num);
      setNewSilhouetteData(sil);
    } catch {}
  };

  const handleAddPhotoQuestion = () => {
    if (!newPhotoData) return flash('Önce bir portre fotoğrafı yükle.', 'err');
    const cleanOpts = newPhotoOpts.map(o => o.trim());
    if (cleanOpts.filter(Boolean).length < 2) return flash('En az 2 isim şıkkı gir (önerilen: 4).', 'err');
    if (!cleanOpts[newPhotoCorrect]) return flash('Doğru isim şıkkı boş olamaz.', 'err');

    updateDraft(prev => ({
      ...prev,
      whoAmIPhoto: [
        ...(prev.whoAmIPhoto || []),
        {
          id: `pq-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          hint: newPhotoHint.trim(),
          photoData: newPhotoData,
          silhouetteData: newSilhouetteData || newPhotoData,
          options: cleanOpts,
          correctIndex: newPhotoCorrect
        }
      ]
    }));
    setNewPhotoData('');
    setNewSilhouetteData('');
    setNewPhotoHint('');
    setNewPhotoOpts(['', '', '', '']);
    setNewPhotoCorrect(0);
    flash('Resimli silüet sorusu eklendi! 🎭');
  };

  // ---- TAB 3: WORDLAIRON ----
  const handleAddWords = () => {
    const words = wordBulkInput
      .split(/[\s,;]+/)
      .map(w => w.trim().toLocaleUpperCase('tr-TR').replace(/[^A-ZÇĞİÖŞÜ]/g, ''))
      .filter(w => w.length >= 3 && w.length <= 12);
    if (!words.length) return flash('3-12 harfli Türkçe ofis kelimeleri yaz (Örn: KAHVE, MESAİ, RAPOR).', 'err');
    updateDraft(prev => ({
      ...prev,
      wordlaironWords: [...new Set([...(prev.wordlaironWords || []), ...words])]
    }));
    setWordBulkInput('');
    flash(`${words.length} kelime havuza eklendi!`);
  };

  // ---- TAB 4: OFİSİN ENLERİ ----
  const handleAddAwardTopic = () => {
    const t = newAwardTitle.trim();
    if (!t) return flash('Ödül başlığı yaz (Örn: En Çok Kahve İçen).', 'err');
    updateDraft(prev => ({
      ...prev,
      officeAwards: {
        candidates: prev.officeAwards?.candidates || prev.roster || [],
        topics: [
          ...(prev.officeAwards?.topics || []),
          { id: `t-${Date.now()}`, title: t, emoji: newAwardEmoji || '🏆' }
        ]
      }
    }));
    setNewAwardTitle('');
  };

  const handleAddAwardCandidates = () => {
    const names = newCandidateInput.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
    if (!names.length) return;
    updateDraft(prev => ({
      ...prev,
      officeAwards: {
        ...(prev.officeAwards || { topics: [] }),
        candidates: [...new Set([...(prev.officeAwards?.candidates || []), ...names])]
      }
    }));
    setNewCandidateInput('');
  };

  const panelUrl = typeof window !== 'undefined' ? `${window.location.origin}/yilbasi-panel` : '/yilbasi-panel';

  if (loading || !draft) {
    return (
      <div className="min-h-[100dvh] bg-slate-950 text-white flex flex-col items-center justify-center gap-3 p-6">
        <div className="w-10 h-10 rounded-full border-4 border-amber-400 border-t-transparent animate-spin" />
        <p className="font-heading font-bold text-sm text-amber-300">Yılbaşı Yönetim Paneli Yükleniyor...</p>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-gradient-to-b from-slate-950 via-[#0e1525] to-slate-950 text-white pb-20">
      {/* Sticky Top Command Bar */}
      <header className="sticky top-0 z-30 bg-slate-950/92 backdrop-blur-md border-b border-amber-500/25 px-3 sm:px-6 py-3">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer shrink-0"
              title="Ana Sayfaya Dön"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-lg">🎄</span>
                <h1 className="font-heading font-black text-sm sm:text-lg text-amber-300 truncate">
                  OFİS YILBAŞI PANELİ
                </h1>
                <span className="hidden sm:inline text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300">
                  ÜYELİKSİZ • CANLI KAYIT
                </span>
              </div>
              <p className="text-[10px] sm:text-xs text-slate-400 truncate">
                Direkt Link: <span className="font-mono text-amber-200/90">{panelUrl}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(panelUrl);
                flash('Panel linki kopyalandı! 🔗');
              }}
              className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-[11px] font-bold text-slate-200 flex items-center gap-1 cursor-pointer"
              title="Panel Linkini Kopyala"
            >
              <Copy className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Linki Kopyala</span>
            </button>

            <button
              type="button"
              onClick={() => handleSave()}
              disabled={saving}
              className={`px-3.5 py-2 rounded-xl font-heading font-black text-xs flex items-center gap-1.5 shadow-lg transition cursor-pointer active:scale-95 ${
                dirty
                  ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 animate-pulse'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
              }`}
            >
              {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>{saving ? 'Kaydediliyor...' : dirty ? 'Değişiklikleri Kaydet*' : 'Kaydedildi ✓'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Toast Status */}
      {statusMsg && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl shadow-2xl border text-xs font-black flex items-center gap-2 whitespace-nowrap bg-slate-900/95 border-amber-400/70 text-amber-200">
          <span>{statusMsg.tone === 'err' ? '⚠️' : '✨'}</span>
          <span>{statusMsg.msg}</span>
        </div>
      )}

      <div className="max-w-5xl mx-auto px-3 sm:px-6 pt-4 space-y-4">
        {/* GAME SET SELECTOR & MANAGEMENT CARD */}
        <section className="rounded-2xl bg-slate-900/90 border border-white/10 p-3.5 sm:p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-1 min-w-[200px]">
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
              <select
                value={selectedSetId}
                onChange={(e) => handleSelectSet(e.target.value)}
                className="flex-1 bg-slate-950 border border-amber-400/40 rounded-xl px-3 py-2 text-xs sm:text-sm font-bold text-white focus:outline-none focus:border-amber-400"
              >
                {sets.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({(s.whoAmI?.length || 0)} Söz • {(s.whoAmIPhoto?.length || 0)} Resim • {(s.wordlaironWords?.length || 0)} Kelime • {(s.officeAwards?.topics?.length || 0)} Enler)
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={handleCreateNewSet}
                className="px-2.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Yeni Set</span>
              </button>
              <button
                type="button"
                onClick={handleDuplicateSet}
                className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                title="Bu Seti Kopyala"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                title="Yedek İndir (.json)"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => importFileRef.current?.click()}
                className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                title="Yedek Yükle (.json)"
              >
                <FolderUp className="w-3.5 h-3.5" />
              </button>
              <input
                ref={importFileRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportJson}
                className="hidden"
              />
              {sets.length > 1 && (
                <button
                  type="button"
                  onClick={handleDeleteSet}
                  className="px-2.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-500/40 text-rose-300 text-xs font-bold cursor-pointer"
                  title="Seti Sil"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={draft.name}
              onChange={(e) => updateDraft(p => ({ ...p, name: e.target.value }))}
              placeholder="Set Adı (Örn: 2026 Yılbaşı Ofis Seti)"
              className="w-full bg-slate-950/80 border border-white/15 rounded-xl px-3 py-2 text-xs sm:text-sm font-bold text-white focus:border-amber-400 focus:outline-none"
            />
            <input
              type="text"
              value={draft.description || ''}
              onChange={(e) => updateDraft(p => ({ ...p, description: e.target.value }))}
              placeholder="Kısa açıklama (opsiyonel)"
              className="w-full bg-slate-950/80 border border-white/15 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-300 focus:border-amber-400 focus:outline-none"
            />
          </div>
        </section>

        {/* NAVIGATION TABS */}
        <div className="grid grid-cols-5 gap-1.5 bg-slate-900/90 p-1.5 rounded-2xl border border-white/10">
          {TABS.map(tab => {
            const Icon = tab.icon;
            const count =
              tab.id === 'roster' ? (draft.roster?.length || 0)
              : tab.id === 'whoAmI' ? (draft.whoAmI?.length || 0)
              : tab.id === 'whoAmIPhoto' ? (draft.whoAmIPhoto?.length || 0)
              : tab.id === 'wordlairon' ? (draft.wordlaironWords?.length || 0)
              : (draft.officeAwards?.topics?.length || 0);
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-2 px-1.5 rounded-xl flex flex-col sm:flex-row items-center justify-center gap-1 text-[10px] sm:text-xs font-black transition cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 shadow-md'
                    : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{tab.label}</span>
                <span className={`text-[9px] px-1.5 rounded-full font-mono ${active ? 'bg-slate-950/20 text-slate-950' : 'bg-white/10 text-amber-300'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* ==================== TAB 0: OFİS KADROSU ==================== */}
        {activeTab === 'roster' && (
          <section className="rounded-2xl bg-slate-900/90 border border-white/10 p-4 space-y-4">
            <div>
              <h2 className="font-heading font-black text-base text-amber-300">👥 Ofis İsim Havuzu (Ortak Kadro)</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Ofisteki herkesin adını buraya bir kere yaz — hem <strong>Ben Kimim</strong> şıklarını tek tıkla doldururken hem de <strong>Ofisin Enleri</strong> adaylarında otomatik kullanılır!
              </p>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={rosterInput}
                onChange={(e) => setRosterInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddRoster())}
                placeholder="İsimleri virgülle ayırarak yaz (Örn: Ali, Veli, Zeynep, Mert)"
                className="flex-1 bg-slate-950 border border-white/15 rounded-xl px-3 py-2.5 text-xs sm:text-sm text-white focus:border-amber-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddRoster}
                className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer shrink-0"
              >
                + Ekle
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {(draft.roster || []).length === 0 ? (
                <p className="text-xs text-slate-500 italic">Henüz isim eklenmedi.</p>
              ) : (
                draft.roster.map(person => (
                  <span
                    key={person}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 border border-white/15 text-xs font-bold text-white"
                  >
                    <span>{person}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveRoster(person)}
                      className="text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))
              )}
            </div>
          </section>
        )}

        {/* ==================== TAB 1: BEN KİMİM (SÖZLÜ) ==================== */}
        {activeTab === 'whoAmI' && (
          <section className="space-y-4">
            <div className="rounded-2xl bg-slate-900/90 border border-amber-400/25 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading font-black text-base text-amber-300">💬 Yeni "Ben Kimim?" Sorusu Ekle</h2>
                <button
                  type="button"
                  onClick={() => fillOptionsFromRoster(newQuoteOpts, newQuoteCorrect, setNewQuoteOpts)}
                  className="px-2.5 py-1.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-400/50 text-indigo-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>Şıkları Kadrodan Doldur</span>
                </button>
              </div>

              <textarea
                rows={2}
                value={newQuote}
                onChange={(e) => setNewQuote(e.target.value)}
                placeholder='Ofisten birinin meşhur cümlesini yaz... Örn: "Bunu bir maille toparlayalım, 5 dk sync atalım."'
                className="w-full bg-slate-950 border border-white/15 rounded-xl p-3 text-xs sm:text-sm text-white focus:border-amber-400 focus:outline-none"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {['A', 'B', 'C', 'D'].map((letter, idx) => (
                  <div
                    key={letter}
                    className={`flex items-center gap-2 p-2 rounded-xl border ${
                      newQuoteCorrect === idx
                        ? 'bg-emerald-500/15 border-emerald-400'
                        : 'bg-slate-950/70 border-white/10'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setNewQuoteCorrect(idx)}
                      className={`w-7 h-7 rounded-lg font-black text-xs flex items-center justify-center shrink-0 cursor-pointer ${
                        newQuoteCorrect === idx ? 'bg-emerald-400 text-slate-950' : 'bg-white/10 text-slate-300'
                      }`}
                      title="Doğru cevap olarak işaretle"
                    >
                      {newQuoteCorrect === idx ? <Check className="w-4 h-4" /> : letter}
                    </button>
                    <input
                      type="text"
                      list="office-roster-datalist"
                      value={newQuoteOpts[idx]}
                      onChange={(e) => {
                        const copy = [...newQuoteOpts];
                        copy[idx] = e.target.value;
                        setNewQuoteOpts(copy);
                      }}
                      placeholder={`${letter} Şıkkı — İsim`}
                      className="flex-1 bg-transparent text-xs sm:text-sm font-semibold text-white focus:outline-none"
                    />
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-slate-400">
                Yeşil tik (<span className="text-emerald-400 font-bold">✓</span>) hangi şıkkın <strong>doğru kişi</strong> olduğunu belirler.
              </p>

              <button
                type="button"
                onClick={handleAddWhoAmI}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 hover:brightness-105 text-slate-950 font-heading font-black text-xs sm:text-sm cursor-pointer active:scale-[0.99]"
              >
                + Soruyu Ekle
              </button>
            </div>

            {/* Existing Questions List */}
            <div className="space-y-2.5">
              {(draft.whoAmI || []).map((q, idx) => (
                <div key={q.id} className="rounded-2xl bg-slate-900/80 border border-white/10 p-3.5 flex items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="text-xs sm:text-sm font-bold text-white">
                      <span className="text-amber-400 font-mono mr-1.5">#{idx + 1}</span>
                      {q.quote}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {q.options.map((opt, oi) => (
                        <span
                          key={oi}
                          className={`text-[11px] px-2 py-0.5 rounded-lg font-bold ${
                            oi === q.correctIndex
                              ? 'bg-emerald-500/25 border border-emerald-400/60 text-emerald-200'
                              : 'bg-white/5 text-slate-400'
                          }`}
                        >
                          {['A', 'B', 'C', 'D'][oi]}: {opt || '—'}
                        </span>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateDraft(p => ({ ...p, whoAmI: p.whoAmI.filter(item => item.id !== q.id) }))}
                    className="p-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ==================== TAB 2: BEN KİMİM - RESİMLİ (SİLÜET) ==================== */}
        {activeTab === 'whoAmIPhoto' && (
          <section className="space-y-4">
            <div className="rounded-2xl bg-slate-900/90 border border-amber-400/25 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading font-black text-base text-amber-300">🎭 Yeni Resimli Silüet Sorusu Ekle</h2>
                <button
                  type="button"
                  onClick={() => fillOptionsFromRoster(newPhotoOpts, newPhotoCorrect, setNewPhotoOpts)}
                  className="px-2.5 py-1.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-400/50 text-indigo-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>Şıkları Kadrodan Doldur</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="w-full py-6 px-4 rounded-2xl border-2 border-dashed border-amber-400/50 hover:border-amber-300 bg-slate-950/70 flex flex-col items-center justify-center gap-1.5 text-amber-200 cursor-pointer transition"
                  >
                    <Upload className="w-6 h-6" />
                    <span className="text-xs font-black">
                      {processingPhoto ? 'Silüet hazırlanıyor...' : newPhotoData ? 'Farklı Portre Yükle' : 'Portre Fotoğrafı Seç (Galeriden / PC)'}
                    </span>
                    <span className="text-[10px] text-slate-400">Otomatik kare kırpılır ve silüete çevrilir</span>
                  </button>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />

                  {newPhotoData && (
                    <div className="p-2.5 rounded-xl bg-slate-950/80 border border-white/10 space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
                        <span className="flex items-center gap-1">
                          <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                          Silüet Hassasiyeti
                        </span>
                        <span className="font-mono text-amber-300">{newPhotoThreshold}</span>
                      </div>
                      <input
                        type="range"
                        min={16}
                        max={90}
                        value={newPhotoThreshold}
                        onChange={(e) => handleThresholdChange(e.target.value)}
                        className="w-full accent-amber-400"
                      />
                    </div>
                  )}

                  <input
                    type="text"
                    value={newPhotoHint}
                    onChange={(e) => setNewPhotoHint(e.target.value)}
                    placeholder="Kısa ipucu (opsiyonel — Örn: Pazarlama ekibi)"
                    className="w-full bg-slate-950 border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>

                {/* Live Original vs Silhouette Side-by-Side Preview */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-slate-950 border border-white/10 p-2 text-center">
                    <div className="text-[10px] font-bold text-amber-300 mb-1">OYUNDA GÖRÜNEN (SİLÜET)</div>
                    <div className="aspect-square rounded-lg overflow-hidden bg-slate-900 flex items-center justify-center">
                      {newSilhouetteData ? (
                        <img src={newSilhouetteData} alt="Silüet" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-3xl opacity-30">👤</span>
                      )}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-950 border border-white/10 p-2 text-center">
                    <div className="text-[10px] font-bold text-emerald-300 mb-1">SONUÇTA AÇILAN (GERÇEK)</div>
                    <div className="aspect-square rounded-lg overflow-hidden bg-slate-900 flex items-center justify-center">
                      {newPhotoData ? (
                        <img src={newPhotoData} alt="Gerçek" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-3xl opacity-30">🖼️</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {['A', 'B', 'C', 'D'].map((letter, idx) => (
                  <div
                    key={letter}
                    className={`flex items-center gap-2 p-2 rounded-xl border ${
                      newPhotoCorrect === idx
                        ? 'bg-emerald-500/15 border-emerald-400'
                        : 'bg-slate-950/70 border-white/10'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setNewPhotoCorrect(idx)}
                      className={`w-7 h-7 rounded-lg font-black text-xs flex items-center justify-center shrink-0 cursor-pointer ${
                        newPhotoCorrect === idx ? 'bg-emerald-400 text-slate-950' : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {newPhotoCorrect === idx ? <Check className="w-4 h-4" /> : letter}
                    </button>
                    <input
                      type="text"
                      list="office-roster-datalist"
                      value={newPhotoOpts[idx]}
                      onChange={(e) => {
                        const copy = [...newPhotoOpts];
                        copy[idx] = e.target.value;
                        setNewPhotoOpts(copy);
                      }}
                      placeholder={`${letter} Şıkkı — İsim`}
                      className="flex-1 bg-transparent text-xs sm:text-sm font-semibold text-white focus:outline-none"
                    />
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleAddPhotoQuestion}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 hover:brightness-105 text-slate-950 font-heading font-black text-xs sm:text-sm cursor-pointer"
              >
                + Resimli Soruyu Ekle
              </button>
            </div>

            {/* Existing Photo Questions Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(draft.whoAmIPhoto || []).map((pq, idx) => (
                <div key={pq.id} className="rounded-2xl bg-slate-900/80 border border-white/10 p-3 flex items-center gap-3">
                  <div className="flex gap-1.5 shrink-0">
                    <img src={pq.silhouetteData || pq.photoData} alt="siluet" className="w-14 h-14 rounded-xl object-cover border border-amber-400/40" />
                    <img src={pq.photoData || pq.silhouetteData} alt="orijinal" className="w-14 h-14 rounded-xl object-cover border border-emerald-400/40" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-black text-emerald-300 truncate">
                      #{idx + 1} Doğru: {pq.options[pq.correctIndex]}
                    </div>
                    {pq.hint && <div className="text-[10px] text-amber-200/80 truncate">{pq.hint}</div>}
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">
                      {pq.options.filter(Boolean).join(' • ')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateDraft(p => ({ ...p, whoAmIPhoto: p.whoAmIPhoto.filter(item => item.id !== pq.id) }))}
                    className="p-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ==================== TAB 3: WORDLAIRON (OFİS KELİME HAVUZU) ==================== */}
        {activeTab === 'wordlairon' && (
          <section className="rounded-2xl bg-slate-900/90 border border-white/10 p-4 space-y-4">
            <div>
              <h2 className="font-heading font-black text-base text-amber-300">🟩 Wordlairon — Ofis Kelime Havuzu</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                3 ile 12 harf arası ofiste çok kullanılan kelimeleri ekle! Oyun başladığında seçilen adet (1 / 3 / 5 / 10) kadar kelime rastgele seçilip <strong>herkese aynı sıra</strong> ile sorulur.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <textarea
                rows={2}
                value={wordBulkInput}
                onChange={(e) => setWordBulkInput(e.target.value)}
                placeholder="Kelimeleri boşluk, virgül veya alt alta yaz: KAHVE, MESAİ, TOPLANTI, RAPOR, SUNUM, PRİM..."
                className="flex-1 bg-slate-950 border border-white/15 rounded-xl p-3 text-xs sm:text-sm uppercase text-white focus:border-amber-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddWords}
                className="px-5 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-heading font-black text-xs sm:text-sm cursor-pointer shrink-0"
              >
                + Kelimeleri Ekle
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(draft.wordlaironWords || []).map(word => (
                <span
                  key={word}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs font-mono font-black text-emerald-200"
                >
                  <span>{word}</span>
                  <span className="text-[9px] text-emerald-400/80">({word.length})</span>
                  <button
                    type="button"
                    onClick={() => updateDraft(p => ({ ...p, wordlaironWords: p.wordlaironWords.filter(w => w !== word) }))}
                    className="text-slate-400 hover:text-rose-400 cursor-pointer ml-0.5"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </section>
        )}

        {/* ==================== TAB 4: OFİSİN ENLERİ ==================== */}
        {activeTab === 'awards' && (
          <section className="space-y-4">
            {/* Candidates Box */}
            <div className="rounded-2xl bg-slate-900/90 border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading font-black text-sm sm:text-base text-amber-300">🙋 Oylama Aday İsimleri</h2>
                {(draft.roster?.length || 0) > 0 && (
                  <button
                    type="button"
                    onClick={() => updateDraft(p => ({
                      ...p,
                      officeAwards: {
                        ...(p.officeAwards || { topics: [] }),
                        candidates: [...new Set([...(p.officeAwards?.candidates || []), ...(p.roster || [])])]
                      }
                    }))}
                    className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] font-bold text-amber-200 cursor-pointer"
                  >
                    Kadroyu Aktar
                  </button>
                )}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCandidateInput}
                  onChange={(e) => setNewCandidateInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddAwardCandidates())}
                  placeholder="Aday isimleri (virgülle ayırarak)..."
                  className="flex-1 bg-slate-950 border border-white/15 rounded-xl px-3 py-2 text-xs sm:text-sm text-white focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddAwardCandidates}
                  className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer"
                >
                  + Ekle
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(draft.officeAwards?.candidates || []).map(c => (
                  <span
                    key={c}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-400/35 text-xs font-bold text-amber-200"
                  >
                    <span>{c}</span>
                    <button
                      type="button"
                      onClick={() => updateDraft(p => ({
                        ...p,
                        officeAwards: {
                          ...p.officeAwards,
                          candidates: p.officeAwards.candidates.filter(x => x !== c)
                        }
                      }))}
                      className="text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Award Topics Box */}
            <div className="rounded-2xl bg-slate-900/90 border border-amber-400/25 p-4 space-y-3">
              <h2 className="font-heading font-black text-sm sm:text-base text-amber-300">🏆 "Ofisin Enleri" Konu Başlıkları</h2>

              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={4}
                  value={newAwardEmoji}
                  onChange={(e) => setNewAwardEmoji(e.target.value)}
                  className="w-12 text-center bg-slate-950 border border-white/15 rounded-xl py-2 text-lg"
                />
                <input
                  type="text"
                  value={newAwardTitle}
                  onChange={(e) => setNewAwardTitle(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddAwardTopic())}
                  placeholder="Örn: Toplantıya En Çok Geç Kalan"
                  className="flex-1 bg-slate-950 border border-white/15 rounded-xl px-3 py-2 text-xs sm:text-sm text-white focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddAwardTopic}
                  className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer shrink-0"
                >
                  + Ekle
                </button>
              </div>

              <div className="space-y-2">
                {(draft.officeAwards?.topics || []).map((t, idx) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-950/75 border border-white/10"
                  >
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-white min-w-0">
                      <span className="text-amber-400 font-mono">#{idx + 1}</span>
                      <span className="text-lg">{t.emoji}</span>
                      <span className="truncate">{t.title}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateDraft(p => ({
                        ...p,
                        officeAwards: {
                          ...p.officeAwards,
                          topics: p.officeAwards.topics.filter(x => x.id !== t.id)
                        }
                      }))}
                      className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Shared datalist for instant roster autocomplete in option inputs */}
        <datalist id="office-roster-datalist">
          {(draft.roster || []).map(n => <option key={n} value={n} />)}
        </datalist>
      </div>
    </div>
  );
}
