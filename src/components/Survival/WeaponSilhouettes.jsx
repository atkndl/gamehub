import React from 'react';

/**
 * Crisp inline tactical SVG silhouettes for Survival & Survival 3D HUD
 * Zero external image dependencies, razor-sharp at any scale, inherits `currentColor`.
 */
export function WeaponSilhouette({ weaponId, className = 'w-20 h-7' }) {
  switch (weaponId) {
    case 'm4a1':
      return (
        <svg viewBox="0 0 132 42" fill="currentColor" className={className} aria-hidden="true">
          {/* Tactical Carbine Stock */}
          <path d="M4 13 L26 14 L26 23 L16 23 L11 31 L4 31 Z" />
          {/* Buffer Tube & Upper/Lower Receiver */}
          <path d="M25 14 L38 14 L41 11 L70 11 L72 14 L72 24 L42 24 L37 22 L25 22 Z" />
          {/* Holo / Red-Dot Optic on Top Rail */}
          <path d="M46 6 L63 6 L65 11 L44 11 Z" opacity="0.92" />
          {/* Pistol Grip */}
          <path d="M40 23 L48 23 L44 37 L35 37 Z" />
          {/* Angled STANAG 5.56 Magazine */}
          <path d="M57 23 L66 23 L70 39 L61 39 Z" />
          {/* Quad-Rail Handguard & Vertical Foregrip */}
          <path d="M72 13 L103 13 L103 22 L72 22 Z" />
          <path d="M84 22 L90 22 L89 32 L85 32 Z" opacity="0.88" />
          {/* Front Sight Post, Barrel & Flash Hider */}
          <path d="M98 8 L102 8 L103 13 L97 13 Z" />
          <path d="M103 15 L122 15 L122 19 L103 19 Z" />
          <path d="M122 14 L129 14 L129 20 L122 20 Z" />
        </svg>
      );

    case 'ak47':
      return (
        <svg viewBox="0 0 132 42" fill="currentColor" className={className} aria-hidden="true">
          {/* Classic Angled Stock */}
          <path d="M4 17 L30 14 L30 23 L12 29 L4 29 Z" />
          {/* Stamped Steel Receiver & Dust Cover */}
          <path d="M30 13 L74 13 L74 23 L30 23 Z" />
          {/* Pistol Grip */}
          <path d="M36 22 L44 22 L39 36 L31 36 Z" />
          {/* Iconic Curved 7.62 Banana Magazine */}
          <path d="M56 22 L66 22 C67 29 70 34 76 39 L66 40 C60 35 56 29 56 22 Z" />
          {/* Wooden Handguard & Gas Tube */}
          <path d="M74 12 L100 13 L100 22 L74 22 Z" />
          {/* Long Barrel, Front Sight Hood & Slant Brake */}
          <path d="M100 16 L124 16 L124 19.5 L100 19.5 Z" />
          <path d="M115 9 L119 9 L120 16 L114 16 Z" />
          <path d="M124 15 L130 14 L128 20 L124 20 Z" />
        </svg>
      );

    case 'm870':
      return (
        <svg viewBox="0 0 132 42" fill="currentColor" className={className} aria-hidden="true">
          {/* Shotgun Stock & Wrist Grip */}
          <path d="M4 20 L31 15 L39 15 L39 24 L27 24 L11 33 L4 33 Z" />
          {/* Heavy Receiver */}
          <path d="M38 14 L73 14 L73 24 L38 24 Z" />
          {/* Trigger Guard */}
          <path d="M43 24 L53 24 L51 29 L44 29 Z" opacity="0.7" />
          {/* Long Top Barrel */}
          <path d="M73 14 L127 14 L127 18.5 L73 18.5 Z" />
          {/* Under-Barrel Tube Magazine */}
          <path d="M73 19.5 L116 19.5 L116 23 L73 23 Z" opacity="0.85" />
          {/* Ribbed Pump Forend */}
          <path d="M80 18.5 L105 18.5 L105 26 L80 26 Z" />
          {/* Bead Front Sight */}
          <rect x="122" y="11.5" width="3.5" height="3" />
        </svg>
      );

    case 'mp5':
      return (
        <svg viewBox="0 0 132 42" fill="currentColor" className={className} aria-hidden="true">
          {/* Collapsible Wire Stock */}
          <path d="M14 13 L38 13 L38 17 L20 17 L20 27 L14 27 Z" />
          {/* Compact Receiver */}
          <path d="M37 12 L82 12 L84 22 L37 22 Z" />
          {/* Compact Reflex Sight */}
          <path d="M51 7 L64 7 L65 12 L50 12 Z" opacity="0.9" />
          {/* Grip */}
          <path d="M44 21 L53 21 L49 36 L40 36 Z" />
          {/* Curved 9mm Stick Magazine */}
          <path d="M67 21 L75 21 C76 28 78 33 81 38 L73 39 C69 34 67 28 67 21 Z" />
          {/* Angled Handguard & Integrated Suppressor */}
          <path d="M82 14 L100 14 L98 22 L82 22 Z" />
          <path d="M100 13.5 L124 13.5 L124 20.5 L100 20.5 Z" />
        </svg>
      );

    case 'm9':
      return (
        <svg viewBox="0 0 110 42" fill="currentColor" className={className} aria-hidden="true">
          {/* Pistol Slide & Barrel */}
          <path d="M26 10 L86 10 L86 18 L28 18 L24 14 Z" />
          <rect x="86" y="12" width="7" height="4.5" />
          {/* Lower Frame & Trigger Guard */}
          <path d="M30 18 L77 18 L75 22 L34 22 Z" opacity="0.9" />
          <path d="M46 22 L59 22 L57 29 L46 29 Z" fill="none" stroke="currentColor" strokeWidth="2.4" />
          {/* Angled Grip */}
          <path d="M30 19 L45 19 L40 38 L24 38 Z" />
        </svg>
      );

    case 'mosin':
      return (
        <svg viewBox="0 0 140 42" fill="currentColor" className={className} aria-hidden="true">
          {/* Classic Wooden Rifle Stock */}
          <path d="M3 20 L34 16 L84 16 L82 22 L38 23 L10 31 L3 31 Z" />
          {/* Bolt Handle */}
          <rect x="46" y="14" width="5" height="9" transform="rotate(-18 48 18)" />
          {/* Long Telescopic Sniper Scope */}
          <path d="M42 7 L78 7 L81 6 L81 12 L78 11 L42 11 L39 12 L39 6 Z" opacity="0.92" />
          <rect x="49" y="11" width="3" height="5" />
          <rect x="67" y="11" width="3" height="5" />
          {/* Extra-Long Rifle Barrel & Hooded Sight */}
          <path d="M82 16 L136 16 L136 19.2 L82 19.2 Z" />
          <rect x="130" y="12" width="3.5" height="4" />
        </svg>
      );

    case 'awm':
      return (
        <svg viewBox="0 0 144 42" fill="currentColor" className={className} aria-hidden="true">
          {/* Tactical Thumbhole Precision Stock */}
          <path d="M3 15 L36 15 L38 25 L26 25 L22 30 L3 30 L3 15 Z M11 20 L11 26 L21 26 L23 20 Z" fillRule="evenodd" />
          {/* Heavy Precision Receiver & Cheek Riser */}
          <path d="M12 12 L27 12 L27 15 L12 15 Z" />
          <path d="M36 14 L88 14 L88 24 L36 24 Z" />
          {/* Magazine & Grip */}
          <path d="M38 23 L46 23 L43 35 L35 35 Z" />
          <path d="M55 24 L68 24 L67 33 L56 33 Z" />
          {/* Oversized High-Power Sniper Scope */}
          <path d="M40 5 L86 5 L92 3.5 L92 12.5 L86 11 L40 11 L35 12 L35 4 Z" />
          <rect x="50" y="11" width="3.5" height="3.5" />
          <rect x="72" y="11" width="3.5" height="3.5" />
          {/* Free-Floating Fluted Barrel, Bipod & Muzzle Brake */}
          <path d="M88 16 L132 16 L132 20 L88 20 Z" />
          <path d="M132 14.5 L141 14.5 L141 21.5 L132 21.5 Z" />
          <path d="M98 23 L108 34 L104 35 L95 24 Z" opacity="0.85" />
        </svg>
      );

    case 'rpg':
      return (
        <svg viewBox="0 0 136 42" fill="currentColor" className={className} aria-hidden="true">
          {/* Rear Exhaust Cone */}
          <path d="M4 11 L20 15 L20 25 L4 29 Z" />
          {/* Main Launch Tube */}
          <path d="M20 15 L98 15 L98 25 L20 25 Z" />
          {/* Iron Sight & Grip */}
          <path d="M62 8 L67 8 L67 15 L62 15 Z" />
          <path d="M48 25 L56 25 L52 37 L44 37 Z" />
          <path d="M74 25 L81 25 L79 34 L73 34 Z" />
          {/* Pointed Explosive Warhead */}
          <path d="M98 13 L114 10 L132 20 L114 30 L98 27 Z" />
        </svg>
      );

    case 'grenade':
      return (
        <svg viewBox="0 0 40 40" fill="currentColor" className={className} aria-hidden="true">
          <path d="M16 5 L24 5 L24 10 L16 10 Z" />
          <path d="M24 7 L31 10 L30 22 L27 21 L28 12 L24 10 Z" opacity="0.88" />
          <circle cx="13" cy="8.5" r="3" fill="none" stroke="currentColor" strokeWidth="2.2" />
          <path d="M13 11 L27 11 L30 17 L30 28 L25 35 L15 35 L10 28 L10 17 Z" />
          <path d="M11 19 L29 19 M11 26 L29 26 M20 11 L20 35" stroke="#090d16" strokeWidth="1.6" />
        </svg>
      );

    case 'smoke':
      return (
        <svg viewBox="0 0 40 40" fill="currentColor" className={className} aria-hidden="true">
          <rect x="15" y="4" width="10" height="5" />
          <circle cx="12" cy="8" r="2.6" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M25 6 L30 9 L29 20 L26 20 L27 11 L25 9 Z" opacity="0.85" />
          <rect x="12" y="10" width="16" height="26" />
          <rect x="12" y="16" width="16" height="4" fill="#090d16" opacity="0.55" />
          <rect x="12" y="25" width="16" height="3" fill="#090d16" opacity="0.55" />
        </svg>
      );

    case 'impulse':
      return (
        <svg viewBox="0 0 40 40" fill="currentColor" className={className} aria-hidden="true">
          <polygon points="20,4 33,13 33,27 20,36 7,27 7,13" fill="none" stroke="currentColor" strokeWidth="2.8" />
          <polygon points="20,10 28,20 20,30 12,20" />
          <path d="M20 2 L20 7 M20 33 L20 38 M3 20 L8 20 M32 20 L37 20" stroke="currentColor" strokeWidth="2.4" />
        </svg>
      );

    case 'fists':
    default:
      return (
        <svg viewBox="0 0 44 40" fill="currentColor" className={className} aria-hidden="true">
          {/* Tactical Melee Fist / Combat Knuckle Emblem */}
          <path d="M8 14 L14 14 L14 24 L8 24 Z M15 11 L21 11 L21 24 L15 24 Z M22 11 L28 11 L28 24 L22 24 Z M29 13 L35 13 L35 24 L29 24 Z" />
          <path d="M8 25 L35 25 L32 34 L12 34 Z" />
          <path d="M26 21 L38 21 L36 28 L26 28 Z" opacity="0.9" />
        </svg>
      );
  }
}

