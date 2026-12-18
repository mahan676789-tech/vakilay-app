'use client';

import { useMemo } from 'react';

export interface AvatarLayer {
  id?: string;
  slug: string;
  type: 'background' | 'body' | 'outfit' | 'accessory';
  name: string;
  icon: string | null;
  color: string | null;
  shape: string | null;
  rarity?: string;
  isSeasonal?: boolean;
}

interface CompositeAvatarProps {
  background?: AvatarLayer | null;
  body?: AvatarLayer | null;
  outfit?: AvatarLayer | null;
  accessory?: AvatarLayer | null;
  size?: number; // px size for the avatar
  className?: string;
  animateFloat?: boolean;
}

const RARITY_GLOW: Record<string, string> = {
  common: 'none',
  rare: '0 0 12px rgba(156, 139, 240, 0.5)',
  epic: '0 0 16px rgba(139, 92, 246, 0.6)',
  legendary: '0 0 20px rgba(183, 166, 246, 0.7)',
};

export function CompositeAvatar({
  background,
  body,
  outfit,
  accessory,
  size = 120,
  className = '',
  animateFloat = false,
}: CompositeAvatarProps) {
  // Determine outer glow from highest rarity equipped
  const glowRarity = useMemo(() => {
    const items = [background, body, outfit, accessory].filter(Boolean) as AvatarLayer[];
    if (items.length === 0) return 'common';
    const rarityOrder = ['common', 'rare', 'epic', 'legendary'];
    return items.reduce((highest, item) => {
      const itemRank = rarityOrder.indexOf(item.rarity || 'common');
      const curRank = rarityOrder.indexOf(highest);
      return itemRank > curRank ? (item.rarity || 'common') : highest;
    }, 'common');
  }, [background, body, outfit, accessory]);

  const glow = RARITY_GLOW[glowRarity] || 'none';

  return (
    <div
      className={`relative rounded-2xl overflow-hidden ${animateFloat ? 'float' : ''} ${className}`}
      style={{
        width: size,
        height: size,
        boxShadow: glow !== 'none' ? glow : undefined,
        border: glowRarity !== 'common' ? `2px solid ${glowRarity === 'legendary' ? '#B7A6F6' : glowRarity === 'epic' ? '#8B5CF6' : '#9C8BF0'}` : '2px solid rgba(255, 255, 255,0.1)',
      }}
    >
      {/* Layer 1: Background */}
      {background ? <BackgroundLayer layer={background} size={size} /> : <DefaultBackground size={size} />}

      {/* Layer 2: Body (owl) */}
      {body ? <BodyLayer layer={body} size={size} /> : <DefaultBody size={size} />}

      {/* Layer 3: Outfit */}
      {outfit && outfit.slug !== 'outfit-none' && <OutfitLayer layer={outfit} size={size} />}

      {/* Layer 4: Accessory */}
      {accessory && accessory.slug !== 'acc-none' && <AccessoryLayer layer={accessory} size={size} />}

      {/* Legendary shine effect */}
      {glowRarity === 'legendary' && (
        <div className="absolute inset-0 pointer-events-none legendary-shine" />
      )}
    </div>
  );
}

