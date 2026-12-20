/**
 * وکیلای — سیستم قفل‌گشایی خودکار ترازو با پیشرفت (ترکیب دستاورد و فروشگاه)
 * ---------------------------------------------------------------------------
 * هر آیتم (جنس ترازو / مدل / افکت / اکسسوری) یک آستانه‌ی ایکس‌پی دارد.
 * با رسیدن ایکس‌پی کاربر به آستانه، آیتم «به صورت خودکار» قفل‌گشایی می‌شود
 * (بدون خرید با سکه) — عین یک دستاورد. ایستگاه‌های این نردبان روی جاده
 * پیشرفت سه‌بعدی به‌صورت تابلو نمایش داده می‌شوند و ترازوی مجهزشده روی
 * پروفایل کاربر می‌نشیند.
 */

export type UnlockKind = 'tier' | 'shape' | 'addon' | 'effect';

export interface ScaleUnlockItem {
  id: string; // مثل 'tier-gold' | 'shape-modern' | 'addon-gavel' | 'effect-glow'
  kind: UnlockKind;
  refId: string; // کلید واقعی آیتم (مثل 'gold' یا 'modern' یا 'gavel')
  xp: number; // آستانه‌ی ایکس‌پی (۰ = پایه، برای همه باز است)
  title: string;
  desc: string;
}

/** نردبان قفل‌گشایی — صعودی بر اساس ایکس‌پی */
export const SCALE_LADDER: ScaleUnlockItem[] = [
  { id: 'tier-wood', kind: 'tier', refId: 'wood', xp: 0, title: 'ترازوی چوبی', desc: 'ترازوی پایه هر دانشپذیر حقوق' },
  { id: 'shape-classic', kind: 'shape', refId: 'classic', xp: 0, title: 'مدل کلاسیک', desc: 'شکل سنتی ترازوی عدالت' },
  { id: 'effect-none', kind: 'effect', refId: 'none', xp: 0, title: 'بدون افکت', desc: 'ترازوی ساده بدون جلوه نور' },
  { id: 'addon-papers', kind: 'addon', refId: 'papers', xp: 250, title: 'کاغذهای حقوقی', desc: 'اسناد و دادخواست کنار ترازو' },
  { id: 'tier-bronze', kind: 'tier', refId: 'bronze', xp: 500, title: 'ترازوی برنزی', desc: 'جنس برنزی با درخشش مسی' },
  { id: 'addon-law-book', kind: 'addon', refId: 'law-book', xp: 900, title: 'کتاب قانون', desc: 'کتاب قانون روی پایه ترازو' },
  { id: 'shape-modern', kind: 'shape', refId: 'modern', xp: 1400, title: 'مدل مدرن', desc: 'طراحی مینیمال و زاویه‌دار' },
  { id: 'tier-iron', kind: 'tier', refId: 'iron', xp: 2000, title: 'ترازوی آهنی', desc: 'استحکام آهن برای ادامه مسیر' },
  { id: 'addon-gavel', kind: 'addon', refId: 'gavel', xp: 2800, title: 'چکش دادگاه', desc: 'چکش قاضی کنار ترازو' },
  { id: 'effect-glow', kind: 'effect', refId: 'glow', xp: 3800, title: 'درخشش طلایی', desc: 'هاله نور اطراف ترازو' },
  { id: 'tier-steel', kind: 'tier', refId: 'steel', xp: 5000, title: 'ترازوی فولادی', desc: 'براق و مقاوم مثل اراده تو' },
  { id: 'addon-judge-robe', kind: 'addon', refId: 'judge-robe', xp: 6500, title: 'ردای قاضی', desc: 'ردای رسمی عدالت روی ستون' },
  { id: 'shape-ornate', kind: 'shape', refId: 'ornate', xp: 8500, title: 'مدل تزئینی', desc: 'نقش و نگار کلاسیک دربار دادگستری' },
  { id: 'tier-gold', kind: 'tier', refId: 'gold', xp: 11000, title: 'ترازوی طلایی', desc: 'امضای طلایی وکیلای' },
  { id: 'effect-particles', kind: 'effect', refId: 'particles', xp: 14500, title: 'ذرات نور', desc: 'ذرات طلایی شناور دور ترازو' },
  { id: 'addon-golden-base', kind: 'addon', refId: 'golden-base', xp: 18000, title: 'پایه طلایی', desc: 'پایه باشکوه برای ترازو' },
  { id: 'addon-laurel', kind: 'addon', refId: 'laurel', xp: 23000, title: 'تاج غار', desc: 'تاج پیروزی دور ترازو' },
  { id: 'tier-diamond', kind: 'tier', refId: 'diamond', xp: 30000, title: 'ترازوی الماس', desc: 'باارزش‌ترین ترازوی وکیلای' },
  { id: 'effect-rays', kind: 'effect', refId: 'rays', xp: 40000, title: 'اشعه نور', desc: 'اشعه‌های نور از بالای ترازو' },
];

