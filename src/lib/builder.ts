import { db } from '@/lib/db';

export async function logAdminAction(
  adminId: string,
  adminName: string,
  action: string,
  entityType: string,
  entityId?: string,
  details?: any,
) {
  try {
    await db.adminLog.create({
      data: {
        adminId,
        adminName,
        action,
        entityType,
        entityId: entityId || null,
        details: details ? JSON.stringify(details) : null,
      },
    });
  } catch (e) {
    // silent fail - logging is non-critical
  }
}

export async function checkBuilder() {
  const { getDefaultUser } = await import('@/lib/auth');
  const user = await getDefaultUser();
  if (!user) return { error: 'user not found', status: 404 } as const;
  if (!user.isBuilder) return { error: 'دسترسی سازنده ندارید', status: 403 } as const;
  return { user } as const;
}
