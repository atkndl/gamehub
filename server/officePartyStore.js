import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'office_party_sets.json');

// Optional external Supabase persistence if env vars are provided
const SUPABASE_URL = process.env.OFFICE_SUPABASE_URL || '';
const SUPABASE_KEY = process.env.OFFICE_SUPABASE_KEY || '';

function makeSamplePortraitSvg(bg, shirt, hair, skin, glasses = false) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
    <rect width="240" height="240" fill="${bg}"/>
    <ellipse cx="120" cy="235" rx="76" ry="56" fill="${shirt}"/>
    <rect x="103" y="148" width="34" height="32" rx="12" fill="${skin}"/>
    <ellipse cx="120" cy="108" rx="46" ry="54" fill="${skin}"/>
    <path d="M72 102 C72 52 168 52 168 102 C164 78 148 68 120 68 C92 68 76 78 72 102 Z" fill="${hair}"/>
    <circle cx="102" cy="108" r="4.5" fill="#1e293b"/>
    <circle cx="138" cy="108" r="4.5" fill="#1e293b"/>
    ${glasses ? '<rect x="86" y="98" width="30" height="20" rx="6" fill="none" stroke="#1e293b" stroke-width="4"/><rect x="124" y="98" width="30" height="20" rx="6" fill="none" stroke="#1e293b" stroke-width="4"/><line x1="116" y1="108" x2="124" y2="108" stroke="#1e293b" stroke-width="4"/>' : ''}
    <path d="M104 132 Q120 146 136 132" fill="none" stroke="#9a3412" stroke-width="4" stroke-linecap="round"/>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function makeSampleSilhouetteSvg(hairVariant = 0) {
  const hairPath = hairVariant === 1
    ? 'M64 114 C60 44 180 44 176 114 C178 148 164 166 154 162 L152 126 C144 92 96 92 88 126 L86 162 C76 166 62 148 64 114 Z'
    : 'M72 104 C70 46 170 46 168 104 Z';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
    <defs>
      <radialGradient id="g" cx="50%" cy="42%" r="65%">
        <stop offset="0%" stop-color="#fde68a"/>
        <stop offset="100%" stop-color="#d97706"/>
      </radialGradient>
    </defs>
    <rect width="240" height="240" fill="url(#g)"/>
    <ellipse cx="120" cy="235" rx="78" ry="58" fill="#090d16"/>
    <rect x="103" y="146" width="34" height="34" rx="10" fill="#090d16"/>
    <ellipse cx="120" cy="108" rx="46" ry="54" fill="#090d16"/>
    <path d="${hairPath}" fill="#090d16"/>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function createStarterSet() {
  return {
    id: 'starter-yilbasi-2026',
    name: 'Örnek Ofis Yılbaşı Seti 🎄',
    description: 'Hemen denemek için hazır örnek set — Panelden düzenleyebilir veya yeni set oluşturabilirsin!',
    // Fixed old baseline timestamp so any user edit ALWAYS wins over default starter set after restarts!
    updatedAt: 1700000000000,
    roster: ['Ahmet', 'Ayşe', 'Mehmet', 'Zeynep', 'Can', 'Elif', 'Burak', 'Selin'],
    whoAmI: [
      {
        id: 'q1',
        quote: '“Bunu kısa bir maille toparlayalım, akşamüstü 5 dakikalık bir sync atalım.”',
        options: ['Ahmet', 'Ayşe', 'Mehmet', 'Zeynep'],
        correctIndex: 0
      },
      {
        id: 'q2',
        quote: '“Kahve makinesi yine su istiyor, üçüncü kupamı dolduramadım!”',
        options: ['Can', 'Elif', 'Burak', 'Selin'],
        correctIndex: 2
      },
      {
        id: 'q3',
        quote: '“Bende çalışıyor vallahi, cache temizleyip bir daha baksanıza?”',
        options: ['Mehmet', 'Can', 'Zeynep', 'Ahmet'],
        correctIndex: 1
      }
    ],
    whoAmIPhoto: [
      {
        id: 'pq1',
        hint: 'Gözlüklü ofis efsanesi',
        photoData: makeSamplePortraitSvg('#dbeafe', '#1d4ed8', '#1e293b', '#fed7aa', true),
        silhouetteData: makeSampleSilhouetteSvg(0),
        options: ['Ahmet', 'Mehmet', 'Can', 'Burak'],
        correctIndex: 0
      },
      {
        id: 'pq2',
        hint: 'Her toplantıda güler yüzlü',
        photoData: makeSamplePortraitSvg('#fce7f3', '#db2777', '#7c2d12', '#fde68a', false),
        silhouetteData: makeSampleSilhouetteSvg(1),
        options: ['Ayşe', 'Zeynep', 'Elif', 'Selin'],
        correctIndex: 1
      }
    ],
    wordlaironWords: [
      'KAHVE', 'MESAİ', 'RAPOR', 'SUNUM', 'EXCEL',
      'SLIDE', 'MAAŞ', 'PRİM', 'TOPLANTI', 'MAİL',
      'İZİN', 'MOLA', 'PROJE', 'HEDEF', 'OFİS'
    ],
    officeAwards: {
      candidates: ['Ahmet', 'Ayşe', 'Mehmet', 'Zeynep', 'Can', 'Elif', 'Burak', 'Selin'],
      topics: [
        { id: 't1', title: '☕ Ofiste En Çok Kahve İçen', emoji: '☕' },
        { id: 't2', title: '⏰ Toplantıya En Çok Geç Kalan', emoji: '⏰' },
        { id: 't3', title: '🎧 Ofisin Gizli DJ’i', emoji: '🎧' },
        { id: 't4', title: '😂 En Çok Güldüren Takım Arkadaşı', emoji: '😂' },
        { id: 't5', title: '🚀 En Hızlı İş Bitiren Süper Kahraman', emoji: '🚀' }
      ]
    }
  };
}

let setsCache = new Map();

function sanitizeWord(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .trim()
    .toLocaleUpperCase('tr-TR')
    .replace(/[^A-ZÇĞİÖŞÜ]/g, '');
}

export function normalizeOfficeSet(input) {
  const id = String(input?.id || `set-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`).trim();
  const roster = Array.isArray(input?.roster)
    ? [...new Set(input.roster.map(s => String(s || '').trim()).filter(Boolean))]
    : [];

  const whoAmI = Array.isArray(input?.whoAmI)
    ? input.whoAmI
        .map((q, idx) => {
          const opts = Array.isArray(q?.options) ? q.options.slice(0, 4).map(o => String(o || '').trim()) : [];
          while (opts.length < 4) opts.push('');
          const ci = Number.isInteger(q?.correctIndex) ? Math.max(0, Math.min(3, q.correctIndex)) : 0;
          return {
            id: String(q?.id || `q-${idx + 1}`),
            quote: String(q?.quote || '').trim(),
            options: opts,
            correctIndex: ci
          };
        })
        .filter(q => q.quote.length > 0 && q.options.filter(Boolean).length >= 2)
    : [];

  const whoAmIPhoto = Array.isArray(input?.whoAmIPhoto)
    ? input.whoAmIPhoto
        .map((q, idx) => {
          const opts = Array.isArray(q?.options) ? q.options.slice(0, 4).map(o => String(o || '').trim()) : [];
          while (opts.length < 4) opts.push('');
          const ci = Number.isInteger(q?.correctIndex) ? Math.max(0, Math.min(3, q.correctIndex)) : 0;
          return {
            id: String(q?.id || `pq-${idx + 1}`),
            hint: String(q?.hint || '').trim(),
            photoData: String(q?.photoData || ''),
            silhouetteData: String(q?.silhouetteData || ''),
            options: opts,
            correctIndex: ci
          };
        })
        .filter(q => (q.photoData || q.silhouetteData) && q.options.filter(Boolean).length >= 2)
    : [];

  const wordlaironWords = Array.isArray(input?.wordlaironWords)
    ? [...new Set(input.wordlaironWords.map(sanitizeWord).filter(w => w.length >= 3 && w.length <= 12))]
    : [];

  const rawAwards = input?.officeAwards || {};
  const candidates = Array.isArray(rawAwards.candidates)
    ? [...new Set(rawAwards.candidates.map(c => String(c || '').trim()).filter(Boolean))]
    : [...roster];

  const topics = Array.isArray(rawAwards.topics)
    ? rawAwards.topics
        .map((t, idx) => {
          if (typeof t === 'string') {
            return { id: `t-${idx + 1}`, title: t.trim(), emoji: '🏆' };
          }
          return {
            id: String(t?.id || `t-${idx + 1}`),
            title: String(t?.title || '').trim(),
            emoji: String(t?.emoji || '🏆').trim() || '🏆'
          };
        })
        .filter(t => t.title.length > 0)
    : [];

  return {
    id,
    name: String(input?.name || 'Yeni Ofis Seti').trim() || 'Yeni Ofis Seti',
    description: String(input?.description || '').trim(),
    updatedAt: Number(input?.updatedAt) || Date.now(),
    roster,
    whoAmI,
    whoAmIPhoto,
    wordlaironWords,
    officeAwards: {
      candidates: candidates.length > 0 ? candidates : roster,
      topics
    }
  };
}

function saveToDisk() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const list = Array.from(setsCache.values());
    fs.writeFileSync(DATA_FILE, JSON.stringify(list, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[OfficePartyStore] Could not write disk file:', err.message);
  }
}

async function syncSetToSupabase(setObj) {
  if (!SUPABASE_URL || !SUPABASE_KEY) return;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/office_party_sets`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        Prefer: 'resolution=merge-duplicates'
      },
      body: JSON.stringify({
        id: setObj.id,
        name: setObj.name,
        payload: setObj,
        updated_at: new Date(setObj.updatedAt).toISOString()
      })
    });
  } catch (err) {
    console.warn('[OfficePartyStore] Supabase sync warning:', err.message);
  }
}

async function deleteSetFromSupabase(id) {
  if (!SUPABASE_URL || !SUPABASE_KEY) return;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/office_party_sets?id=eq.${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`
      }
    });
  } catch (err) {
    console.warn('[OfficePartyStore] Supabase delete warning:', err.message);
  }
}

