// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

// GET: current session user (based on vakilo_uid cookie)
export async function GET() {
  const headers = { 'Cache-Control': 'no-store, max-age=0' };
  try {
    const { cookies } = await import('next/headers');
    const store = await cookies();
    const uid = store.get('vakilo_uid')?.value;
    if (uid) {
      const user = await db.user.findUnique({ where: { id: uid } });
      if (user) {
        return NextResponse.json({
          user: { id: user.id, name: user.name, email: user.email, role: user.role },
        }, { headers });
      }
    }
  } catch {}
  return NextResponse.json({ user: null }, { headers });
}
