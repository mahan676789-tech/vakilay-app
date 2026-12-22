// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { getDefaultUser } from '@/lib/auth';

export async function GET() {
  const user = await getDefaultUser();
  return NextResponse.json({ user: user ? {
    id: user.id, name: user.name, email: user.email, role: user.role,
  } : null }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
}