/** آیتم‌های قفل‌گشایی‌شده برای یک ایکس‌پی */
export function unlockedItems(xp: number): ScaleUnlockItem[] {
  return SCALE_LADDER.filter((it) => xp >= it.xp);
}

/** مجموعه شناسه‌های بازشده */
export function unlockedIds(xp: number): Set<string> {
  const s = new Set<string>();
  for (const it of SCALE_LADDER) if (xp >= it.xp) s.add(it.id);
  return s;
}

/** آیتم بعدی در انتظار قفل‌گشایی */
export function nextUnlock(xp: number): ScaleUnlockItem | null {
  for (const it of SCALE_LADDER) if (xp < it.xp) return it;
  return null;
}

/** عالی‌ترین جنس ترازوی بازشده */
export function highestTierFor(xp: number): string {
  let tier = 'wood';
  for (const it of SCALE_LADDER) if (it.kind === 'tier' && xp >= it.xp) tier = it.refId;
  return tier;
}

/** آیا آیتم برای این ایکس‌پی باز است؟ */
export function isItemUnlocked(itemId: string, xp: number): boolean {
  const it = SCALE_LADDER.find((x) => x.id === itemId);
  return !!it && xp >= it.xp;
}

/* ---------- وضعیت مجهزشده (localStorage) ---------- */

export interface EquippedScale {
  tier: string;
  shape: string;
  effect: string;
  addons: string[];
}

export const SCALE_EQUIP_KEY = 'vakilo-avatar-shop';

const DEFAULT_EQUIPPED: EquippedScale = {
  tier: 'wood',
  shape: 'classic',
  effect: 'none',
  addons: [],
};

/** خواندن وضعیت مجهزشده از localStorage (امن برای SSR) */
export function getEquipped(): EquippedScale {
  if (typeof window === 'undefined') return { ...DEFAULT_EQUIPPED };
  try {
    const raw = localStorage.getItem(SCALE_EQUIP_KEY);
    if (!raw) return { ...DEFAULT_EQUIPPED };
    const p = JSON.parse(raw);
    return {
      tier: typeof p.equippedTier === 'string' ? p.equippedTier : DEFAULT_EQUIPPED.tier,
      shape: typeof p.equippedShape === 'string' ? p.equippedShape : DEFAULT_EQUIPPED.shape,
      effect: typeof p.equippedEffect === 'string' ? p.equippedEffect : DEFAULT_EQUIPPED.effect,
      addons: Array.isArray(p.equippedAddons) ? p.equippedAddons.filter((x: unknown) => typeof x === 'string') : [],
    };
  } catch {
    return { ...DEFAULT_EQUIPPED };
  }
}

/** ذخیره وضعیت مجهزشده */
export function saveEquipped(eq: EquippedScale): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SCALE_EQUIP_KEY, JSON.stringify({
      equippedTier: eq.tier,
      equippedShape: eq.shape,
      equippedEffect: eq.effect,
      equippedAddons: eq.addons,
    }));
  } catch {}
}

/**
 * اعتبارسنجی وضعیت مجهزشده با آستانه‌ی ایکس‌پی:
 * هر آیتمی که کاربر قفلش را ندارد به نزدیک‌ترین گزینه‌ی باز برمی‌گردد.
 */
export function normalizeEquipped(eq: EquippedScale, xp: number): EquippedScale {
  const ids = unlockedIds(xp);
  const tier = ids.has(`tier-${eq.tier}`) ? eq.tier : highestTierFor(xp);
  const shape = ids.has('shape-classic') && ids.has(`shape-${eq.shape}`) ? eq.shape : 'classic';
  const effect = ids.has(`effect-${eq.effect}`) ? eq.effect : 'none';
  const addons = eq.addons.filter((a) => ids.has(`addon-${a}`));
  return { tier, shape, effect, addons };
}
