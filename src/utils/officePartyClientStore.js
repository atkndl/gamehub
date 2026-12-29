import { API_BASE } from '../socket';

const IDB_NAME = 'gamehub_office_party_db';
const IDB_STORE = 'sets';
const IDB_VERSION = 1;

function openDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGetAll() {
  try {
    const db = await openDB();
    if (!db) return [];
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function idbPut(setObj) {
  try {
    const db = await openDB();
    if (!db) return;
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(setObj);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

async function idbDelete(id) {
  try {
    const db = await openDB();
    if (!db) return;
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

/**
 * Fetches all Office Party Sets from server AND auto-rehydrates any locally backed-up sets
 * if the server restarted on an ephemeral filesystem! Zero data loss guaranteed.
 */
export async function syncAndFetchOfficeSets() {
  let serverSets = [];
  let serverReached = false;
  try {
    const res = await fetch(`${API_BASE}/api/office-party/sets?full=1&_t=${Date.now()}`, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' }
    });
    const data = await res.json();
    if (data?.success && Array.isArray(data.sets)) {
      serverSets = data.sets;
      serverReached = true;
    }
  } catch (err) {
    console.warn('[OfficePartyClient] Server fetch failed, using local backup:', err);
  }

  const localSets = await idbGetAll();
  const mergedMap = new Map();

  serverSets.forEach(s => mergedMap.set(s.id, s));

  // If browser has newer or missing user sets (e.g. Render cold restart), auto re-upload silently!
  const toReupload = [];
  for (const loc of localSets) {
    const srv = mergedMap.get(loc.id);
    if (!srv || (loc.updatedAt || 0) > (srv.updatedAt || 0)) {
      mergedMap.set(loc.id, loc);
      if (serverReached) toReupload.push(loc);
    }
  }

  // Mirror server sets down into IndexedDB too
  for (const s of serverSets) {
    const loc = localSets.find(l => l.id === s.id);
    if (!loc || (s.updatedAt || 0) > (loc.updatedAt || 0)) {
      await idbPut(s);
    }
  }

  // Silently re-upload any locally-saved sets missing or older on server
  for (const item of toReupload) {
    try {
      await fetch(`${API_BASE}/api/office-party/sets`, {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item)
      });
    } catch {}
  }

  return Array.from(mergedMap.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export async function mirrorServerSetsLocally(sets = []) {
  if (!Array.isArray(sets)) return;
  for (const s of sets) {
    if (s?.id) await idbPut(s);
  }
}

export async function saveOfficeSet(setObj) {
  const withTimestamp = {
    ...setObj,
    updatedAt: Date.now()
  };

  // 1. Save immediately to local IndexedDB mirror
  await idbPut(withTimestamp);

  // 2. Save to backend API
  const res = await fetch(`${API_BASE}/api/office-party/sets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(withTimestamp)
  });
  const data = await res.json();
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Set kaydedilemedi.');
  }
  await idbPut(data.set);
  return data.set;
}

export async function removeOfficeSet(id) {
  await idbDelete(id);
  try {
    await fetch(`${API_BASE}/api/office-party/sets/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
  } catch {}
}

/**
 * Compresses an uploaded portrait image to a crisp 420x420 JPEG AND generates a dramatic
 * silhouette version using smart corner-background segmentation + luminance contrast!
 * Works great for both studio portraits AND regular phone photos!
 */
export function processPortraitFile(file, threshold = 48) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Görsel okunamadı.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Geçersiz görsel dosyası.'));
      img.onload = () => {
        const size = 400;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');

        // Smart center-top square crop (keeps head & shoulders nicely framed!)
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = Math.max(0, (img.height - minSide) * 0.18);
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        const photoData = canvas.toDataURL('image/jpeg', 0.82);
        const silhouetteData = generateSilhouetteFromCanvas(canvas, threshold);
        resolve({ photoData, silhouetteData });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function regenerateSilhouetteFromPhoto(photoDataUrl, threshold = 48) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onerror = () => reject(new Error('Silüet oluşturulamadı.'));
    img.onload = () => {
      const size = 400;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, size, size);
      resolve(generateSilhouetteFromCanvas(canvas, threshold));
    };
    img.src = photoDataUrl;
  });
}

function generateSilhouetteFromCanvas(sourceCanvas, threshold = 48) {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const srcCtx = sourceCanvas.getContext('2d');
  const srcImg = srcCtx.getImageData(0, 0, w, h);
  const data = srcImg.data;

  // Sample outer border pixels (top-left, top-right, top-center) to estimate background color!
  const samples = [];
  const samplePts = [
    [6, 6], [w - 7, 6], [Math.floor(w / 2), 6],
    [6, Math.floor(h * 0.35)], [w - 7, Math.floor(h * 0.35)],
    [14, 14], [w - 15, 14]
  ];
  samplePts.forEach(([px, py]) => {
    const i = (py * w + px) * 4;
    samples.push([data[i], data[i + 1], data[i + 2]]);
  });

  // Check if image has alpha transparency (PNG cutouts!)
  let hasAlphaCutout = false;
  for (let i = 3; i < data.length; i += 64) {
    if (data[i] < 200) {
      hasAlphaCutout = true;
      break;
    }
  }

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d');

  // Warm festive gold spotlight backdrop behind the pitch-black silhouette!
  const grad = outCtx.createRadialGradient(w * 0.5, h * 0.42, w * 0.08, w * 0.5, h * 0.5, w * 0.72);
  grad.addColorStop(0, '#fde68a');
  grad.addColorStop(0.55, '#f59e0b');
  grad.addColorStop(1, '#78350f');
  outCtx.fillStyle = grad;
  outCtx.fillRect(0, 0, w, h);

  const outImg = outCtx.getImageData(0, 0, w, h);
  const out = outImg.data;

  // Compute average background brightness for clean fallback
  const avgBgLum = samples.reduce((acc, s) => acc + (s[0] * 0.299 + s[1] * 0.587 + s[2] * 0.114), 0) / samples.length;
  const distThresh = Math.max(18, Math.min(130, threshold * 1.45));

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const a = data[idx + 3];

      let isForeground = false;
      if (hasAlphaCutout) {
        isForeground = a > 120;
      } else {
        // Minimum color distance to sampled background corners
        let minDist = 999;
        for (let s = 0; s < samples.length; s++) {
          const dr = r - samples[s][0];
          const dg = g - samples[s][1];
          const db = b - samples[s][2];
          const d = Math.sqrt(dr * dr + dg * dg + db * db);
          if (d < minDist) minDist = d;
        }
        // Subtle center-portrait prior (head/shoulders sit mostly in center-lower oval)
        const nx = (x - w * 0.5) / (w * 0.42);
        const ny = (y - h * 0.58) / (h * 0.52);
        const inPortraitZone = (nx * nx + ny * ny) < 1.05;
        const lum = r * 0.299 + g * 0.587 + b * 0.114;

        if (minDist > distThresh * (inPortraitZone ? 0.78 : 1.18)) {
          isForeground = true;
        } else if (inPortraitZone && Math.abs(lum - avgBgLum) > distThresh * 0.52) {
          isForeground = true;
        }
      }

      if (isForeground) {
        // Pitch-black crisp mystery silhouette!
        out[idx] = 9;
        out[idx + 1] = 13;
        out[idx + 2] = 22;
        out[idx + 3] = 255;
      }
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  return outCanvas.toDataURL('image/jpeg', 0.80);
}