export async function initOfficePartyStore() {
  // 1. Load from local disk JSON if present
  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
      if (Array.isArray(parsed)) {
        parsed.forEach(item => {
          const norm = normalizeOfficeSet(item);
          setsCache.set(norm.id, norm);
        });
      }
    }
  } catch (err) {
    console.warn('[OfficePartyStore] Disk load warning:', err.message);
  }

  // 2. Optionally hydrate from Supabase if configured
  if (SUPABASE_URL && SUPABASE_KEY) {
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/office_party_sets?select=payload`, {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`
        }
      });
      if (res.ok) {
        const rows = await res.json();
        if (Array.isArray(rows)) {
          rows.forEach(r => {
            if (r?.payload) {
              const norm = normalizeOfficeSet(r.payload);
              setsCache.set(norm.id, norm);
            }
          });
        }
      }
    } catch (err) {
      console.warn('[OfficePartyStore] Supabase hydrate warning:', err.message);
    }
  }

  // 3. Ensure at least starter set exists
  if (setsCache.size === 0) {
    const starter = createStarterSet();
    setsCache.set(starter.id, starter);
    saveToDisk();
  }

  console.log(`[OfficePartyStore] Ready with ${setsCache.size} game set(s).`);
}

export function listOfficeSets(includeFull = false) {
  const list = Array.from(setsCache.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  if (includeFull) return list;
  return list.map(s => ({
    id: s.id,
    name: s.name,
    description: s.description,
    updatedAt: s.updatedAt,
    counts: {
      roster: s.roster?.length || 0,
      whoAmI: s.whoAmI?.length || 0,
      whoAmIPhoto: s.whoAmIPhoto?.length || 0,
      wordlaironWords: s.wordlaironWords?.length || 0,
      officeAwards: s.officeAwards?.topics?.length || 0
    }
  }));
}

export function getOfficeSet(id) {
  if (id && setsCache.has(id)) return setsCache.get(id);
  const first = Array.from(setsCache.values())[0];
  return first || createStarterSet();
}

export async function upsertOfficeSet(rawInput) {
  const normalized = normalizeOfficeSet({
    ...rawInput,
    updatedAt: rawInput?.updatedAt || Date.now()
  });
  setsCache.set(normalized.id, normalized);
  saveToDisk();
  syncSetToSupabase(normalized).catch(() => {});
  return normalized;
}

export async function deleteOfficeSet(id) {
  if (!setsCache.has(id)) return false;
  setsCache.delete(id);
  if (setsCache.size === 0) {
    const starter = createStarterSet();
    setsCache.set(starter.id, starter);
  }
  saveToDisk();
  deleteSetFromSupabase(id).catch(() => {});
  return true;
}

// Initialize immediately on module load
initOfficePartyStore();
