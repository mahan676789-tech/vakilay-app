'use client';

import { motion } from 'framer-motion';

/**
 * وکیلای — Scale of Justice Mascot (v18)
 * Features: دو نخ V شکل برای هر کاسه، کاسه‌های توپر، sway ملایم.
 * (درخواست کاربر: هر کاسه با دو نخ نگه داشته شود نه یک زنجیر تک؛ کاسه توپر باشد نه سوراخ)
 */

interface ScaleMascotProps {
  size?: number;
  className?: string;
  animate?: boolean;
  onClick?: () => void;
  tier?: string;
  effect?: string;
  shape?: string;
  addons?: string[];
}

export function ScaleMascot({ size = 80, className = '', animate = true, onClick, tier = 'gold', effect, shape, addons }: ScaleMascotProps) {
  const colors = TIER_COLORS[tier] || TIER_COLORS.gold;
  const MotionWrap: any = animate ? motion.div : 'div';
  const animProps = animate ? {
    animate: { y: [0, -3, 0] },
    transition: { duration: 3, repeat: Infinity, ease: 'easeInOut' as const },
    whileHover: { scale: 1.08 },
    whileTap: { scale: 0.95 },
  } : {};

  return (
    <MotionWrap
      className={`inline-block ${onClick ? 'cursor-pointer' : ''} ${className}`}
      style={{ width: size, height: size }}
      onClick={onClick}
      {...animProps}
    >
      <ScaleSvg colors={colors} tier={tier} effect={effect} shape={shape} addons={addons} animate={animate} size={size} />
    </MotionWrap>
  );
}

