import React, { useRef, useEffect } from 'react';
import { SCOPES, WEAPONS } from '../../../server/survivalLogic';

const LOOT_IMAGE_URLS = {
  m9: '/assets/survival/m9.svg',
  m870: '/assets/survival/m870.svg',
  ak47: '/assets/survival/ak47.svg',
  m4a1: '/assets/survival/m4a1.svg',
  mosin: '/assets/survival/mosin.svg',
  mp5: '/assets/survival/mp5.svg',
  grenade: '/assets/survival/grenade.svg',
  medkit: '/assets/survival/medkit.svg',
  bandage: '/assets/survival/bandage.svg',
  soda: '/assets/survival/soda.svg',
  '2x': '/assets/survival/scope2x.svg',
  '4x': '/assets/survival/scope4x.svg',
  '8x': '/assets/survival/scope8x.svg',
  '15x': '/assets/survival/scope15x.svg'
};

// Local obstacle collision helpers (exact mirror of server physics for zero-lag sliding prediction)
function resolveLocalCircleRect(pos, radius, rx, ry, rw, rh) {
  const nearestX = Math.max(rx, Math.min(pos.x, rx + rw));
  const nearestY = Math.max(ry, Math.min(pos.y, ry + rh));
  const distX = pos.x - nearestX;
  const distY = pos.y - nearestY;
  const distSq = distX * distX + distY * distY;
  if (distSq < radius * radius) {
    const dist = Math.sqrt(distSq);
    if (dist > 0.001) {
      const overlap = radius - dist;
      pos.x += (distX / dist) * overlap;
      pos.y += (distY / dist) * overlap;
    } else {
      const leftDist = Math.abs(pos.x - rx);
      const rightDist = Math.abs(pos.x - (rx + rw));
      const topDist = Math.abs(pos.y - ry);
      const bottomDist = Math.abs(pos.y - (ry + rh));
      const minD = Math.min(leftDist, rightDist, topDist, bottomDist);
      if (minD === leftDist) pos.x = rx - radius - 0.5;
      else if (minD === rightDist) pos.x = rx + rw + radius + 0.5;
      else if (minD === topDist) pos.y = ry - radius - 0.5;
      else pos.y = ry + rh + radius + 0.5;
    }
    return true;
  }
  return false;
}

function resolveLocalCircleCircle(pos, radius, cx, cy, cRadius) {
  const dx = pos.x - cx;
  const dy = pos.y - cy;
  const minDist = radius + cRadius;
  const distSq = dx * dx + dy * dy;
  if (distSq < minDist * minDist) {
    const dist = Math.sqrt(distSq) || 0.001;
    const overlap = minDist - dist;
    pos.x += (dx / dist) * overlap;
    pos.y += (dy / dist) * overlap;
    return true;
  }
  return false;
}

function resolveLocalObstacles(pos, radius, obstacles, circularObstacles) {
  for (let pass = 0; pass < 2; pass++) {
    let collided = false;
    if (Array.isArray(obstacles)) {
      for (let i = 0; i < obstacles.length; i++) {
        const ob = obstacles[i];
        if (ob.type === 'crate') {
          const hpRatio = Math.max(0.15, Math.min(1, (ob.hp / (ob.maxHp || 60))));
          const scale = 0.55 + 0.45 * hpRatio;
          const curW = ob.w * scale;
          const curH = ob.h * scale;
          const curX = ob.x + (ob.w - curW) / 2;
          const curY = ob.y + (ob.h - curH) / 2;
          if (resolveLocalCircleRect(pos, radius, curX, curY, curW, curH)) collided = true;
        } else {
          if (resolveLocalCircleRect(pos, radius, ob.x, ob.y, ob.w, ob.h)) collided = true;
        }
      }
    }
    if (Array.isArray(circularObstacles)) {
      for (let i = 0; i < circularObstacles.length; i++) {
        const cob = circularObstacles[i];
        if (resolveLocalCircleCircle(pos, radius, cob.x, cob.y, cob.radius)) collided = true;
      }
    }
    if (!collided) break;
  }
}

// Pre-render volumetric cloud sprite ONCE onto an offscreen canvas (50x faster than 60 gradients/frame)
function createCloudSpriteCanvas() {
  const size = 256;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  if (!octx) return null;

  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2;

  const mainGrad = octx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r);
  mainGrad.addColorStop(0, 'rgba(241, 245, 249, 0.90)');
  mainGrad.addColorStop(0.55, 'rgba(226, 232, 240, 0.72)');
  mainGrad.addColorStop(0.85, 'rgba(203, 213, 225, 0.40)');
  mainGrad.addColorStop(1, 'rgba(203, 213, 225, 0)');
  octx.beginPath();
  octx.arc(cx, cy, r, 0, Math.PI * 2);
  octx.fillStyle = mainGrad;
  octx.fill();

  const subPuffs = [
    { ox: -0.30, oy: -0.18, pr: 0.56 },
    { ox: 0.28, oy: -0.22, pr: 0.54 },
    { ox: -0.18, oy: 0.28, pr: 0.58 },
    { ox: 0.30, oy: 0.20, pr: 0.52 }
  ];
  for (const sp of subPuffs) {
    const px = cx + r * sp.ox;
    const py = cy + r * sp.oy;
    const pr = r * sp.pr;
    const pGrad = octx.createRadialGradient(px, py, pr * 0.1, px, py, pr);
    pGrad.addColorStop(0, 'rgba(248, 250, 252, 0.85)');
    pGrad.addColorStop(0.65, 'rgba(226, 232, 240, 0.50)');
    pGrad.addColorStop(1, 'rgba(226, 232, 240, 0)');
    octx.beginPath();
    octx.arc(px, py, pr, 0, Math.PI * 2);
    octx.fillStyle = pGrad;
    octx.fill();
  }
  return off;
}

