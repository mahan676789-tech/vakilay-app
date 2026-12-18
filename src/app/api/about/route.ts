// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

// GET: fetch about-us content from AppConfig
export async function GET() {
  try {
    const rows = await db.appConfig.findMany({
      where: { key: { startsWith: 'about_' } },
    });
    const map = new Map(rows.map(r => [r.key, r.value]));

    let team: any[] = [];
    try {
      team = JSON.parse(map.get('about_team') || '[]');
    } catch {
      team = [];
    }
    if (team.length === 0) {
      team = [{ name: 'تیم وکیلای', role: 'طراحی و توسعه', bio: 'گروهی از توسعه‌دهندگان و طراحان با علاقه به آموزش حقوق' }];
    }

    let features: string[] = [];
    try {
      features = JSON.parse(map.get('about_features') || '[]');
    } catch {
      features = [];
    }
    if (features.length === 0) {
      features = [
        'بانک سوال گسترده با سوالات واقعی آزمون‌های گذشته',
        'شبیه‌ساز آزمون وکالت با نمره منفی واقعی',
        'مرور فاصله‌دار هوشمند با الگوریتم SRS',
        'برنامه‌ریز مطالعه شخصی‌سازی شده',
        'گیمیفیکیشن با امتیاز، سطح، نشان و رقابت',
        'کتابخانه حقوقی با قوانین و مواد مرتبط',
      ];
    }

    return NextResponse.json({
      mission: map.get('about_mission') || 'وکیلای با هدف ساده‌سازی و گیمیفیکیشن آمادگی برای آزمون وکالت ایران ساخته شده است.',
      vision: map.get('about_vision') || 'جایی برای یادگیری حقوق که هر داوطلب بتواند به بهترین شکل آماده شود.',
      team,
      features,
      contact: map.get('about_contact') || '',
      version: map.get('about_version') || 'نسخه ۲.۰',
    });
  } catch (e) {
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}
