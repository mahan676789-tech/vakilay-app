import { db } from '@/lib/db';

// Check if user has admin access (role === 'ADMIN' OR isBuilder === true)
// Returns the user if authorized, otherwise throws/conveys an error
export async function checkAdmin() {
  const { getDefaultUser } = await import('@/lib/auth');
  const user = await getDefaultUser();
  if (!user) return { error: 'کاربر یافت نشد', status: 404 } as const;
  if (user.role !== 'ADMIN' && !user.isBuilder) {
    return { error: 'دسترسی ادمین ندارید', status: 403 } as const;
  }
  return { user } as const;
}

// Log every admin action (what, when, by whom)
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

// Helper to read AppConfig value (used by theme builder and settings)
export async function getConfig(key: string, defaultValue: string = ''): Promise<string> {
  const config = await db.appConfig.findUnique({ where: { key } });
  return config?.value ?? defaultValue;
}

export async function setConfig(key: string, value: string, description?: string) {
  const existing = await db.appConfig.findUnique({ where: { key } });
  if (existing) {
    return db.appConfig.update({
      where: { id: existing.id },
      data: { value, description: description ?? existing.description },
    });
  }
  return db.appConfig.create({
    data: { key, value, description },
  });
}

export async function setConfigs(items: Array<{ key: string; value: string; description?: string }>) {
  for (const item of items) {
    await setConfig(item.key, item.value, item.description);
  }
}

// All admin sections for the sidebar
export const ADMIN_SECTIONS = [
  {
    title: 'نمای کلی',
    items: [
      { slug: 'dashboard', label: 'داشبورد', icon: 'LayoutDashboard' },
      { slug: 'logs', label: 'لاگ تغییرات', icon: 'History' },
    ],
  },
  {
    title: 'محتوا',
    items: [
      { slug: 'subjects', label: 'دروس', icon: 'BookOpen' },
      { slug: 'lessons', label: 'درس‌نامه‌ها', icon: 'FileText' },
      { slug: 'legal', label: 'مواد قانون', icon: 'Scale' },
      { slug: 'questions', label: 'سوالات', icon: 'HelpCircle' },
      { slug: 'flashcards', label: 'فلش‌کارت‌ها', icon: 'Layers' },
      { slug: 'exams', label: 'آزمون‌ها', icon: 'ClipboardList' },
      { slug: 'achievements', label: 'دستاوردها', icon: 'Trophy' },
      { slug: 'path', label: 'مسیر پیشرفت', icon: 'Map' },
      { slug: 'import', label: 'ایمپورت اکسل', icon: 'Upload' },
      { slug: 'quick-import', label: 'ایمپورت سریع', icon: 'Sparkles' },
    ],
  },
  {
    title: 'دارایی‌ها',
    items: [
      { slug: 'avatar-items', label: 'آیتم‌های آواتار', icon: 'Sparkles' },
      { slug: 'missions', label: 'اهداف روزانه', icon: 'Target' },
      { slug: 'quotes', label: 'جمله‌های انگیزشی', icon: 'Quote' },
      { slug: 'assets', label: 'فایل‌های چندرسانه‌ای', icon: 'Image' },
    ],
  },
  {
    title: 'کاربران',
    items: [
      { slug: 'users', label: 'کاربران', icon: 'Users' },
      { slug: 'reports', label: 'گزارش‌های خطا', icon: 'AlertTriangle' },
      { slug: 'user-questions', label: 'صف سوالات کاربران', icon: 'Inbox' },
      { slug: 'notifications', label: 'نوتیفیکیشن', icon: 'Bell' },
    ],
  },
  {
    title: 'تنظیمات',
    items: [
      { slug: 'theme', label: 'تم‌ساز', icon: 'Palette' },
      { slug: 'settings', label: 'تنظیمات بازی و آزمون', icon: 'Settings' },
      { slug: 'backup', label: 'پشتیبان‌گیری', icon: 'Database' },
      { slug: 'preview', label: 'پیش‌نمایش به‌عنوان کاربر', icon: 'Eye' },
    ],
  },
] as const;