export function MedIcon({ type, className = 'w-5 h-5' }) {
  if (type === 'medkit') {
    return (
      <svg viewBox="0 0 28 28" fill="currentColor" className={className} aria-hidden="true">
        <path d="M10 4 L18 4 L18 8 L24 8 L24 24 L4 24 L4 8 L10 8 Z M12 6 L12 8 L16 8 L16 6 Z" fillRule="evenodd" />
        <path d="M12.5 11.5 L15.5 11.5 L15.5 14.5 L18.5 14.5 L18.5 17.5 L15.5 17.5 L15.5 20.5 L12.5 20.5 L12.5 17.5 L9.5 17.5 L9.5 14.5 L12.5 14.5 Z" fill="#090d16" />
      </svg>
    );
  }
  if (type === 'soda') {
    return (
      <svg viewBox="0 0 28 28" fill="currentColor" className={className} aria-hidden="true">
        <path d="M9 4 L19 4 L21 8 L21 24 L19 26 L9 26 L7 24 L7 8 Z" />
        <polygon points="15,9 10.5,17 14,17 12.5,23 18,14.5 14.5,14.5" fill="#090d16" />
      </svg>
    );
  }
  // bandage
  return (
    <svg viewBox="0 0 28 28" fill="currentColor" className={className} aria-hidden="true">
      <path d="M5 17 L17 5 L23 11 L11 23 Z" />
      <rect x="11" y="11" width="6" height="6" transform="rotate(-45 14 14)" fill="#090d16" opacity="0.65" />
    </svg>
  );
}