function SurvivalCanvas({ state, stateRef: externalStateRef, myPlayerId, keysDownRef, mobileMoveRef, onAim, onShoot, onStopShoot, onAction }) {
  const canvasRef = useRef(null);
  const animFrameRef = useRef(null);
  const fallbackStateRef = useRef(state);
  fallbackStateRef.current = state;
  const activeStateRef = externalStateRef || fallbackStateRef;

  const myPlayerIdRef = useRef(myPlayerId);
  myPlayerIdRef.current = myPlayerId;

  const smoothCamRef = useRef({ x: 2100, y: 2100 });
  const localPredictedRef = useRef({ x: 2100, y: 2100, initialized: false, sessionId: null });
  const localAimAngleRef = useRef(null);
  const interpPlayersRef = useRef({});
  const prevHpRef = useRef(null);
  const damageFlashRef = useRef(0);
  const wetUntilRef = useRef(0);
  const sparksRef = useRef([]); // Metallic ricochet sparks & wood debris
  const prevCrateHpRef = useRef({});
  const prevCratePosRef = useRef({});
  const lastObstaclesRef = useRef(null);
  const lootImagesRef = useRef({});
  const cloudSpriteRef = useRef(null);

  // Grenade Cooking & Aim Target Refs
  const isCookingGrenadeRef = useRef(false);
  const grenadeCookStartTimeRef = useRef(0);
  const grenadeMousePosRef = useRef({ x: 0, y: 0 });
  const grenadeLockedTargetRef = useRef(null);
  const effectiveZoomRef = useRef(1.65);
  const smoothZoomRef = useRef(1.65);

  // Anti-zoom exploit keyboard & mousewheel protection
  useEffect(() => {
    const handleKeyZoom = (e) => {
      if ((e.ctrlKey || e.metaKey) && ['-', '=', '+', '_', '0'].includes(e.key)) {
        e.preventDefault();
      }
    };
    const handleWheelZoom = (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', handleKeyZoom, { passive: false });
    window.addEventListener('wheel', handleWheelZoom, { passive: false });
    return () => {
      window.removeEventListener('keydown', handleKeyZoom);
      window.removeEventListener('wheel', handleWheelZoom);
    };
  }, []);

  // Preload procedural SVG images for crisp ground loot rendering
  useEffect(() => {
    Object.entries(LOOT_IMAGE_URLS).forEach(([key, src]) => {
      if (!lootImagesRef.current[key]) {
        const img = new Image();
        img.src = src;
        lootImagesRef.current[key] = img;
      }
    });
    // Helmets and vests
    for (let i = 1; i <= 3; i++) {
      const hImg = new Image();
      hImg.src = `/assets/survival/helmet${i}.svg`;
      lootImagesRef.current[`helmet_${i}`] = hImg;

      const vImg = new Image();
      vImg.src = `/assets/survival/vest${i}.svg`;
      lootImagesRef.current[`vest_${i}`] = vImg;
    }
  }, []);

  // Handle Mouse Aiming & Shooting & Grenade Slingshot
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleMouseMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      grenadeMousePosRef.current = { x: mouseX, y: mouseY };

      // In camera-centered coordinate system, player is at screen center!
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;
      const angle = Math.atan2(mouseY - centerY, mouseX - centerX);
      localAimAngleRef.current = angle;
      onAim(angle);
    };

    const handleMouseDown = (e) => {
      if (e.button === 0) {
        const curMyPlayer = activeStateRef.current?.players?.find(p => p.id === myPlayerIdRef.current);
        if (curMyPlayer?.activeSlot === 'grenade') {
          if ((curMyPlayer.grenades || 0) > 0) {
            // Instant, comfortable throw directly to mouse aim point!
            const rect = canvas.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;
            const camX = smoothCamRef.current.x;
            const camY = smoothCamRef.current.y;
            const zoom = effectiveZoomRef.current || 1.65;
            const worldTargetX = camX + (mouseX - rect.width / 2) / zoom;
            const worldTargetY = camY + (mouseY - rect.height / 2) / zoom;

            const curPx = localPredictedRef.current.initialized ? localPredictedRef.current.x : (curMyPlayer.x || 2100);
            const curPy = localPredictedRef.current.initialized ? localPredictedRef.current.y : (curMyPlayer.y || 2100);
            const dx = worldTargetX - curPx;
            const dy = worldTargetY - curPy;
            const rawDist = Math.hypot(dx, dy);
            const MAX_RANGE = 550;
            const targetDist = Math.min(MAX_RANGE, Math.max(40, rawDist));
            const targetAngle = Math.atan2(dy, dx);

            const finalTargetX = curPx + Math.cos(targetAngle) * targetDist;
            const finalTargetY = curPy + Math.sin(targetAngle) * targetDist;

            if (onAction) {
              onAction({
                action: 'throw_grenade',
                targetX: finalTargetX,
                targetY: finalTargetY
              });
            }
            return;
          }
        }
        onShoot();
      }
    };

    const handleMouseUp = (e) => {
      if (e.button === 0) {
        onStopShoot();
      }
    };

    const handleContextMenu = (e) => {
      e.preventDefault();
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);
    canvas.addEventListener('contextmenu', handleContextMenu);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
      canvas.removeEventListener('contextmenu', handleContextMenu);
    };
  }, [onAim, onShoot, onStopShoot, onAction]);

  // Handle Canvas Rendering Loop - Continuous & Independent of React Re-renders
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let running = true;
    let lastFrameTime = performance.now();

    if (!cloudSpriteRef.current) {
      cloudSpriteRef.current = createCloudSpriteCanvas();
    }

    const render = (frameNow = performance.now()) => {
      if (!running) return;

      const dt = Math.min(0.05, Math.max(0.004, (frameNow - lastFrameTime) / 1000));
      lastFrameTime = frameNow;
      const dtScale = dt / 0.04; // Normalized to server 25Hz (40ms) tick

      const width = canvas.width;
      const height = canvas.height;
      const curState = activeStateRef.current;
      const curMyPlayerId = myPlayerIdRef.current;
      const mapSize = curState?.mapSize || 4200;

      // Find my player in current server state
      const myPlayer = curState?.players?.find(p => p.id === curMyPlayerId);

      // Check Grenade Cooking fuse timeout in hand!
      if (isCookingGrenadeRef.current) {
        const elapsed = (Date.now() - grenadeCookStartTimeRef.current) / 1000;
        if (elapsed >= 3.0) {
          // Explode in hand!
          isCookingGrenadeRef.current = false;
          grenadeLockedTargetRef.current = null;
          if (onAction) {
            onAction({ action: 'grenade_cook_explode' });
          }
        }
      }

      // Real-time client-side water pond detection (instant response)
      const curPx = localPredictedRef.current.initialized ? localPredictedRef.current.x : (myPlayer?.x || 2100);
      const curPy = localPredictedRef.current.initialized ? localPredictedRef.current.y : (myPlayer?.y || 2100);

      let localInWater = false;
      if (Array.isArray(curState?.ponds)) {
        for (const pond of curState.ponds) {
          const dx = curPx - pond.x;
          const dy = curPy - pond.y;
          if (dx * dx + dy * dy < (pond.radius + 6) * (pond.radius + 6)) {
            localInWater = true;
            break;
          }
        }
      }

      const nowTime = Date.now();
      if (localInWater) {
        wetUntilRef.current = nowTime + 4000; // Lingering wetness for 4 seconds
      }
      const localIsWet = localInWater || (wetUntilRef.current && nowTime < wetUntilRef.current) || Boolean(myPlayer?.isWet);
      const inWaterFinal = localInWater || Boolean(myPlayer?.inWater);

      // Client-side movement prediction + local obstacle sliding + smooth server reconciliation
      if (myPlayer) {
        const sessionChanged = curState?.sessionId && localPredictedRef.current.sessionId !== curState.sessionId;
        if (!localPredictedRef.current.initialized || sessionChanged) {
          localPredictedRef.current = {
            x: myPlayer.x,
            y: myPlayer.y,
            initialized: true,
            sessionId: curState?.sessionId || null
          };
          smoothCamRef.current = { x: myPlayer.x, y: myPlayer.y };
        } else {
          // 1. Apply instant local WASD / Mobile movement prediction if alive
          let mx = 0;
          let my = 0;
          if (myPlayer.isAlive) {
            const keys = keysDownRef?.current;
            if (keys) {
              if (keys.w) my -= 1;
              if (keys.s) my += 1;
              if (keys.a) mx -= 1;
              if (keys.d) mx += 1;
            }
            if (mx === 0 && my === 0 && mobileMoveRef?.current) {
              mx = mobileMoveRef.current.x || 0;
              my = mobileMoveRef.current.y || 0;
            }
          }

          const isMovingLocally = mx !== 0 || my !== 0;
          if (isMovingLocally) {
            const len = Math.hypot(mx, my) || 1;
            const nx = mx / len;
            const ny = my / len;

            let speedMultiplier = inWaterFinal ? 0.55 : (localIsWet ? 0.75 : 1.0);
            if ((myPlayer.boost || 0) > 0) {
              speedMultiplier += ((myPlayer.boost || 0) / 100) * 0.3;
            }
            const step = 6.8 * speedMultiplier * dtScale;
            const pRadius = myPlayer.radius || 20;

            // Axis-separated local movement & smooth wall sliding (exact match with server!)
            localPredictedRef.current.x = Math.max(pRadius, Math.min(mapSize - pRadius, localPredictedRef.current.x + nx * step));
            resolveLocalObstacles(localPredictedRef.current, pRadius, curState?.obstacles, curState?.circularObstacles);

            localPredictedRef.current.y = Math.max(pRadius, Math.min(mapSize - pRadius, localPredictedRef.current.y + ny * step));
            resolveLocalObstacles(localPredictedRef.current, pRadius, curState?.obstacles, curState?.circularObstacles);
          }

          // 2. Smoothly reconcile toward authoritative server position (no rubber-band snaps!)
          const dx = myPlayer.x - localPredictedRef.current.x;
          const dy = myPlayer.y - localPredictedRef.current.y;
          const dist = Math.hypot(dx, dy);

          if (dist > 220) {
            // Large warp or respawn: snap immediately
            localPredictedRef.current.x = myPlayer.x;
            localPredictedRef.current.y = myPlayer.y;
          } else if (dist > 1.5) {
            // Gentle convergence while moving (avoids ping pullback), firmer convergence when idle
            const pullRate = isMovingLocally ? 7.5 : 16.0;
            const alpha = 1 - Math.exp(-pullRate * dt);
            localPredictedRef.current.x += dx * alpha;
            localPredictedRef.current.y += dy * alpha;
          }
        }

        // Detect damage taken for full-screen red flash
        if (prevHpRef.current !== null && myPlayer.hp < prevHpRef.current - 0.5) {
          const lost = prevHpRef.current - myPlayer.hp;
          damageFlashRef.current = Math.min(0.70, 0.30 + lost * 0.02);
        }
        prevHpRef.current = myPlayer.hp;
      }

      const targetCamX = localPredictedRef.current.initialized ? localPredictedRef.current.x : 2100;
      const targetCamY = localPredictedRef.current.initialized ? localPredictedRef.current.y : 2100;

      // Frame-rate independent ultra-smooth camera glide following player
      const camAlpha = 1 - Math.exp(-18 * dt);
      smoothCamRef.current.x += (targetCamX - smoothCamRef.current.x) * camAlpha;
      smoothCamRef.current.y += (targetCamY - smoothCamRef.current.y) * camAlpha;
      const camX = smoothCamRef.current.x;
      const camY = smoothCamRef.current.y;

      // Determine camera zoom based on equipped scope
      const scopeKey = myPlayer?.scope || '1x';
      const targetScopeZoom = SCOPES[scopeKey]?.zoom || 1.65;

      // Anti-zoom exploit normalization: Keep visible map viewport invariant to window size / zoom
      const refDiag = Math.hypot(1366, 768);
      const screenDiag = Math.hypot(width, height);
      const resolutionFactor = screenDiag / refDiag;
      const targetEffectiveZoom = targetScopeZoom * Math.max(0.75, resolutionFactor);

      // Smooth cinematic zoom transition when equipping/changing scopes (e.g. 1x -> 4x -> 8x)
      if (!smoothZoomRef.current || Math.abs(smoothZoomRef.current - targetEffectiveZoom) > 5) {
        smoothZoomRef.current = targetEffectiveZoom;
      } else {
        const zoomAlpha = 1 - Math.exp(-5 * dt);
        smoothZoomRef.current += (targetEffectiveZoom - smoothZoomRef.current) * zoomAlpha;
      }
      const effectiveZoom = smoothZoomRef.current;
      effectiveZoomRef.current = effectiveZoom;

      // Viewport culling boundaries (only render what is visible + small buffer)
      const halfW = (width / 2) / effectiveZoom + 120;
      const halfH = (height / 2) / effectiveZoom + 120;
      const minX = camX - halfW;
      const maxX = camX + halfW;
      const minY = camY - halfH;
      const maxY = camY + halfH;

      // 1. Clear background
      ctx.fillStyle = '#0a0f1d';
      ctx.fillRect(0, 0, width, height);

      // Save base transform
      ctx.save();

      // Camera transformation: Center on player, scale by normalized effective zoom, translate to world
      ctx.translate(width / 2, height / 2);
      ctx.scale(effectiveZoom, effectiveZoom);
      ctx.translate(-camX, -camY);

      // 2. Render Ground Terrain (Tactical dark grass with subtle grid)
      ctx.fillStyle = '#162217';
      ctx.fillRect(0, 0, mapSize, mapSize);

      // Subtle tactical terrain grid
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
      ctx.lineWidth = 1;
      const gridSize = 100;
      const startGridX = Math.max(0, Math.floor(minX / gridSize) * gridSize);
      const endGridX = Math.min(mapSize, Math.ceil(maxX / gridSize) * gridSize);
      for (let x = startGridX; x <= endGridX; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, Math.max(0, minY));
        ctx.lineTo(x, Math.min(mapSize, maxY));
        ctx.stroke();
      }
      const startGridY = Math.max(0, Math.floor(minY / gridSize) * gridSize);
      const endGridY = Math.min(mapSize, Math.ceil(maxY / gridSize) * gridSize);
      for (let y = startGridY; y <= endGridY; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(Math.max(0, minX), y);
        ctx.lineTo(Math.min(mapSize, maxX), y);
        ctx.stroke();
      }

      // Outer map void boundary
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 6;
      ctx.strokeRect(0, 0, mapSize, mapSize);

      // 3. Render Water Ponds (Culled)
      if (Array.isArray(curState?.ponds)) {
        curState.ponds.forEach(pond => {
          if (pond.x + pond.radius < minX || pond.x - pond.radius > maxX || pond.y + pond.radius < minY || pond.y - pond.radius > maxY) return;

          ctx.save();
          // Sandy shoreline
          ctx.beginPath();
          ctx.arc(pond.x, pond.y, pond.radius + 14, 0, Math.PI * 2);
          ctx.fillStyle = '#b45309';
          ctx.fill();

          // Water body
          ctx.beginPath();
          ctx.arc(pond.x, pond.y, pond.radius, 0, Math.PI * 2);
          ctx.fillStyle = '#0284c7';
          ctx.fill();

          // Double water ripple waves
          const rippleRadius1 = pond.radius * (0.35 + 0.3 * Math.sin(Date.now() / 600));
          ctx.beginPath();
          ctx.arc(pond.x, pond.y, rippleRadius1, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          const rippleRadius2 = pond.radius * (0.65 + 0.25 * Math.sin(Date.now() / 800 + 1));
          ctx.beginPath();
          ctx.arc(pond.x, pond.y, rippleRadius2, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(186, 230, 253, 0.25)';
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.restore();
        });
      }

      // 4. Render Ground Loot with Zoom-Compensated Scale (Culled & Optimized - No expensive shadowBlur)
      if (Array.isArray(curState?.loot)) {
        const zoomScale = Math.max(1.0, Math.min(2.8, 1.65 / effectiveZoom));

        curState.loot.forEach(item => {
          // Viewport culling check
          if (item.x < minX || item.x > maxX || item.y < minY || item.y > maxY) return;

          ctx.save();
          const bob = Math.sin(Date.now() / 250) * 2.5 * zoomScale;

          // Resolve image key
          let imgKey = null;
          if (item.type === 'weapon' && item.itemKey) {
            imgKey = item.itemKey;
          } else if (item.type === 'scope' && (item.itemKey || item.scopeKey)) {
            imgKey = item.itemKey || item.scopeKey;
          } else if (item.type === 'heal' && (item.itemKey || item.healType)) {
            imgKey = item.itemKey || item.healType;
          } else if (item.type === 'helmet' && item.level) {
            imgKey = `helmet_${item.level}`;
          } else if (item.type === 'vest' && item.level) {
            imgKey = `vest_${item.level}`;
          } else if (item.type === 'grenade') {
            imgKey = 'grenade';
          }

          const lootImg = imgKey ? lootImagesRef.current[imgKey] : null;
          const isLootLoaded = lootImg && lootImg.complete && lootImg.naturalWidth > 0;

          // Crisp colored loot base ring (no expensive shadowBlur)
          const glowColor = item.type === 'weapon'
            ? '#fbbf24'
            : (item.type === 'scope'
                ? '#a855f7'
                : (item.type === 'helmet' || item.type === 'vest'
                    ? '#38bdf8'
                    : (item.type === 'grenade' ? '#f97316' : '#10b981')));

          // Loot pedestal base
          const baseRadius = 20 * zoomScale;
          ctx.beginPath();
          ctx.arc(item.x, item.y, baseRadius, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          ctx.fill();
          ctx.strokeStyle = glowColor;
          ctx.lineWidth = 2.5 * zoomScale;
          ctx.stroke();

          // Subtle outer halo ring
          ctx.beginPath();
          ctx.arc(item.x, item.y, baseRadius + 3.5 * zoomScale, 0, Math.PI * 2);
          ctx.strokeStyle = `${glowColor}50`;
          ctx.lineWidth = 1.5 * zoomScale;
          ctx.stroke();

          // Draw procedural asset image if loaded, otherwise fallback to emoji icon
          if (isLootLoaded) {
            const imgSize = (item.type === 'weapon' ? 38 : (item.type === 'grenade' ? 26 : 28)) * zoomScale;
            ctx.drawImage(
              lootImg,
              item.x - imgSize / 2,
              item.y - imgSize / 2 + bob,
              imgSize,
              imgSize
            );
          } else {
            ctx.font = `${Math.round(18 * zoomScale)}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(item.icon || (item.type === 'grenade' ? '💣' : '📦'), item.x, item.y + bob);
          }

          // Name pill tag (high-contrast readable badge)
          const tagFontSize = Math.max(9, Math.round(9 * zoomScale));
          ctx.font = `bold ${tagFontSize}px sans-serif`;
          const text = item.name || (item.type === 'grenade' ? '💣 El Bombası' : '');
          const metrics = ctx.measureText(text);
          const padX = 6 * zoomScale;
          const padY = 3 * zoomScale;
          const tagW = metrics.width + padX * 2;
          const tagH = tagFontSize + padY * 2;
          const tagY = item.y + baseRadius + 4 * zoomScale;

          // Tag background pill
          ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
          ctx.beginPath();
          ctx.roundRect(item.x - tagW / 2, tagY, tagW, tagH, 4 * zoomScale);
          ctx.fill();
          ctx.strokeStyle = glowColor;
          ctx.lineWidth = 1 * zoomScale;
          ctx.stroke();

          // Tag text
          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(text, item.x, tagY + tagH / 2);

          ctx.restore();
        });
      }

      // 5. Render Rectangular Obstacles (Culled)
      if (Array.isArray(curState?.obstacles)) {
        curState.obstacles.forEach(ob => {
          if (ob.x + ob.w < minX || ob.x > maxX || ob.y + ob.h < minY || ob.y > maxY) return;

          ctx.save();

          if (ob.type === 'crate') {
            // Wooden Breakable Crate - Kademeli küçülme ve kırılma efekti!
            const hpRatio = Math.max(0.15, Math.min(1, (ob.hp / (ob.maxHp || 60))));
            const scale = 0.55 + 0.45 * hpRatio;
            const curW = ob.w * scale;
            const curH = ob.h * scale;
            const drawX = ob.x + (ob.w - curW) / 2;
            const drawY = ob.y + (ob.h - curH) / 2;

            // Base wood crate
            ctx.fillStyle = '#854d0e';
            ctx.fillRect(drawX, drawY, curW, curH);

            // Crate slats & diagonals
            ctx.strokeStyle = '#451a03';
            ctx.lineWidth = Math.max(1.5, 3 * scale);
            ctx.strokeRect(drawX + 2, drawY + 2, curW - 4, curH - 4);
            ctx.beginPath();
            ctx.moveTo(drawX, drawY);
            ctx.lineTo(drawX + curW, drawY + curH);
            ctx.moveTo(drawX + curW, drawY);
            ctx.lineTo(drawX, drawY + curH);
            ctx.stroke();

            // Fracture cracks if damaged
            if (hpRatio < 0.8) {
              ctx.strokeStyle = 'rgba(20, 10, 5, 0.85)';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(drawX + curW * 0.3, drawY + 2);
              ctx.lineTo(drawX + curW * 0.48, drawY + curH * 0.5);
              ctx.lineTo(drawX + curW * 0.38, drawY + curH - 2);
              ctx.stroke();
            }
            if (hpRatio < 0.45) {
              ctx.strokeStyle = 'rgba(15, 7, 3, 0.95)';
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.moveTo(drawX + 2, drawY + curH * 0.6);
              ctx.lineTo(drawX + curW * 0.55, drawY + curH * 0.42);
              ctx.lineTo(drawX + curW - 2, drawY + curH * 0.3);
              ctx.stroke();
            }

            // Crate HP bar if damaged
            if (ob.hp < (ob.maxHp || 60)) {
              ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
              ctx.fillRect(drawX + 2, drawY - 9, curW - 4, 3.5);
              ctx.fillStyle = hpRatio > 0.5 ? '#eab308' : '#ef4444';
              ctx.fillRect(drawX + 2, drawY - 9, (curW - 4) * hpRatio, 3.5);
            }
          } else if (ob.type === 'container') {
            // Shipping Container
            const color = ob.color || '#dc2626';
            ctx.fillStyle = color;
            ctx.fillRect(ob.x, ob.y, ob.w, ob.h);

            // Metallic sheen border
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 3;
            ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);

            // Corrugated metal ridges
            ctx.lineWidth = 2;
            const isHorizontal = ob.w > ob.h;
            if (isHorizontal) {
              for (let rx = ob.x + 10; rx < ob.x + ob.w - 6; rx += 14) {
                ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
                ctx.beginPath();
                ctx.moveTo(rx, ob.y + 2);
                ctx.lineTo(rx, ob.y + ob.h - 2);
                ctx.stroke();

                ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
                ctx.beginPath();
                ctx.moveTo(rx + 2, ob.y + 2);
                ctx.lineTo(rx + 2, ob.y + ob.h - 2);
                ctx.stroke();
              }
            } else {
              for (let ry = ob.y + 10; ry < ob.y + ob.h - 6; ry += 14) {
                ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
                ctx.beginPath();
                ctx.moveTo(ob.x + 2, ry);
                ctx.lineTo(ob.x + ob.w - 2, ry);
                ctx.stroke();

                ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
                ctx.beginPath();
                ctx.moveTo(ob.x + 2, ry + 2);
                ctx.lineTo(ob.x + ob.w - 2, ry + 2);
                ctx.stroke();
              }
            }

            // Small "METAL / RICOCHET" label icon
            ctx.font = 'bold 9px sans-serif';
            ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
            ctx.textAlign = 'center';
            ctx.fillText('⚡ METAL', ob.x + ob.w / 2, ob.y + ob.h / 2 + 3);
          } else if (ob.type === 'stone') {
            // Concrete Bunker & Brick House Walls (Previously invisible!)
            // Subtle drop shadow for depth
            ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
            ctx.fillRect(ob.x + 4, ob.y + 4, ob.w, ob.h);

            // Solid reinforced concrete body
            ctx.fillStyle = '#64748b';
            ctx.fillRect(ob.x, ob.y, ob.w, ob.h);

            // Top bevel highlight
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(ob.x, ob.y, ob.w, Math.min(4, ob.h));

            // Concrete block seams
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
            ctx.lineWidth = 1.5;
            if (ob.w >= ob.h && ob.w > 40) {
              for (let bx = ob.x + 32; bx < ob.x + ob.w - 8; bx += 32) {
                ctx.beginPath();
                ctx.moveTo(bx, ob.y);
                ctx.lineTo(bx, ob.y + ob.h);
                ctx.stroke();
              }
            } else if (ob.h > ob.w && ob.h > 40) {
              for (let by = ob.y + 32; by < ob.y + ob.h - 8; by += 32) {
                ctx.beginPath();
                ctx.moveTo(ob.x, by);
                ctx.lineTo(ob.x + ob.w, by);
                ctx.stroke();
              }
            }

            // Crisp dark border so players always clearly see exact collision edges
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 2.5;
            ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);
          } else if (ob.type === 'wall') {
            ctx.fillStyle = '#475569';
            ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 2;
            ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);
          }

          ctx.restore();
        });
      }

      // 6. Render Circular Obstacles (Barrels, Rocks, Trees - Culled)
      if (Array.isArray(curState?.circularObstacles)) {
        curState.circularObstacles.forEach(cob => {
          if (cob.x + cob.radius < minX || cob.x - cob.radius > maxX || cob.y + cob.radius < minY || cob.y - cob.radius > maxY) return;

          ctx.save();

          if (cob.type === 'barrel') {
            // Explosive Red Barrel
            ctx.beginPath();
            ctx.arc(cob.x, cob.y, cob.radius, 0, Math.PI * 2);
            ctx.fillStyle = '#dc2626';
            ctx.fill();
            ctx.strokeStyle = '#7f1d1d';
            ctx.lineWidth = 3;
            ctx.stroke();

            // Hazard Warning stripes
            ctx.beginPath();
            ctx.arc(cob.x, cob.y, cob.radius * 0.5, 0, Math.PI * 2);
            ctx.fillStyle = '#facc15';
            ctx.fill();

            ctx.font = 'bold 12px sans-serif';
            ctx.fillStyle = '#000000';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('☣', cob.x, cob.y);
          } else if (cob.type === 'rock') {
            // Boulder / Rock
            ctx.beginPath();
            ctx.arc(cob.x, cob.y, cob.radius, 0, Math.PI * 2);
            ctx.fillStyle = '#64748b';
            ctx.fill();
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 3;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(cob.x - cob.radius * 0.25, cob.y - cob.radius * 0.25, cob.radius * 0.45, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
            ctx.fill();
          } else if (cob.type === 'tree') {
            // Tree Canopy Foliage Overhead (semi-transparent so solid trunk collision boundary is crystal clear)
            const canopyR = cob.canopyRadius || cob.radius * 2.4;
            ctx.beginPath();
            ctx.arc(cob.x, cob.y, canopyR, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(21, 128, 61, 0.72)';
            ctx.fill();

            // Canopy inner highlight
            ctx.beginPath();
            ctx.arc(cob.x - canopyR * 0.2, cob.y - canopyR * 0.2, canopyR * 0.55, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(34, 197, 94, 0.30)';
            ctx.fill();

            // Solid Tree Trunk (matches exact collision radius!)
            ctx.beginPath();
            ctx.arc(cob.x, cob.y, cob.radius, 0, Math.PI * 2);
            ctx.fillStyle = '#78350f';
            ctx.fill();
            ctx.strokeStyle = '#451a03';
            ctx.lineWidth = 2;
            ctx.stroke();
          }

          ctx.restore();
        });
      }

      // 7. Render Flying Bullets (Optimized)
      if (Array.isArray(curState?.bullets)) {
        curState.bullets.forEach(b => {
          if (b.x < minX || b.x > maxX || b.y < minY || b.y > maxY) return;
          ctx.save();
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.hasRicocheted ? 4.5 : 3.5, 0, Math.PI * 2);
          ctx.fillStyle = b.hasRicocheted ? '#fef08a' : (b.color || '#fef08a');
          ctx.fill();

          // Tracer line
          ctx.beginPath();
          ctx.moveTo(b.x, b.y);
          ctx.lineTo(b.x - b.vx * 2, b.y - b.vy * 2);
          ctx.strokeStyle = b.hasRicocheted ? '#fbbf24' : (b.color || '#fef08a');
          ctx.lineWidth = b.hasRicocheted ? 3.5 : 2.5;
          ctx.stroke();
          ctx.restore();
        });
      }

      // 7b. Render Thrown Flying & Landed Ticking Grenades
      if (Array.isArray(curState?.thrownGrenades)) {
        curState.thrownGrenades.forEach(g => {
          if (g.x < minX - 100 || g.x > maxX + 100 || g.y < minY - 100 || g.y > maxY + 100) return;

          const now = Date.now();
          const remainingFuseMs = Math.max(0, (g.fuseEndTime || now + 2000) - now);
          const remainingSec = (remainingFuseMs / 1000).toFixed(1);
          const blastRadius = g.radius || 130;

          // Parabolic height arc if still in flight
          let heightOffset = 0;
          if (g.landTime && now < g.landTime) {
            const flightDuration = Math.max(1, g.landTime - g.startTime);
            const t = Math.min(1, Math.max(0, (now - g.startTime) / flightDuration));
            heightOffset = Math.sin(t * Math.PI) * 45; // parabolic jump height
          }

          // If landed on the ground, render a flashing pulsing danger blast radius so everyone clearly sees the danger zone!
          if (g.isLanded || (g.landTime && now >= g.landTime)) {
            ctx.save();
            // Ground warning circle (flashes faster as fuse ticks down)
            const pulseRate = remainingFuseMs < 800 ? 50 : (remainingFuseMs < 1500 ? 100 : 200);
            const pulse = (Math.sin(now / pulseRate) + 1) / 2;

            ctx.beginPath();
            ctx.arc(g.x, g.y, blastRadius, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(239, 68, 68, ${0.08 + pulse * 0.12})`;
            ctx.fill();
            ctx.strokeStyle = `rgba(239, 68, 68, ${0.5 + pulse * 0.4})`;
            ctx.lineWidth = 2.5;
            ctx.setLineDash([8, 6]);
            ctx.stroke();
            ctx.setLineDash([]);

            // Danger countdown tag on ground
            ctx.font = '900 13px "Inter", sans-serif';
            ctx.fillStyle = '#ef4444';
            ctx.textAlign = 'center';
            ctx.fillText(`💣 ${remainingSec}s`, g.x, g.y - blastRadius - 6);

            ctx.restore();
          }

          ctx.save();
          // Shadow on ground
          ctx.beginPath();
          ctx.ellipse(g.x, g.y + 4, 8, 5, 0, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(0, 0, 0, 0.40)';
          ctx.fill();

          // Grenade body elevated by heightOffset
          ctx.translate(g.x, g.y - heightOffset);

          // Spinning rotation
          const spin = ((now - (g.startTime || 0)) / 90) % (Math.PI * 2);
          ctx.rotate(spin);

          const grImg = lootImagesRef.current['grenade'];
          if (grImg && grImg.complete && grImg.naturalWidth > 0) {
            ctx.drawImage(grImg, -11, -11, 22, 22);
          } else {
            ctx.font = '16px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('💣', 0, 0);
          }

          // Blinking red fuse LED & spark
          const fuseFlash = Math.sin(now / 50) > 0;
          ctx.beginPath();
          ctx.arc(0, -9, 3, 0, Math.PI * 2);
          ctx.fillStyle = fuseFlash ? '#ef4444' : '#f59e0b';
          ctx.fill();

          // Smoke spark trails while airborne
          if (heightOffset > 5 && Math.random() < 0.4) {
            sparksRef.current.push({
              x: g.x + (Math.random() - 0.5) * 6,
              y: g.y - heightOffset,
              vx: (Math.random() - 0.5) * 1.5,
              vy: -1 - Math.random() * 2,
              size: 2.5,
              color: '#f97316',
              life: 0.5
            });
          }

          ctx.restore();
        });
      }

      // 8. Render Players & Cloud / Bush Camouflage
      if (Array.isArray(curState?.players)) {
        curState.players.forEach(p => {
          if (!p.isAlive) return;

          const isSelf = p.id === curMyPlayerId;

          let renderX = p.x;
          let renderY = p.y;
          let renderAngle = p.angle || 0;

          if (isSelf && localPredictedRef.current.initialized) {
            renderX = localPredictedRef.current.x;
            renderY = localPredictedRef.current.y;
            if (localAimAngleRef.current !== null) {
              renderAngle = localAimAngleRef.current;
            }
          } else {
            let interp = interpPlayersRef.current[p.id];
            if (!interp) {
              interp = { x: p.x, y: p.y, angle: p.angle || 0 };
              interpPlayersRef.current[p.id] = interp;
            } else {
              const otherAlpha = 1 - Math.exp(-16 * dt);
              interp.x += (p.x - interp.x) * otherAlpha;
              interp.y += (p.y - interp.y) * otherAlpha;
              let diff = (p.angle || 0) - interp.angle;
              while (diff < -Math.PI) diff += Math.PI * 2;
              while (diff > Math.PI) diff -= Math.PI * 2;
              interp.angle += diff * otherAlpha;
            }
            renderX = interp.x;
            renderY = interp.y;
            renderAngle = interp.angle;
          }

          // Check if player is concealed in a bush
          let insideBush = false;
          if (Array.isArray(curState?.bushes)) {
            for (const bush of curState.bushes) {
              const dx = renderX - bush.x;
              const dy = renderY - bush.y;
              if (dx * dx + dy * dy < bush.radius * bush.radius) {
                insideBush = true;
                break;
              }
            }
          }

          // Check if player is concealed under a moving fog cloud
          let insideCloud = Boolean(p.inCloud);
          if (!insideCloud && Array.isArray(curState?.clouds)) {
            for (const cloud of curState.clouds) {
              const dx = renderX - cloud.x;
              const dy = renderY - cloud.y;
              if (dx * dx + dy * dy < cloud.radius * cloud.radius * 0.95) {
                insideCloud = true;
                break;
              }
            }
          }

          // Stealth Rule: If concealed under cloud or inside bush, enemies cannot see the player unless they shoot!
          if ((insideBush || insideCloud) && !isSelf) {
            if (!p.isShooting) return;
          }

          ctx.save();
          ctx.translate(renderX, renderY);
          ctx.rotate(renderAngle);

          if ((insideBush || insideCloud) && isSelf) {
            ctx.globalAlpha = 0.50; // Semi-transparent stealth indicator for self
          }

          // If in water, draw swimming/wading ripple ring around player
          if ((isSelf && inWaterFinal) || p.inWater) {
            ctx.beginPath();
            ctx.arc(0, 0, p.radius + 6 + Math.sin(Date.now() / 200) * 3, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
            ctx.lineWidth = 2.5;
            ctx.stroke();
          }

          // Hands & Weapon / Melee / Grenade
          const active = p.weapons ? p.weapons[p.activeSlot] : null;
          const isGrenadeSlot = p.activeSlot === 'grenade';
          const isMelee = !active || active.isMelee;

          if (isGrenadeSlot) {
            // Holding Tactical Grenade
            ctx.beginPath();
            ctx.arc(14, -10, 7.5, 0, Math.PI * 2);
            ctx.fillStyle = '#f59e0b';
            ctx.fill();
            ctx.strokeStyle = '#78350f';
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(18, 6, 7.5, 0, Math.PI * 2);
            ctx.fillStyle = '#f59e0b';
            ctx.fill();
            ctx.strokeStyle = '#78350f';
            ctx.lineWidth = 2;
            ctx.stroke();

            // Grenade body held in hands
            ctx.beginPath();
            ctx.arc(20, 0, 7.5, 0, Math.PI * 2);
            ctx.fillStyle = '#166534';
            ctx.fill();
            ctx.strokeStyle = '#14532d';
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.font = '11px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('💣', 20, 0);
          } else if (isMelee) {
            const punchOffset = p.isPunching ? 14 : 0;
            const rightHandX = 14 + (p.lastMeleePunchHand === 1 ? punchOffset : 0);
            const leftHandX = 14 + (p.lastMeleePunchHand === -1 ? punchOffset : 0);

            // Left Hand
            ctx.beginPath();
            ctx.arc(leftHandX, -16, 7.5, 0, Math.PI * 2);
            ctx.fillStyle = '#f59e0b';
            ctx.fill();
            ctx.strokeStyle = '#78350f';
            ctx.lineWidth = 2;
            ctx.stroke();

            // Right Hand
            ctx.beginPath();
            ctx.arc(rightHandX, 16, 7.5, 0, Math.PI * 2);
            ctx.fillStyle = '#f59e0b';
            ctx.fill();
            ctx.strokeStyle = '#78350f';
            ctx.lineWidth = 2;
            ctx.stroke();
          } else {
            // Gun Barrel
            const weaponLen = active.length || 32;
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(8, -3.5, weaponLen, 7);
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(8, -3.5, weaponLen, 7);

            // Hands gripping weapon
            ctx.beginPath();
            ctx.arc(14, -13, 7, 0, Math.PI * 2);
            ctx.fillStyle = '#f59e0b';
            ctx.fill();
            ctx.strokeStyle = '#78350f';
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(weaponLen - 6, 7, 7, 0, Math.PI * 2);
            ctx.fillStyle = '#f59e0b';
            ctx.fill();
            ctx.strokeStyle = '#78350f';
            ctx.lineWidth = 2;
            ctx.stroke();
          }

          // Main Player Circle Body
          ctx.beginPath();
          ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
          ctx.fillStyle = isSelf ? '#38bdf8' : '#f87171';
          ctx.fill();
          ctx.strokeStyle = isSelf ? '#0284c7' : '#dc2626';
          ctx.lineWidth = 3;
          ctx.stroke();

          // Vest Armor Outline
          if (p.vestLevel > 0) {
            ctx.beginPath();
            ctx.arc(0, 0, p.radius - 4, 0, Math.PI * 2);
            ctx.strokeStyle = '#3b82f6';
            ctx.lineWidth = 3.5;
            ctx.stroke();
          }

          // Helmet Armor Outline
          if (p.helmetLevel > 0) {
            ctx.beginPath();
            ctx.arc(0, 0, p.radius * 0.45, 0, Math.PI * 2);
            ctx.fillStyle = '#1e293b';
            ctx.fill();
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 2;
            ctx.stroke();
          }

          // Invulnerability Shield Glow
          if (p.isInvulnerable) {
            ctx.beginPath();
            ctx.arc(0, 0, p.radius + 6, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
            ctx.lineWidth = 3;
            ctx.setLineDash([6, 6]);
            ctx.stroke();
            ctx.setLineDash([]);
          }

          // Reload Progress Ring & Countdown inside Player
          const isReloading = Boolean(active && active.isReloading && active.reloadEndTime && active.reloadEndTime > Date.now());
          if (isReloading) {
            const totalReload = active.reloadTime || 3000;
            const remainingMs = Math.max(0, active.reloadEndTime - Date.now());
            const reloadProgress = Math.min(1, Math.max(0, 1 - (remainingMs / totalReload)));
            const countdownSec = Math.max(1, Math.ceil(remainingMs / 1000));

            // Background circular track around player
            ctx.beginPath();
            ctx.arc(0, 0, p.radius + 12, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.8)';
            ctx.lineWidth = 5;
            ctx.stroke();

            // Clockwise reload sweep arc
            ctx.beginPath();
            ctx.arc(
              0,
              0,
              p.radius + 12,
              -Math.PI / 2,
              -Math.PI / 2 + Math.PI * 2 * reloadProgress
            );
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 5;
            ctx.lineCap = 'round';
            ctx.stroke();

            // Inside player center: bold numeric countdown from 3 to 1
            ctx.save();
            ctx.rotate(-renderAngle); // keep countdown text upright regardless of aim angle
            ctx.font = '900 15px "Inter", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 3.5;
            ctx.strokeText(String(countdownSec), 0, 0);
            ctx.fillStyle = '#fef08a';
            ctx.fillText(String(countdownSec), 0, 0);
            ctx.restore();
          }

          ctx.restore();

          // Player Name & HP overhead tag
          ctx.save();
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#ffffff';
          ctx.fillText(`${p.avatar || ''} ${p.name}`, renderX, renderY - p.radius - 16);

          // Small HP Bar overhead
          const hpWidth = 36;
          const hpHeight = 4;
          const hpRatio = Math.max(0, p.hp / p.maxHp);
          ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
          ctx.fillRect(renderX - hpWidth / 2, renderY - p.radius - 12, hpWidth, hpHeight);
          ctx.fillStyle = hpRatio > 0.5 ? '#22c55e' : (hpRatio > 0.25 ? '#f59e0b' : '#ef4444');
          ctx.fillRect(renderX - hpWidth / 2, renderY - p.radius - 12, hpWidth * hpRatio, hpHeight);

          ctx.restore();

          // --- TACTICAL GRENADE: CLEAR AIM PREVIEW & THROW MECHANIC ---
          const isGrenadeEquipped = isSelf && p.activeSlot === 'grenade' && (p.grenades || 0) > 0;

          // Clear Aiming Guide (Mouse cursor moving around, shows exact flight path and 130px blast landing zone)
          if (isGrenadeEquipped) {
            const mX = grenadeMousePosRef.current.x;
            const mY = grenadeMousePosRef.current.y;
            const aimWorldX = camX + (mX - width / 2) / effectiveZoom;
            const aimWorldY = camY + (mY - height / 2) / effectiveZoom;
            const dx = aimWorldX - renderX;
            const dy = aimWorldY - renderY;
            const rawDist = Math.hypot(dx, dy);
            const MAX_RANGE = 550;
            const targetDist = Math.min(MAX_RANGE, Math.max(40, rawDist));
            const angle = Math.atan2(dy, dx);
            const previewX = renderX + Math.cos(angle) * targetDist;
            const previewY = renderY + Math.sin(angle) * targetDist;

            ctx.save();

            // Parabolic-feel dashed trajectory curve
            ctx.beginPath();
            ctx.setLineDash([8, 6]);
            ctx.moveTo(renderX, renderY);
            ctx.lineTo(previewX, previewY);
            ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
            ctx.lineWidth = 2.5;
            ctx.stroke();
            ctx.setLineDash([]);

            // Red blast radius perimeter (exact 130 radius match with server)
            ctx.beginPath();
            ctx.arc(previewX, previewY, 130, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(239, 68, 68, 0.12)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)';
            ctx.lineWidth = 2.5;
            ctx.stroke();

            // Distinct Landing Target Ring & Center Pin
            ctx.beginPath();
            ctx.arc(previewX, previewY, 12, 0, Math.PI * 2);
            ctx.strokeStyle = '#f87171';
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(previewX, previewY, 5, 0, Math.PI * 2);
            ctx.fillStyle = '#ef4444';
            ctx.fill();

            // Crosshair ticks
            ctx.beginPath();
            ctx.moveTo(previewX - 18, previewY);
            ctx.lineTo(previewX + 18, previewY);
            ctx.moveTo(previewX, previewY - 18);
            ctx.lineTo(previewX, previewY + 18);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
            ctx.lineWidth = 2;
            ctx.stroke();

            // Instruction Label
            ctx.font = 'bold 12px "Inter", sans-serif';
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 3;
            const labelText = `🎯 BOMBA HEDEFİ (${Math.round(targetDist)}px) - [SOL TIK İLE AT]`;
            ctx.strokeText(labelText, previewX, previewY - 142);
            ctx.fillText(labelText, previewX, previewY - 142);

            ctx.restore();
          }
        });
      }

      // 9. Render Soft Bushes (Players inside are camouflaged - Culled)
      if (Array.isArray(curState?.bushes)) {
        curState.bushes.forEach(b => {
          if (b.x + b.radius < minX || b.x - b.radius > maxX || b.y + b.radius < minY || b.y - b.radius > maxY) return;

          ctx.save();
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(22, 101, 52, 0.85)';
          ctx.fill();

          ctx.beginPath();
          ctx.arc(b.x + b.radius * 0.2, b.y - b.radius * 0.2, b.radius * 0.6, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(34, 197, 94, 0.4)';
          ctx.fill();

          ctx.restore();
        });
      }

      // 9b. Render Drifting Volumetric Fog Clouds (Pre-rendered Offscreen Sprite - Ultra Fast!)
      if (Array.isArray(curState?.clouds) && cloudSpriteRef.current) {
        const sprite = cloudSpriteRef.current;
        curState.clouds.forEach(c => {
          if (c.x + c.radius < minX || c.x - c.radius > maxX || c.y + c.radius < minY || c.y - c.radius > maxY) return;
          ctx.drawImage(sprite, c.x - c.radius, c.y - c.radius, c.radius * 2, c.radius * 2);
        });
      }

      // 10. Render Safe Zone (Alan Modu Red Zone Boundary & Target Circle)
      if (curState?.mode === 'battle_royale' && curState?.zone) {
        const z = curState.zone;
        ctx.save();

        // Safe zone target circle (dotted white circle showing where the zone is shrinking to)
        if (z.targetRadius && z.targetRadius < z.currentRadius) {
          ctx.beginPath();
          ctx.setLineDash([12, 12]);
          ctx.arc(z.x, z.y, z.targetRadius, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Safe zone circle border
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.currentRadius, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.5;
        ctx.stroke();

        // Invert path clamped to visible viewport (avoids filling 8200x8200 offscreen area every frame!)
        ctx.beginPath();
        ctx.rect(minX - 100, minY - 100, (maxX - minX) + 200, (maxY - minY) + 200);
        ctx.arc(z.x, z.y, z.currentRadius, 0, Math.PI * 2, true);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
        ctx.fill();

        // Pulsing border aura
        const aura = (Math.sin(Date.now() / 200) + 1) / 2;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.currentRadius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(239, 68, 68, ${0.4 + aura * 0.5})`;
        ctx.lineWidth = 8;
        ctx.stroke();

        ctx.restore();
      }

      // Track crate damage and spawn wooden splinter particles (only when obstacles array changed!)
      if (Array.isArray(curState?.obstacles) && curState.obstacles !== lastObstaclesRef.current) {
        lastObstaclesRef.current = curState.obstacles;
        const curCrateMap = {};
        curState.obstacles.forEach(ob => {
          if (ob.type === 'crate') {
            curCrateMap[ob.id] = ob.hp;
            const prevHp = prevCrateHpRef.current[ob.id];
            if (prevHp !== undefined && ob.hp < prevHp) {
              // Crate took damage: spawn flying wood splinter chips
              const cx = ob.x + ob.w / 2;
              const cy = ob.y + ob.h / 2;
              const colors = ['#854d0e', '#a16207', '#ca8a04', '#713f12', '#d97706'];
              for (let i = 0; i < 8; i++) {
                const angle = Math.random() * Math.PI * 2;
                const spd = 2 + Math.random() * 4.5;
                sparksRef.current.push({
                  x: cx + Math.cos(angle) * 10,
                  y: cy + Math.sin(angle) * 10,
                  vx: Math.cos(angle) * spd,
                  vy: Math.sin(angle) * spd,
                  size: 3 + Math.random() * 3.5,
                  color: colors[Math.floor(Math.random() * colors.length)],
                  life: 1.0
                });
              }
            }
            prevCratePosRef.current[ob.id] = { x: ob.x + ob.w / 2, y: ob.y + ob.h / 2 };
          }
        });

        // Detect shattered crates (existed in prev frame, no longer in current)
        Object.keys(prevCrateHpRef.current).forEach(id => {
          if (curCrateMap[id] === undefined) {
            const pos = prevCratePosRef.current[id];
            if (pos) {
              const colors = ['#854d0e', '#a16207', '#ca8a04', '#713f12', '#451a03', '#f59e0b'];
              for (let i = 0; i < 18; i++) {
                const angle = Math.random() * Math.PI * 2;
                const spd = 3 + Math.random() * 6;
                sparksRef.current.push({
                  x: pos.x + Math.cos(angle) * 12,
                  y: pos.y + Math.sin(angle) * 12,
                  vx: Math.cos(angle) * spd,
                  vy: Math.sin(angle) * spd,
                  size: 4 + Math.random() * 4,
                  color: colors[Math.floor(Math.random() * colors.length)],
                  life: 1.2
                });
              }
              delete prevCratePosRef.current[id];
            }
          }
        });
        prevCrateHpRef.current = curCrateMap;
      }

      // Render & update active particle sparks & wood debris
      for (let sIdx = sparksRef.current.length - 1; sIdx >= 0; sIdx--) {
        const spark = sparksRef.current[sIdx];
        spark.x += spark.vx;
        spark.y += spark.vy;
        spark.vx *= 0.91;
        spark.vy *= 0.91;
        spark.life -= 0.038;
        if (spark.life <= 0) {
          sparksRef.current.splice(sIdx, 1);
          continue;
        }
        ctx.save();
        ctx.fillStyle = spark.color;
        ctx.globalAlpha = Math.max(0, Math.min(1, spark.life));
        ctx.fillRect(spark.x - spark.size / 2, spark.y - spark.size / 2, spark.size, spark.size);
        ctx.restore();
      }

      // Restore camera transform
      ctx.restore();

      // --- FULL-SCREEN OVERLAYS (Wet Vignette, Fog Mist, Damage Red Flash & Zone Danger Alert) ---
      // 1. Wet Blue Screen Tint, Vignette & Water Droplets (when wading or soaked)
      if (localIsWet) {
        const wetAlpha = inWaterFinal ? 0.55 : 0.35;
        const wetGrad = ctx.createRadialGradient(width / 2, height / 2, width * 0.20, width / 2, height / 2, width * 0.75);
        wetGrad.addColorStop(0, 'rgba(14, 165, 233, 0.04)');
        wetGrad.addColorStop(0.5, `rgba(2, 132, 199, ${wetAlpha * 0.55})`);
        wetGrad.addColorStop(0.85, `rgba(2, 132, 199, ${wetAlpha * 0.85})`);
        wetGrad.addColorStop(1, `rgba(3, 105, 161, ${wetAlpha})`);
        ctx.fillStyle = wetGrad;
        ctx.fillRect(0, 0, width, height);

        // Blue screen water tint overlay across the entire screen
        ctx.fillStyle = `rgba(14, 165, 233, ${inWaterFinal ? 0.14 : 0.07})`;
        ctx.fillRect(0, 0, width, height);

        // Water droplet highlights on screen corners
        ctx.save();
        ctx.fillStyle = 'rgba(224, 242, 254, 0.45)';
        const t = Date.now() / 300;
        const dropletPositions = [
          { x: 35 + Math.sin(t) * 8, y: 45 + Math.cos(t) * 6, r: 8 },
          { x: 60 + Math.sin(t + 0.5) * 6, y: 35 + Math.cos(t + 0.5) * 8, r: 5 },
          { x: width - 40 + Math.sin(t + 1) * 8, y: 55 + Math.cos(t + 1) * 8, r: 10 },
          { x: width - 70 + Math.sin(t + 1.5) * 7, y: 40 + Math.cos(t + 1.5) * 6, r: 6 },
          { x: 50 + Math.sin(t + 2) * 10, y: height - 50 + Math.cos(t + 2) * 7, r: 9 },
          { x: 80 + Math.sin(t + 2.5) * 6, y: height - 35 + Math.cos(t + 2.5) * 9, r: 5 },
          { x: width - 45 + Math.sin(t + 3) * 8, y: height - 45 + Math.cos(t + 3) * 10, r: 11 },
          { x: width - 75 + Math.sin(t + 3.5) * 7, y: height - 60 + Math.cos(t + 3.5) * 7, r: 6 }
        ];
        dropletPositions.forEach(d => {
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
      }

      // 1b. Atmospheric Fog Overlay when Local Player is inside a Drifting Cloud (Stealth Mist)
      if (myPlayer?.inCloud) {
        const fogGrad = ctx.createRadialGradient(width / 2, height / 2, width * 0.15, width / 2, height / 2, width * 0.70);
        fogGrad.addColorStop(0, 'rgba(226, 232, 240, 0.04)');
        fogGrad.addColorStop(0.55, 'rgba(203, 213, 225, 0.32)');
        fogGrad.addColorStop(1, 'rgba(148, 163, 184, 0.65)');
        ctx.fillStyle = fogGrad;
        ctx.fillRect(0, 0, width, height);

        // Stealth badge indicator
        ctx.save();
        ctx.font = 'bold 12px sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.fillText('☁️ SİS İÇİNDESİN (DÜŞMANLAR SENİ GÖREMEZ)', width / 2, height - 120);
        ctx.restore();
      }

      // 2. Full-Screen Red Damage Flash Vignette
      if (damageFlashRef.current > 0.01) {
        const dmgGrad = ctx.createRadialGradient(width / 2, height / 2, width * 0.2, width / 2, height / 2, width * 0.75);
        dmgGrad.addColorStop(0, 'rgba(239, 68, 68, 0)');
        dmgGrad.addColorStop(0.7, `rgba(220, 38, 38, ${damageFlashRef.current * 0.5})`);
        dmgGrad.addColorStop(1, `rgba(185, 28, 28, ${damageFlashRef.current})`);
        ctx.fillStyle = dmgGrad;
        ctx.fillRect(0, 0, width, height);

        damageFlashRef.current = Math.max(0, damageFlashRef.current - 0.022);
      }

      // 2b. Low HP Pulsing Blood Vignette & Danger Alert
      if (myPlayer && myPlayer.isAlive && myPlayer.hp <= 45) {
        const hpRatio = 1 - Math.max(0, myPlayer.hp / 45); // 0 at 45hp, 1 at 0hp
        const heartbeat = Math.sin(Date.now() / 180) * 0.5 + 0.5; // Quick pulse
        const alpha = Math.min(0.78, 0.22 + hpRatio * 0.34 + heartbeat * 0.22);

        const bloodGrad = ctx.createRadialGradient(
          width / 2, height / 2, Math.min(width, height) * 0.24,
          width / 2, height / 2, Math.max(width, height) * 0.72
        );
        bloodGrad.addColorStop(0, 'rgba(153, 27, 27, 0)');
        bloodGrad.addColorStop(0.60, `rgba(185, 28, 28, ${alpha * 0.45})`);
        bloodGrad.addColorStop(1, `rgba(127, 29, 29, ${alpha})`);
        ctx.fillStyle = bloodGrad;
        ctx.fillRect(0, 0, width, height);

        // Flashing thick red danger frame
        ctx.save();
        ctx.strokeStyle = `rgba(239, 68, 68, ${alpha * 0.85})`;
        ctx.lineWidth = 10 + heartbeat * 8;
        ctx.strokeRect(0, 0, width, height);
        ctx.restore();
      }

      // 3. Safe Zone Danger Alerts & Gas Pulsing
      if (curState?.mode === 'battle_royale' && curState?.zone && myPlayer) {
        const z = curState.zone;
        const distFromCenter = Math.hypot(myPlayer.x - z.x, myPlayer.y - z.y);
        const isOutsideZone = distFromCenter > z.currentRadius;

        if (isOutsideZone) {
          // Intense red toxic gas flashing around player
          const pulse = (Math.sin(Date.now() / 150) + 1) / 2;
          const gasGrad = ctx.createRadialGradient(width / 2, height / 2, width * 0.25, width / 2, height / 2, width * 0.72);
          gasGrad.addColorStop(0, 'rgba(239, 68, 68, 0.08)');
          gasGrad.addColorStop(0.7, `rgba(220, 38, 38, ${0.35 + pulse * 0.25})`);
          gasGrad.addColorStop(1, `rgba(185, 28, 28, ${0.55 + pulse * 0.3})`);
          ctx.fillStyle = gasGrad;
          ctx.fillRect(0, 0, width, height);
        } else if (z.isShrinking) {
          // Pulsing warning border when zone is actively shrinking
          const pulse = (Math.sin(Date.now() / 250) + 1) / 2;
          ctx.save();
          ctx.strokeStyle = `rgba(245, 158, 11, ${0.25 + pulse * 0.35})`;
          ctx.lineWidth = 14;
          ctx.strokeRect(0, 0, width, height);
          ctx.restore();
        }
      }

      // 11. Floating Tactical Minimap (HUD overlay on top right)
      const miniSize = 140;
      const miniPad = 16;
      const miniX = width - miniSize - miniPad;
      const miniY = miniPad;
      const miniScale = miniSize / mapSize;

      ctx.save();
      // Minimap background
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fillRect(miniX, miniY, miniSize, miniSize);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(miniX, miniY, miniSize, miniSize);

      // Minimap Ponds
      if (Array.isArray(curState?.ponds)) {
        curState.ponds.forEach(pond => {
          ctx.beginPath();
          ctx.arc(miniX + pond.x * miniScale, miniY + pond.y * miniScale, Math.max(2, pond.radius * miniScale), 0, Math.PI * 2);
          ctx.fillStyle = '#0284c7';
          ctx.fill();
        });
      }

      // Minimap Buildings / Stone Walls / Containers
      if (Array.isArray(curState?.obstacles)) {
        curState.obstacles.forEach(ob => {
          if (ob.type === 'wall' || ob.type === 'stone' || ob.type === 'container') {
            ctx.fillStyle = ob.type === 'container' ? '#f59e0b' : (ob.type === 'stone' ? '#94a3b8' : '#64748b');
            ctx.fillRect(miniX + ob.x * miniScale, miniY + ob.y * miniScale, Math.max(1.5, ob.w * miniScale), Math.max(1.5, ob.h * miniScale));
          }
        });
      }

      // Minimap Safe Zone & Target
      if (curState?.mode === 'battle_royale' && curState?.zone) {
        const z = curState.zone;
        if (z.targetRadius && z.targetRadius < z.currentRadius) {
          ctx.beginPath();
          ctx.setLineDash([4, 4]);
          ctx.arc(miniX + z.x * miniScale, miniY + z.y * miniScale, z.targetRadius * miniScale, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.beginPath();
        ctx.arc(miniX + z.x * miniScale, miniY + z.y * miniScale, z.currentRadius * miniScale, 0, Math.PI * 2);
        ctx.strokeStyle = z.isShrinking ? '#f59e0b' : '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Minimap Players - ONLY show self! (Düşmanların konumu gizlendi)
      if (Array.isArray(curState?.players)) {
        curState.players.forEach(p => {
          if (!p.isAlive) return;
          const isSelf = p.id === curMyPlayerId;
          if (!isSelf) return; // Rakipler haritada görünmez
          const px = localPredictedRef.current.initialized ? localPredictedRef.current.x : p.x;
          const py = localPredictedRef.current.initialized ? localPredictedRef.current.y : p.y;
          ctx.beginPath();
          ctx.arc(miniX + px * miniScale, miniY + py * miniScale, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = '#38bdf8';
          ctx.fill();

          // Radar ping around self
          ctx.beginPath();
          ctx.arc(miniX + px * miniScale, miniY + py * miniScale, 7.5 + Math.sin(Date.now() / 200) * 2.5, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        });
      }

      ctx.restore();

      animFrameRef.current = requestAnimationFrame(render);
    };

    animFrameRef.current = requestAnimationFrame(render);

    return () => {
      running = false;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [onAction, activeStateRef, keysDownRef, mobileMoveRef]); // Run continuous animation loop

  // Dynamic canvas resizing
  useEffect(() => {
    const handleResize = () => {
      if (canvasRef.current) {
        canvasRef.current.width = window.innerWidth;
        canvasRef.current.height = window.innerHeight;
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className="fixed inset-0 overflow-hidden bg-slate-950 select-none cursor-crosshair">
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
      />
    </div>
  );
}

export default React.memo(SurvivalCanvas);