function ScaleSvg({ colors, tier, effect, shape, addons, animate, size }: any) {
  const gid = `mascot-${tier}-${shape || 'default'}-${effect || 'none'}-${(addons || []).join('_') || 'na'}`;
  const isDiamond = tier === 'diamond';
  const has = (id: string) => (addons || []).includes(id);

  // Shape variations
  const shapeVariant = SHAPE_VARIANTS[shape] || SHAPE_VARIANTS.classic;
  // نصف عرض لبهٔ کاسه بر اساس شکل — برای اتصال دو نخ به دو سر لبه
  const rimHalf = shape === 'ornate' ? 14 : shape === 'modern' ? 12 : 13;

  return (
    <svg viewBox="0 0 100 100" className="w-full h-full" style={{ filter: `drop-shadow(0 ${size > 60 ? 6 : 3}px ${size > 60 ? 12 : 6}px rgba(0,0,0,0.3))` }}>
      <defs>
        <linearGradient id={`${gid}-body`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={colors.light} />
          <stop offset="50%" stopColor={colors.primary} />
          <stop offset="100%" stopColor={colors.dark} />
        </linearGradient>
        <linearGradient id={`${gid}-pan`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={colors.light} />
          <stop offset="100%" stopColor={colors.dark} />
        </linearGradient>
        <radialGradient id={`${gid}-shine`} cx="30%" cy="30%" r="50%">
          <stop offset="0%" stopColor="white" stopOpacity="0.4" />
          <stop offset="100%" stopColor="white" stopOpacity="0" />
        </radialGradient>
        {effect === 'glow' && (
          <filter id={`${gid}-glow`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2" result="blur"/>
            <feMerge>
              <feMergeNode in="blur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        )}
      </defs>

      {/* Effect: glow aura behind scale */}
      {effect === 'glow' && (
        <circle cx="50" cy="50" r="45" fill={`url(#${gid}-body)`} opacity="0.15" filter={`url(#${gid}-glow)`} />
      )}

      {/* Effect: floating particles */}
      {effect === 'particles' && (
        <>
          <circle cx="15" cy="20" r="1" fill={colors.light} opacity="0.7">
            <animate attributeName="cy" values="20;15;20" dur="3s" repeatCount="indefinite"/>
          </circle>
          <circle cx="85" cy="25" r="1.2" fill={colors.light} opacity="0.6">
            <animate attributeName="cy" values="25;18;25" dur="3.5s" repeatCount="indefinite"/>
          </circle>
          <circle cx="80" cy="75" r="0.8" fill={colors.light} opacity="0.5">
            <animate attributeName="cy" values="75;70;75" dur="4s" repeatCount="indefinite"/>
          </circle>
        </>
      )}

      {/* Effect: light rays */}
      {effect === 'rays' && (
        <g opacity="0.2">
          <line x1="50" y1="10" x2="50" y2="2" stroke={colors.light} strokeWidth="1"/>
          <line x1="50" y1="10" x2="42" y2="4" stroke={colors.light} strokeWidth="1"/>
          <line x1="50" y1="10" x2="58" y2="4" stroke={colors.light} strokeWidth="1"/>
          <line x1="50" y1="10" x2="38" y2="8" stroke={colors.light} strokeWidth="1"/>
          <line x1="50" y1="10" x2="62" y2="8" stroke={colors.light} strokeWidth="1"/>
        </g>
      )}

      {/* Addon: laurel wreath — behind everything */}
      {has('laurel') && (
        <g opacity="0.9">
          <path d="M 26 78 C 16 70 12 56 16 42" fill="none" stroke={colors.light} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M 74 78 C 84 70 88 56 84 42" fill="none" stroke={colors.light} strokeWidth="1.6" strokeLinecap="round" />
          {[[17, 46, -35], [15, 54, -20], [16, 62, -8], [19, 70, 6], [24, 76, 20]].map(([lx, ly, rot], i) => (
            <ellipse key={`ll${i}`} cx={lx} cy={ly} rx="1.4" ry="3" fill={colors.light} opacity="0.85" transform={`rotate(${rot} ${lx} ${ly})`} />
          ))}
          {[[83, 46, 35], [85, 54, 20], [84, 62, 8], [81, 70, -6], [76, 76, -20]].map(([lx, ly, rot], i) => (
            <ellipse key={`lr${i}`} cx={lx} cy={ly} rx="1.4" ry="3" fill={colors.light} opacity="0.85" transform={`rotate(${rot} ${lx} ${ly})`} />
          ))}
        </g>
      )}

      {/* Base platform */}
      <ellipse cx="50" cy="90" rx="16" ry="3" fill={`url(#${gid}-body)`} opacity="0.5" />
      <rect x="36" y="84" width="28" height="6" rx="1.5" fill={`url(#${gid}-body)`} />
      <rect x="32" y="80" width="36" height="5" rx="1.5" fill={`url(#${gid}-pan)`} />
      <ellipse cx="50" cy="80" rx="18" ry="1.5" fill={colors.light} opacity="0.3" />

      {/* Addon: golden base plinth */}
      {has('golden-base') && (
        <g>
          <rect x="30" y="78.6" width="40" height="1.6" rx="0.8" fill="#F68656" />
          <rect x="34" y="83.4" width="32" height="1.6" rx="0.8" fill="#F68656" opacity="0.9" />
          <ellipse cx="50" cy="89.4" rx="17" ry="2.2" fill="#F68656" opacity="0.75" />
          <ellipse cx="50" cy="78.6" rx="20" ry="1.2" fill="#F68656" opacity="0.45" />
        </g>
      )}

      {/* Addon: legal papers on the base (left) */}
      {has('papers') && (
        <g>
          <rect x="22" y="73" width="9" height="7.5" rx="0.7" fill="#F5F1E6" stroke="#C9BC96" strokeWidth="0.4" transform="rotate(-7 26.5 76.7)" />
          <rect x="24" y="72" width="9" height="7.5" rx="0.7" fill="#FFFDF7" stroke="#C9BC96" strokeWidth="0.4" transform="rotate(4 28.5 75.7)" />
          <line x1="26.4" y1="74.4" x2="31.6" y2="74.9" stroke="#B0A379" strokeWidth="0.45" transform="rotate(4 28.5 75.7)" />
          <line x1="26.4" y1="76.4" x2="31.6" y2="76.9" stroke="#B0A379" strokeWidth="0.45" transform="rotate(4 28.5 75.7)" />
          <circle cx="29" cy="71.6" r="0.9" fill={colors.primary} />
        </g>
      )}

      {/* Addon: law book on the base (right) */}
      {has('law-book') && (
        <g>
          <rect x="60" y="73.5" width="13" height="6.5" rx="1" fill="#33333A" />
          <rect x="60" y="73.5" width="13" height="1.7" rx="0.8" fill={colors.primary} />
          <rect x="61.2" y="75.2" width="10.6" height="4.2" rx="0.5" fill="#F5F1E6" />
          <line x1="66.5" y1="73.5" x2="66.5" y2="80" stroke="#F68656" strokeWidth="0.8" />
          <line x1="62.2" y1="76.6" x2="65" y2="76.6" stroke="#C9BC96" strokeWidth="0.4" />
          <line x1="62.2" y1="78" x2="65" y2="78" stroke="#C9BC96" strokeWidth="0.4" />
          <line x1="68" y1="76.6" x2="70.8" y2="76.6" stroke="#C9BC96" strokeWidth="0.4" />
          <line x1="68" y1="78" x2="70.8" y2="78" stroke="#C9BC96" strokeWidth="0.4" />
        </g>
      )}

      {/* Column */}
      <rect x="47" y="22" width="6" height="60" rx="2" fill={`url(#${gid}-body)`} />
      {/* Column highlight */}
      <rect x="48" y="22" width="1.5" height="60" fill="white" opacity="0.3" rx="0.5" />

      {/* Addon: judge robe draped on the column */}
      {has('judge-robe') && (
        <g>
          <path d="M 46.5 34 C 43.5 48 45 62 41.5 79 L 58.5 79 C 55 62 56.5 48 53.5 34 Z" fill="#1E1E23" opacity="0.96" />
          <path d="M 41.5 79 L 58.5 79 L 58.5 76.6 L 41.5 76.6 Z" fill="#E86747" opacity="0.85" />
          <path d="M 46.5 34 L 50 38 L 53.5 34 L 50 31.5 Z" fill="#E86747" opacity="0.9" />
          <path d="M 50 38 L 50 76.6" stroke="#C14E33" strokeWidth="0.5" opacity="0.5" />
        </g>
      )}

      {/* Addon: gavel leaning beside the base (right) */}
      {has('gavel') && (
        <g transform="rotate(24 76 74)">
          <rect x="75" y="64" width="2.4" height="17" rx="1.1" fill="#8B5E3C" />
          <rect x="70.5" y="61.5" width="11" height="5.6" rx="1.6" fill={colors.primary} />
          <rect x="70.5" y="61.5" width="11" height="1.6" rx="0.8" fill={colors.light} opacity="0.75" />
          <circle cx="72.4" cy="64.3" r="0.7" fill="white" opacity="0.35" />
        </g>
      )}

      {/* Decorative bands on column */}
      <rect x="45" y="40" width="10" height="2.5" rx="1" fill={`url(#${gid}-pan)`} />
      <rect x="45" y="60" width="10" height="2.5" rx="1" fill={`url(#${gid}-pan)`} />
      <rect x="45" y="75" width="10" height="2" rx="1" fill={`url(#${gid}-pan)`} opacity="0.7" />

      {/* Top finial — shape variant */}
      {shapeVariant.finial(`url(#${gid}-body)`, gid)}

      {/* Beam — sways gently */}
      <motion.g
        style={{ transformOrigin: '50px 24px' }}
        animate={animate ? { rotate: [-2.5, 2.5, -2.5] } : {}}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
      >
        {/* Beam bar */}
        <rect x="18" y="22" width="64" height="4" rx="1.5" fill={`url(#${gid}-body)`} />
        <rect x="18" y="22" width="64" height="1.5" fill="white" opacity="0.3" rx="0.5" />

        {/* End caps on beam */}
        <circle cx="20" cy="24" r="2.5" fill={`url(#${gid}-pan)`} />
        <circle cx="80" cy="24" r="2.5" fill={`url(#${gid}-pan)`} />

        {/* آویز کاسهٔ چپ — دو نخ از نوک بازو تا دو لبهٔ کاسه (V شکل) */}
        <line x1={20} y1={26} x2={20 - rimHalf} y2={45.5} stroke={`url(#${gid}-pan)`} strokeWidth="1.1" strokeLinecap="round" />
        <line x1={20} y1={26} x2={20 + rimHalf} y2={45.5} stroke={`url(#${gid}-pan)`} strokeWidth="1.1" strokeLinecap="round" />

        {/* Left pan — shape variant (مرکز کاسه دقیقاً زیر نوک بازو) */}
        {shapeVariant.pan(20, 46, `url(#${gid}-body)`, `url(#${gid}-pan)`, `${gid}-lp`)}

        {/* آویز کاسهٔ راست — دو نخ */}
        <line x1={80} y1={26} x2={80 - rimHalf} y2={45.5} stroke={`url(#${gid}-pan)`} strokeWidth="1.1" strokeLinecap="round" />
        <line x1={80} y1={26} x2={80 + rimHalf} y2={45.5} stroke={`url(#${gid}-pan)`} strokeWidth="1.1" strokeLinecap="round" />

        {/* Right pan — shape variant */}
        {shapeVariant.pan(80, 46, `url(#${gid}-body)`, `url(#${gid}-pan)`, `${gid}-rp`)}
      </motion.g>

      {/* Shine overlay */}
      <ellipse cx="38" cy="30" rx="8" ry="4" fill={`url(#${gid}-shine)`} />

      {/* Diamond sparkles */}
      {isDiamond && (
        <>
          <circle cx="20" cy="20" r="1.5" fill="white" opacity="0.9">
            <animate attributeName="opacity" values="0.9;0.2;0.9" dur="1.5s" repeatCount="indefinite"/>
          </circle>
          <circle cx="82" cy="18" r="1" fill="white" opacity="0.7">
            <animate attributeName="opacity" values="0.7;0.1;0.7" dur="1.8s" repeatCount="indefinite"/>
          </circle>
          <circle cx="50" cy="6" r="1.2" fill="white" opacity="0.8">
            <animate attributeName="opacity" values="0.8;0.2;0.8" dur="2s" repeatCount="indefinite"/>
          </circle>
        </>
      )}
    </svg>
  );
}

// Shape variants for customization
const SHAPE_VARIANTS: Record<string, any> = {
  classic: {
    finial: (fill: string) => (
      <>
        <circle cx="50" cy="18" r="6" fill={fill} />
        <circle cx="48" cy="16" r="2" fill="white" opacity="0.4" />
      </>
    ),
    pan: (cx: number, cy: number, fill: string, dark: string, id: string) => (
      <g key={id}>
        {/* کاسهٔ توپر — نیم‌بیضی پرشده (دیگر سوراخ دیده نمی‌شود) */}
        <path d={`M ${cx - 13} ${cy} Q ${cx} ${cy + 16} ${cx + 13} ${cy} Z`} fill={dark} stroke={fill} strokeWidth="1.8" strokeLinejoin="round" />
        {/* سایهٔ زیر لبه برای عمق داخل کاسه */}
        <ellipse cx={cx} cy={cy + 1.4} rx="11.5" ry="1.4" fill="black" opacity="0.16" />
        {/* لبهٔ کاسه */}
        <ellipse cx={cx} cy={cy} rx="13" ry="2.2" fill={fill} />
        <ellipse cx={cx} cy={cy - 0.4} rx="13" ry="1.1" fill="white" opacity="0.35" />
      </g>
    ),
  },
  ornate: {
    finial: (fill: string) => (
      <>
        <path d="M 50 8 L 47 14 L 50 20 L 53 14 Z" fill={fill} />
        <circle cx="50" cy="14" r="2" fill="white" opacity="0.4" />
      </>
    ),
    pan: (cx: number, cy: number, fill: string, dark: string, id: string) => (
      <g key={id}>
        {/* کاسهٔ تزئینی توپر */}
        <path d={`M ${cx - 14} ${cy} Q ${cx} ${cy + 18} ${cx + 14} ${cy} Z`} fill={dark} stroke={fill} strokeWidth="2" strokeLinejoin="round" />
        <ellipse cx={cx} cy={cy + 1.5} rx="12.5" ry="1.5" fill="black" opacity="0.16" />
        <ellipse cx={cx} cy={cy} rx="14" ry="2.6" fill={fill} />
        {/* Decorative dots on rim */}
        <circle cx={cx - 10} cy={cy} r="1" fill={dark} />
        <circle cx={cx} cy={cy} r="1" fill={dark} />
        <circle cx={cx + 10} cy={cy} r="1" fill={dark} />
        <ellipse cx={cx} cy={cy - 0.5} rx="14" ry="1.2" fill="white" opacity="0.3" />
      </g>
    ),
  },
  modern: {
    finial: (fill: string) => (
      <>
        <rect x="46" y="10" width="8" height="8" rx="1" fill={fill} />
        <rect x="47" y="11" width="2" height="2" fill="white" opacity="0.4" />
      </>
    ),
    pan: (cx: number, cy: number, fill: string, dark: string, id: string) => (
      <g key={id}>
        {/* Modern angular pan */}
        <path d={`M ${cx - 12} ${cy} L ${cx - 10} ${cy + 14} L ${cx + 10} ${cy + 14} L ${cx + 12} ${cy} Z`} fill={fill} stroke={dark} strokeWidth="0.5" />
        <rect x={cx - 12} y={cy - 1} width="24" height="2" rx="1" fill={fill} />
        <rect x={cx - 10} y={cy} width="20" height="1" fill="white" opacity="0.3" />
      </g>
    ),
  },
};

export function ScaleTierIcon(props: Omit<ScaleMascotProps, 'className' | 'onClick' | 'animate'> & { animate?: boolean; size?: number }) {
  return <ScaleMascot {...props} animate={props.animate ?? false} />;
}

export const TIER_COLORS: Record<string, { primary: string; light: string; dark: string; label: string }> = {
  wood: { primary: '#8B5E3C', light: '#C19A6B', dark: '#5D3A1F', label: 'چوبی' },
  bronze: { primary: '#CD7F32', light: '#E8A87C', dark: '#8B4513', label: 'برنزی' },
  iron: { primary: '#71797E', light: '#A4AAAE', dark: '#36454F', label: 'آهنی' },
  steel: { primary: '#B0B0B8', light: '#E4E4E7', dark: '#686878', label: 'فولادی' },
  gold: { primary: '#E86747', light: '#F68656', dark: '#A33F27', label: 'طلایی' },
  diamond: { primary: '#F68656', light: '#F4F4F5', dark: '#E86747', label: 'الماس' },
};

export const SCALE_TIERS = ['wood', 'bronze', 'iron', 'steel', 'gold', 'diamond'];

export const SCALE_SHAPES = [
  { id: 'classic', name: 'کلاسیک' },
  { id: 'ornate', name: 'تزئینی' },
  { id: 'modern', name: 'مدرن' },
];

export const SCALE_EFFECTS = [
  { id: 'none', name: 'بدون افکت' },
  { id: 'glow', name: 'درخشش' },
  { id: 'particles', name: 'ذرات' },
  { id: 'rays', name: 'اشعه نور' },
];
