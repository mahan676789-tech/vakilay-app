// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkAdmin, logAdminAction } from '@/lib/admin';

// GET: all units with their items
export async function GET() {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const units = await db.unit.findMany({
    orderBy: { order: 'asc' },
    include: { items: { orderBy: { order: 'asc' } } },
  });
  return NextResponse.json({ units });
}

// POST: create new unit or item
export async function POST(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { type, title, unitId } = body;

  if (type === 'unit') {
    const count = await db.unit.count();
    const unit = await db.unit.create({ data: { title, order: count } });
    await logAdminAction(check.user.id, check.user.name, 'create', 'unit', unit.id, { title });
    return NextResponse.json({ success: true, item: unit });
  } else if (type === 'item' && unitId) {
    const count = await db.unitItem.count({ where: { unitId } });
    const item = await db.unitItem.create({
      data: { unitId, title, order: count, type: 'lesson' },
    });
    await logAdminAction(check.user.id, check.user.name, 'create', 'unitItem', item.id, { title });
    return NextResponse.json({ success: true, item });
  }
  return NextResponse.json({ error: 'invalid request' }, { status: 400 });
}

// PUT: reorder
export async function PUT(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { action, unitId, itemId, targetUnitId, targetItemId } = body;

  if (action === 'reorder_unit') {
    // Swap order of draggedUnit with targetUnit
    const dragged = await db.unit.findUnique({ where: { id: unitId } });
    const target = await db.unit.findUnique({ where: { id: targetUnitId } });
    if (!dragged || !target) return NextResponse.json({ error: 'not found' }, { status: 404 });
    await db.unit.update({ where: { id: dragged.id }, data: { order: target.order } });
    await db.unit.update({ where: { id: target.id }, data: { order: dragged.order } });
    await logAdminAction(check.user.id, check.user.name, 'reorder', 'unit', unitId, { targetUnitId });
  } else if (action === 'reorder_item') {
    const dragged = await db.unitItem.findUnique({ where: { id: itemId } });
    const target = await db.unitItem.findUnique({ where: { id: targetItemId } });
    if (!dragged || !target) return NextResponse.json({ error: 'not found' }, { status: 404 });
    await db.unitItem.update({ where: { id: dragged.id }, data: { order: target.order } });
    await db.unitItem.update({ where: { id: target.id }, data: { order: dragged.order } });
    await logAdminAction(check.user.id, check.user.name, 'reorder', 'unitItem', itemId, { targetItemId });
  }
  return NextResponse.json({ success: true });
}
