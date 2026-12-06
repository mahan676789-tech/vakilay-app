import type { ComponentType } from 'react';
import {
  LayoutDashboard, History, BookOpen, FileText, HelpCircle, Layers,
  ClipboardList, Trophy, Map, Sparkles, Target, Quote, Image as ImageIcon,
  Users, AlertTriangle, Inbox, Bell, Palette, Settings, Database, Eye, Upload,
  Circle,
} from 'lucide-react';
import { VakiloScaleIcon } from '@/components/app/vakilo-scale-icon';

export type AdminIcon = ComponentType<{
  className?: string;
  size?: number | string;
  strokeWidth?: number;
}>;

export const ICON_MAP: Record<string, AdminIcon> = {
  LayoutDashboard,
  History,
  BookOpen,
  FileText,
  Scale: VakiloScaleIcon,
  scale: VakiloScaleIcon,
  HelpCircle,
  Layers,
  ClipboardList,
  Trophy,
  Map,
  Sparkles,
  Target,
  Quote,
  Image: ImageIcon,
  Users,
  AlertTriangle,
  Inbox,
  Bell,
  Palette,
  Settings,
  Database,
  Eye,
  Upload,
  Circle,
};