// ====== Background layer ======
function BackgroundLayer({ layer, size }: { layer: AvatarLayer; size: number }) {
  const color = layer.color || '#09090B';
  const shape = layer.shape || 'solid';

  if (shape === 'gradient') {
    return (
      <div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(135deg, ${color} 0%, ${lightenColor(color, 30)} 100%)`,
        }}
      />
    );
  }
  if (shape === 'aurora') {
    return (
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute inset-0" style={{ background: color }} />
        <div
          className="absolute inset-0 opacity-50"
          style={{
            background: `radial-gradient(circle at 30% 50%, ${lightenColor(color, 60)}, transparent 50%), radial-gradient(circle at 70% 30%, #9C8BF055, transparent 50%)`,
          }}
        />
      </div>
    );
  }
  if (shape === 'galaxy') {
    return (
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute inset-0" style={{ background: `linear-gradient(135deg, ${color} 0%, #18181B 100%)` }} />
        {/* Stars */}
        {Array.from({ length: 20 }).map((_, i) => (
          <div
            key={i}
            className="absolute rounded-full bg-white animate-twinkle"
            style={{
              width: Math.random() * 2 + 1,
              height: Math.random() * 2 + 1,
              top: `${Math.random() * 100}%`,
              left: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 3}s`,
            }}
          />
        ))}
      </div>
    );
  }
  if (shape === 'snow') {
    return (
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, ${color} 0%, #EDE9FE 100%)` }} />
        {Array.from({ length: 15 }).map((_, i) => (
          <div
            key={i}
            className="absolute rounded-full bg-white"
            style={{
              width: 2,
              height: 2,
              top: `${Math.random() * 100}%`,
              left: `${Math.random() * 100}%`,
              opacity: 0.6 + Math.random() * 0.4,
            }}
          />
        ))}
      </div>
    );
  }
  // Solid
  return <div className="absolute inset-0" style={{ background: color }} />;
}

function DefaultBackground({ size }: { size: number }) {
  return <div className="absolute inset-0" style={{ background: 'linear-gradient(135deg, #09090B 0%, #0F0F12 100%)' }} />;
}

// ====== Body layer (owl) ======
function BodyLayer({ layer, size }: { layer: AvatarLayer; size: number }) {
  const color = layer.color || '#9C8BF0';
  const shape = layer.shape || 'owl';

  // Owl is positioned in the center, ~70% of size
  const owlSize = size * 0.7;
  const offset = (size - owlSize) / 2;

  if (shape === 'owl-galaxy') {
    return (
      <div className="absolute" style={{ top: offset, left: offset, width: owlSize, height: owlSize }}>
        <svg viewBox="0 0 100 100" className="w-full h-full">
          <defs>
            <radialGradient id="galaxyOwl" cx="50%" cy="40%">
              <stop offset="0%" stopColor={lightenColor(color, 40)} />
              <stop offset="100%" stopColor={color} />
            </radialGradient>
          </defs>
          {/* Body */}
          <ellipse cx="50" cy="55" rx="28" ry="33" fill="url(#galaxyOwl)" />
          <ellipse cx="50" cy="25" rx="25" ry="22" fill="url(#galaxyOwl)" />
          {/* Ears */}
          <path d="M 22 8 L 28 25 L 35 12 Z" fill={color} />
          <path d="M 65 12 L 72 25 L 78 8 Z" fill={color} />
          {/* Eyes */}
          <circle cx="40" cy="25" r="9" fill="white" />
          <circle cx="60" cy="25" r="9" fill="white" />
          <circle cx="40" cy="27" r="5" fill="#18181B" />
          <circle cx="60" cy="27" r="5" fill="#18181B" />
          <circle cx="42" cy="25" r="1.5" fill="white" />
          <circle cx="62" cy="25" r="1.5" fill="white" />
          {/* Beak */}
          <path d="M 50 32 L 46 38 L 54 38 Z" fill="#B7A6F6" />
          {/* Galaxy particles */}
          <circle cx="35" cy="60" r="1" fill="white" opacity="0.8" />
          <circle cx="65" cy="65" r="1.5" fill="white" opacity="0.6" />
          <circle cx="50" cy="75" r="1" fill="white" opacity="0.7" />
        </svg>
      </div>
    );
  }

  // Default owl
  return (
    <div className="absolute" style={{ top: offset, left: offset, width: owlSize, height: owlSize }}>
      <svg viewBox="0 0 100 100" className="w-full h-full">
        <defs>
          <linearGradient id={`bodyGrad-${color.replace('#', '')}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={color} />
            <stop offset="100%" stopColor={darkenColor(color, 20)} />
          </linearGradient>
        </defs>
        {/* Body */}
        <ellipse cx="50" cy="58" rx="27" ry="32" fill={`url(#bodyGrad-${color.replace('#', '')})`} />
        {/* Head */}
        <ellipse cx="50" cy="28" rx="24" ry="21" fill={`url(#bodyGrad-${color.replace('#', '')})`} />
        {/* Ears */}
        <path d="M 25 8 L 30 24 L 36 12 Z" fill={darkenColor(color, 15)} />
        <path d="M 64 12 L 70 24 L 75 8 Z" fill={darkenColor(color, 15)} />
        {/* Eyes white */}
        <circle cx="40" cy="28" r="8.5" fill="#E4E4E7" />
        <circle cx="60" cy="28" r="8.5" fill="#E4E4E7" />
        {/* Pupils */}
        <circle cx="40" cy="30" r="4.5" fill="#161619" />
        <circle cx="60" cy="30" r="4.5" fill="#161619" />
        <circle cx="42" cy="28" r="1.5" fill="white" />
        <circle cx="62" cy="28" r="1.5" fill="white" />
        {/* Beak */}
        <path d="M 50 35 L 46 41 L 54 41 Z" fill="#B7A6F6" />
        {/* Wing details */}
        <ellipse cx="35" cy="55" rx="6" ry="14" fill={darkenColor(color, 25)} opacity="0.5" />
        <ellipse cx="65" cy="55" rx="6" ry="14" fill={darkenColor(color, 25)} opacity="0.5" />
      </svg>
    </div>
  );
}

function DefaultBody({ size }: { size: number }) {
  // Use default blue owl
  return <BodyLayer layer={{ slug: 'default', type: 'body', name: '', icon: null, color: '#9C8BF0', shape: 'owl' }} size={size} />;
}

// ====== Outfit layer ======
function OutfitLayer({ layer, size }: { layer: AvatarLayer; size: number }) {
  const color = layer.color || '#232327';
  const shape = layer.shape || 'none';

  if (shape === 'none' || color === 'transparent') return null;

  const owlSize = size * 0.7;
  const offset = (size - owlSize) / 2;

  if (shape === 'robe' || shape === 'judge-robe' || shape === 'gold-robe') {
    // Lawyer/judge robe — a collar around the owl's neck and shoulders
    return (
      <div className="absolute pointer-events-none" style={{ top: offset, left: offset, width: owlSize, height: owlSize }}>
        <svg viewBox="0 0 100 100" className="w-full h-full">
          {/* Robe shoulders */}
          <path d="M 25 50 Q 50 45 75 50 L 78 75 Q 50 80 22 75 Z" fill={color} opacity="0.85" />
          {/* Collar V */}
          <path d="M 42 50 L 50 60 L 58 50" stroke={lightenColor(color, 30)} strokeWidth="2" fill="none" />
          {shape === 'judge-robe' && (
            <>
              {/* Judge collar white band */}
              <ellipse cx="50" cy="50" rx="14" ry="3" fill="white" opacity="0.9" />
            </>
          )}
          {shape === 'gold-robe' && (
            <>
              {/* Gold trim */}
              <path d="M 30 55 Q 50 50 70 55" stroke="#B7A6F6" strokeWidth="2" fill="none" />
              <circle cx="50" cy="65" r="2" fill="#B7A6F6" />
            </>
          )}
        </svg>
      </div>
    );
  }

  if (shape === 'suit' || shape === 'tuxedo') {
    // Suit jacket
    return (
      <div className="absolute pointer-events-none" style={{ top: offset, left: offset, width: owlSize, height: owlSize }}>
        <svg viewBox="0 0 100 100" className="w-full h-full">
          {/* Suit body */}
          <path d="M 30 50 L 50 55 L 70 50 L 75 80 L 25 80 Z" fill={color} />
          {/* Shirt */}
          <path d="M 42 50 L 50 65 L 58 50 L 58 80 L 42 80 Z" fill="white" opacity="0.9" />
          {/* Tie */}
          <path d="M 50 55 L 46 62 L 50 75 L 54 62 Z" fill={shape === 'tuxedo' ? '#000' : '#7C2D12'} />
        </svg>
      </div>
    );
  }

  if (shape === 'graduation') {
    // Graduation gown
    return (
      <div className="absolute pointer-events-none" style={{ top: offset, left: offset, width: owlSize, height: owlSize }}>
        <svg viewBox="0 0 100 100" className="w-full h-full">
          <path d="M 28 50 Q 50 45 72 50 L 75 80 Q 50 85 25 80 Z" fill={color} opacity="0.9" />
          {/* Sleeve stripes (PhD-style) */}
          <line x1="30" y1="65" x2="35" y2="65" stroke="#B7A6F6" strokeWidth="2" />
          <line x1="65" y1="65" x2="70" y2="65" stroke="#B7A6F6" strokeWidth="2" />
        </svg>
      </div>
    );
  }

  return null;
}

// ====== Accessory layer ======
function AccessoryLayer({ layer, size }: { layer: AvatarLayer; size: number }) {
  const color = layer.color || '#232327';
  const shape = layer.shape || 'none';

  if (shape === 'none' || color === 'transparent') return null;

  const owlSize = size * 0.7;
  const offset = (size - owlSize) / 2;

  if (shape === 'glasses-round') {
    return (
      <div className="absolute pointer-events-none" style={{ top: offset, left: offset, width: owlSize, height: owlSize }}>
        <svg viewBox="0 0 100 100" className="w-full h-full">
          <circle cx="40" cy="28" r="11" stroke={color} strokeWidth="2" fill="none" />
          <circle cx="60" cy="28" r="11" stroke={color} strokeWidth="2" fill="none" />
          <line x1="51" y1="28" x2="49" y2="28" stroke={color} strokeWidth="2" />
        </svg>
      </div>
    );
  }

  if (shape === 'sunglasses') {
    return (
      <div className="absolute pointer-events-none" style={{ top: offset, left: offset, width: owlSize, height: owlSize }}>
        <svg viewBox="0 0 100 100" className="w-full h-full">
          <ellipse cx="40" cy="28" rx="11" ry="7" fill={color} />
          <ellipse cx="60" cy="28" rx="11" ry="7" fill={color} />
          <line x1="51" y1="28" x2="49" y2="28" stroke={color} strokeWidth="2" />
        </svg>
      </div>
    );
  }

  if (shape === 'glasses-gold') {
    return (
      <div className="absolute pointer-events-none" style={{ top: offset, left: offset, width: owlSize, height: owlSize }}>
        <svg viewBox="0 0 100 100" className="w-full h-full">
          <circle cx="40" cy="28" r="12" stroke={color} strokeWidth="2.5" fill="none" />
          <circle cx="60" cy="28" r="12" stroke={color} strokeWidth="2.5" fill="none" />
          <line x1="52" y1="28" x2="48" y2="28" stroke={color} strokeWidth="2.5" />
          {/* Sparkle */}
          <circle cx="35" cy="24" r="1.5" fill="white" opacity="0.8" />
          <circle cx="55" cy="24" r="1.5" fill="white" opacity="0.8" />
        </svg>
      </div>
    );
  }

  if (shape === 'scale') {
    // Small golden scales of justice floating on the side — دو نخ + کاسهٔ توپر
    return (
      <div className="absolute pointer-events-none" style={{ top: offset, left: offset, width: owlSize, height: owlSize }}>
        <svg viewBox="0 0 100 100" className="w-full h-full">
          {/* Scale on bottom-right of owl */}
          <circle cx="78" cy="38.5" r="1.6" fill={color} />
          <line x1="78" y1="40" x2="78" y2="68" stroke={color} strokeWidth="2" />
          <line x1="68" y1="48" x2="88" y2="48" stroke={color} strokeWidth="2" />
          {/* دو نخ هر کاسه */}
          <line x1="68" y1="49.5" x2="65" y2="55.5" stroke={color} strokeWidth="1.6" />
          <line x1="68" y1="49.5" x2="71" y2="55.5" stroke={color} strokeWidth="1.6" />
          <line x1="88" y1="49.5" x2="85" y2="55.5" stroke={color} strokeWidth="1.6" />
          <line x1="88" y1="49.5" x2="91" y2="55.5" stroke={color} strokeWidth="1.6" />
          {/* کاسه‌های توپر */}
          <path d="M 64.5 55.5 Q 68 60.5 71.5 55.5 Z" fill={color} />
          <path d="M 84.5 55.5 Q 88 60.5 91.5 55.5 Z" fill={color} />
          {/* Base */}
          <ellipse cx="78" cy="70" rx="5" ry="2" fill={color} />
        </svg>
      </div>
    );
  }

  if (shape === 'briefcase') {
    return (
      <div className="absolute pointer-events-none" style={{ top: offset, left: offset, width: owlSize, height: owlSize }}>
        <svg viewBox="0 0 100 100" className="w-full h-full">
          {/* Briefcase at bottom-right */}
          <rect x="65" y="65" width="22" height="14" rx="2" fill={color} />
          <rect x="71" y="62" width="10" height="4" rx="1" fill="none" stroke={color} strokeWidth="1.5" />
          <line x1="65" y1="71" x2="87" y2="71" stroke={lightenColor(color, 40)} strokeWidth="1" />
        </svg>
      </div>
    );
  }

  if (shape === 'folder') {
    // Folder/pro Case at the bottom-left
    return (
      <div className="absolute pointer-events-none" style={{ top: offset, left: offset, width: owlSize, height: owlSize }}>
        <svg viewBox="0 0 100 100" className="w-full h-full">
          <path d="M 12 65 L 28 65 L 32 70 L 35 75 L 12 75 Z" fill={color} />
          <rect x="12" y="68" width="23" height="9" rx="1" fill={color} />
          <line x1="12" y1="73" x2="35" y2="73" stroke={darkenColor(color, 30)} strokeWidth="0.5" />
        </svg>
      </div>
    );
  }

  if (shape === 'gavel') {
    return (
      <div className="absolute pointer-events-none" style={{ top: offset, left: offset, width: owlSize, height: owlSize }}>
        <svg viewBox="0 0 100 100" className="w-full h-full">
          {/* Gavel at top-right, tilted */}
          <g transform="rotate(45, 80, 25)">
            <rect x="65" y="22" width="22" height="8" rx="1" fill={color} />
            <rect x="74" y="30" width="3" height="20" fill={color} />
          </g>
        </svg>
      </div>
    );
  }

  if (shape === 'crown') {
    return (
      <div className="absolute pointer-events-none" style={{ top: offset, left: offset, width: owlSize, height: owlSize }}>
        <svg viewBox="0 0 100 100" className="w-full h-full">
          {/* Crown on top of owl's head */}
          <path d="M 30 12 L 35 4 L 42 12 L 50 2 L 58 12 L 65 4 L 70 12 L 70 18 L 30 18 Z" fill={color} stroke="#6C56C9" strokeWidth="1" />
          <circle cx="35" cy="4" r="1.5" fill="white" />
          <circle cx="50" cy="2" r="2" fill="#F43F5E" />
          <circle cx="65" cy="4" r="1.5" fill="white" />
        </svg>
      </div>
    );
  }

  if (shape === 'lights') {
    return (
      <div className="absolute pointer-events-none" style={{ top: offset, left: offset, width: owlSize, height: owlSize }}>
        <svg viewBox="0 0 100 100" className="w-full h-full">
          {/* String of lights around owl */}
          {Array.from({ length: 8 }).map((_, i) => {
            const angle = (i / 8) * Math.PI * 2;
            const cx = 50 + 35 * Math.cos(angle);
            const cy = 50 + 35 * Math.sin(angle);
            const colors = ['#F43F5E', '#B7A6F6', '#FBBF24', '#3B82F6'];
            return (
              <circle key={i} cx={cx} cy={cy} r="2.5" fill={colors[i % colors.length]} opacity="0.9">
                <animate attributeName="opacity" values="0.9;0.3;0.9" dur="2s" begin={`${i * 0.2}s`} repeatCount="indefinite" />
              </circle>
            );
          })}
        </svg>
      </div>
    );
  }

  return null;
}

// ====== Color utilities ======
function lightenColor(hex: string, percent: number): string {
  try {
    const num = parseInt(hex.replace('#', ''), 16);
    const r = Math.min(255, ((num >> 16) & 0xff) + Math.floor(255 * percent / 100));
    const g = Math.min(255, ((num >> 8) & 0xff) + Math.floor(255 * percent / 100));
    const b = Math.min(255, (num & 0xff) + Math.floor(255 * percent / 100));
    return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
  } catch {
    return hex;
  }
}

function darkenColor(hex: string, percent: number): string {
  try {
    const num = parseInt(hex.replace('#', ''), 16);
    const r = Math.max(0, ((num >> 16) & 0xff) - Math.floor(255 * percent / 100));
    const g = Math.max(0, ((num >> 8) & 0xff) - Math.floor(255 * percent / 100));
    const b = Math.max(0, (num & 0xff) - Math.floor(255 * percent / 100));
    return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
  } catch {
    return hex;
  }
}
