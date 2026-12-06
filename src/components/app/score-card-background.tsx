/**
 * Vakilo — ScoreCardBackground
 * Watermark backdrop behind the کارنامه امتیازی card.
 * Legal icons (scale, gavel, book, scroll, columns, coins, quill)
 * DISTRIBUTED across the whole card (spread layout) so each is visible.
 * Uses a fixed viewBox + absolute coordinates (percentage transforms in
 * SVG transform attributes are invalid — that bug crammed everything top-left).
 */
export function ScoreCardBackground({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute inset-0 overflow-hidden select-none ${className}`}
      style={{ opacity: 0.14 }}
    >
      <svg viewBox="0 0 800 280" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" fill="none">
        {/* ===== Scale of justice — right (دو نخ + کاسهٔ توپر) ===== */}
        <g transform="translate(660 84) scale(1.5)" fill="var(--gold)">
          <rect x="-3" y="-62" width="6" height="76" rx="3" />
          <rect x="-20" y="12" width="40" height="8" rx="4" />
          <rect x="-46" y="-60" width="92" height="5" rx="2.5" />
          <circle cx="0" cy="-66" r="6" />
          <line x1="-40" y1="-55" x2="-54" y2="-36" stroke="var(--gold)" strokeWidth="2" />
          <line x1="-40" y1="-55" x2="-26" y2="-36" stroke="var(--gold)" strokeWidth="2" />
          <path d="M -54 -34 Q -40 -14 -26 -34 Z" opacity="0.9" />
          <line x1="40" y1="-55" x2="26" y2="-36" stroke="var(--gold)" strokeWidth="2" />
          <line x1="40" y1="-55" x2="54" y2="-36" stroke="var(--gold)" strokeWidth="2" />
          <path d="M 26 -34 Q 40 -14 54 -34 Z" opacity="0.9" />
        </g>

        {/* ===== Judge gavel — bottom-left ===== */}
        <g transform="translate(96 196) rotate(-18) scale(1.3)" fill="var(--gold)">
          <rect x="-38" y="-10" width="46" height="20" rx="6" />
          <rect x="-30" y="-14" width="7" height="28" rx="3" opacity="0.75" />
          <rect x="-7" y="-14" width="7" height="28" rx="3" opacity="0.75" />
          <rect x="6" y="-3" width="40" height="7" rx="3.5" transform="rotate(18 6 -3)" />
          <rect x="-42" y="22" width="34" height="9" rx="4.5" opacity="0.55" />
        </g>

        {/* ===== Law book — center-bottom ===== */}
        <g transform="translate(400 196) scale(1.5)" fill="var(--gold)">
          <path d="M -32 14 Q 0 6 32 14 L 32 28 Q 0 20 -32 28 Z" opacity="0.9" />
          <path d="M -28 12 Q 0 4 28 12 L 28 20 Q 0 12 -28 20 Z" fill="#ffffff" opacity="0.65" />
          <path d="M -32 0 Q 0 -8 32 0 L 32 14 Q 0 6 -32 14 Z" />
          <path d="M 6 4 L 6 22 L 11 18 L 16 22 L 16 2 Z" fill="#ffffff" opacity="0.7" />
        </g>

        {/* ===== Law scroll — top-left ===== */}
        <g transform="translate(92 74) rotate(-8) scale(1.25)" fill="var(--gold)">
          <rect x="-26" y="-30" width="52" height="60" rx="6" opacity="0.9" />
          <rect x="-19" y="-23" width="38" height="46" rx="3" fill="#ffffff" opacity="0.55" />
          <line x1="-12" y1="-14" x2="12" y2="-14" stroke="var(--gold)" strokeWidth="3" strokeLinecap="round" />
          <line x1="-12" y1="-4" x2="12" y2="-4" stroke="var(--gold)" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
          <line x1="-12" y1="6" x2="4" y2="6" stroke="var(--gold)" strokeWidth="3" strokeLinecap="round" opacity="0.5" />
        </g>

        {/* ===== Courthouse columns — center-left ===== */}
        <g transform="translate(252 118) scale(1.15)" fill="var(--gold)">
          <path d="M -30 -30 L 0 -44 L 30 -30 Z" opacity="0.9" />
          <rect x="-28" y="-27" width="56" height="5" rx="2" />
          <rect x="-24" y="-18" width="8" height="36" rx="2" />
          <rect x="-7" y="-18" width="8" height="36" rx="2" opacity="0.85" />
          <rect x="10" y="-18" width="8" height="36" rx="2" opacity="0.7" />
          <rect x="-28" y="20" width="56" height="6" rx="2" />
        </g>

        {/* ===== Quill & ink — center-right ===== */}
        <g transform="translate(548 158) rotate(14) scale(1.2)" fill="var(--gold)">
          <path d="M -22 26 Q -6 18 10 -2 Q 22 -18 24 -34 Q 8 -26 -4 -10 Q -16 6 -22 26 Z" opacity="0.85" />
          <line x1="-22" y1="26" x2="14" y2="-22" stroke="var(--gold)" strokeWidth="2.5" strokeLinecap="round" opacity="0.6" />
          <ellipse cx="-30" cy="30" rx="10" ry="5" opacity="0.7" />
        </g>

        {/* ===== Coins — bottom-right ===== */}
        <g transform="translate(726 224) scale(1.2)" fill="var(--gold)">
          <circle cx="-12" cy="6" r="11" opacity="0.9" />
          <circle cx="8" cy="10" r="11" opacity="0.7" />
          <circle cx="-2" cy="-8" r="11" opacity="0.55" />
          <text x="-12" y="10" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#09090B">س</text>
        </g>

        {/* ===== Small stars / sparks filler ===== */}
        <g fill="var(--gold)">
          <circle cx="180" cy="40" r="3" opacity="0.6" />
          <circle cx="330" cy="86" r="2.5" opacity="0.5" />
          <circle cx="620" cy="30" r="3" opacity="0.55" />
          <circle cx="770" cy="150" r="2.5" opacity="0.45" />
          <circle cx="40" cy="160" r="2.5" opacity="0.5" />
        </g>
      </svg>
    </div>
  );
}
