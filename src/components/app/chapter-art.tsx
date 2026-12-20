import { Users, House, Handshake, ShieldAlert, HeartHandshake, FileSignature, Landmark, ScrollText, BookOpen, Archive } from 'lucide-react';
import type { VakiloIcon } from '@/lib/icons';

// The eight civil-law curriculum chapters have distinct subject-related symbols.
const CIVIL: Record<number, VakiloIcon> = {
  1: Users, 2: Handshake, 3: Archive, 4: ShieldAlert,
  5: HeartHandshake, 6: FileSignature, 7: Landmark, 8: ScrollText,
};
export function getChapterIcon(name: string): VakiloIcon {
  const normalized = name.replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  const n = normalized.match(/مدنی\s*(\d+)/);
  return n ? (CIVIL[Number(n[1])] || BookOpen) : BookOpen;
}

import { Scale, KeyRound, FileText, UserRound, Building2, Wallet, CircleDollarSign, Baby, Stamp, BookKey, ReceiptText } from 'lucide-react';
export function getTopicIcon(title: string): VakiloIcon {
  const rules: Array<[RegExp, VakiloIcon]> = [
    [/اهلیت|اشخاص/, UserRound], [/اموال|مالکیت/, House], [/ثبت/, Stamp], [/حجر/, ShieldAlert], [/قیم/, Baby],
    [/تشکیل عقد/, FileSignature], [/عقود و شروط|عقود \(کلیات\)/, Handshake], [/اثر معاملات/, ReceiptText],
    [/سقوط تعهدات/, Archive], [/مسئولیت|الزامات خارج/, Scale], [/خانواده|نکاح|طلاق/, HeartHandshake],
    [/عقود معین \(۱\)|بیع|اجاره|قرض|عقود معین ج۱/, Wallet], [/عقود معین \(۲\).*الف|ودیعه|وکالت|ضمان|عقود معین ج۲/, BookKey], [/عقود معین \(۲\).*ب/, Landmark],
    [/شفعه|وصیت|ارث/, KeyRound], [/اثبات/, FileText], [/ادله/, Building2], [/معامل/, CircleDollarSign],
  ];
  return rules.find(([pattern]) => pattern.test(title))?.[1] || BookOpen;
}
