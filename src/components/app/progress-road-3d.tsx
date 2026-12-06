'use client';

/**
 * جاده پیشرفت و دستاوردها — نمای اول‌شخص سه‌بعدی هم‌راستا با هویت بصری وکیلو
 * ---------------------------------------------------------------------------
 * یکپارچگی با استایل وبسایت (سرمه‌ای + طلایی):
 *  - بدنه‌ی کارت دقیقاً با زبان طراحی سایت ساخته شده: نوار طلایی بالای کارت،
 *    هدر با آیکون‌باکس طلایی، وینیت محو‌شونده در رنگ کارت و نوار «پیشرفت مسیر»
 *    هم‌سبک نوار XP کارنامه امتیازی — دیگر حس بخش جدا از سایت ندارد.
 *  - شب = تم تیره سایت (سرمه‌ای #09090B با نورهای طلایی)
 *    روز = تم روشن سایت (کرم گرم #FAF8F3 + آسفالت سرمه‌ای) — نه آبی/سبز کارتونی
 *  - کوه‌های دوردست، شن‌های طلایی شناور در شب، ابرهای نرم در روز،
 *    هاله‌ی طلایی افق (جاده به نور گم می‌شود → هیچ پایانیده‌ای دیده نمی‌شود)
 *  - دوربین داخل خود جاده است (اول‌شخص)؛ هیچ زاویه‌ای از بالا دیده نمی‌شود
 *  - هر نشان واقعی از /api/achievements یک تابلوی سه‌بعدی کنار جاده است
 *  - روی صحنه‌ی سه‌بعدی هیچ متن/کادری نیست؛ هویت کارت در هدر و فوتر است
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { toFaDigits } from '@/lib/icons';
import {
  SCALE_LADDER, nextUnlock, type ScaleUnlockItem,
} from '@/lib/scale-unlocks';
import { TIER_COLORS as MASCOT_TIER_COLORS } from './scale-mascot';

interface BadgeItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  tier: string;
  requirement: string;
  requirementValue: number;
  xpReward: number;
  isEarned: boolean;
  earnedAt: string | null;
}

interface RoadUser {
  xp: number;
  level: number;
  streak: number;
  totalQuizzes: number;
}

const TIER_RANK: Record<string, number> = { bronze: 0, silver: 1, gold: 2, platinum: 3 };

const TIER_COLORS: Record<string, string> = {
  bronze: '#E08A2E',
  silver: '#A8A8B0',
  gold: '#B7A6F6',
  platinum: '#9C8BF0',
};

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** پیشرفت جزئی کاربر نسبت به نیاز یک نشان (۰ تا ۱) */
function partialFor(b: BadgeItem, u: RoadUser): number {
  if (b.isEarned) return 1;
  const r = b.requirement || '';
  const v = b.requirementValue || 1;
  if (r.startsWith('level_')) return clamp01(u.level / v);
  if (r.startsWith('streak_')) return clamp01(u.streak / v);
  if (r.startsWith('quizzes_')) return clamp01((u.totalQuizzes || 0) / v);
  if (r.startsWith('xp_')) return clamp01(u.xp / v);
  return 0;
}

/* ---------- هندسه جاده (نقاط راهنمای مسیر پیچ‌دار در صفحه XZ) ---------- */

const ROAD_POINTS: Array<[number, number]> = [
  [0, 45],
  [0, -25],
  [5, -120],
  [-5, -225],
  [-15, -330],
  [-8, -440],
  [7, -555],
  [16, -665],
  [7, -785],
  [-7, -895],
  [-16, -1005],
  [-7, -1115],
  [3, -1225],
  [12, -1340],
  [6, -1455],
  [-6, -1570],
  [-14, -1685],
  [-6, -1800],
  [6, -1915],
  [10, -2030],
  [2, -2150],
];

const ROAD_W = 9;          // عرض جاده (متر)
const DASH_CYCLE = 7;      // طول سیکل خط‌کشی (متر)
const SIGN_D0 = 95;        // فاصله اولین تابلو
const SIGN_STEP = 90;      // فاصله تابلوها از هم
const CAR_D0 = 20;         // نقطه شروع دوربین
const CAR_PASS = 32;       // فاصله عبور دوربین از تابلوی کسب‌شده

/**
 * پالت صحنه — برگرفته از توکن‌های طراحی وکیلو:
 *   دارک:  background #09090B / card #0F0F12 / gold #B7A6F6
 *   لایت:  background #FAF8F3 (کرم گرم) / gold #6C56C9
 * جاده آسفالتِ سرمه‌ای + خطوط طلایی در هر دو تم؛ تفاوت فقط در آسمان/زمین/نور است.
 */
const THEME = {
  day: {
    skyTop: '#C0C0C7', skyHor: '#F3EAD3', glowC: '#E6D3A0', glowI: 0.85,
    fog: '#EAE2CC',
    hemiSky: '#F5EEDC', hemiGnd: '#C9BC96', hemiI: 1.05,
    dirColor: '#FFE9B0', dirI: 1.1,
    ground: '#CFC29B', shoulder: '#DDD2AE', road: '#ffffff',
    dash: '#FFFFFF', asphalt: '#3F3F46', edge: 'rgba(250,248,243,0.9)',
    postPole: '#8B8B93',
    mountNear: '#AFA27C', mountFar: '#C2B794',
    beacon: 0.2, firefly: 0,
  },
  night: {
    skyTop: '#0A0A0C', skyHor: '#1B1B1F', glowC: '#7A6428', glowI: 0.6,
    fog: '#111113',
    hemiSky: '#33333A', hemiGnd: '#0E0E10', hemiI: 0.55,
    dirColor: '#A3A3AB', dirI: 0.4,
    ground: '#111113', shoulder: '#141417', road: '#9A9AA2',
    dash: '#B7A6F6', asphalt: '#141417', edge: 'rgba(190,200,230,0.45)',
    postPole: '#46464E',
    mountNear: '#0E0E10', mountFar: '#131316',
    beacon: 0.5, firefly: 0.9,
  },
};

function makeCurve(): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3(
    ROAD_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    false,
    'catmullrom',
    0.5,
  );
}

/** بافت آسفالت + خط‌کشی (یک سیکل) — شب: برق‌های طلایی ریز روی آسفالت */
function paintRoad(ctx: CanvasRenderingContext2D, day: boolean) {
  const T = day ? THEME.day : THEME.night;
  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = T.asphalt;
  ctx.fillRect(0, 0, 256, 256);
  // نویز آسفالت
  for (let i = 0; i < 340; i++) {
    const x = Math.random() * 256, y = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 2, 2);
  }
  if (!day) {
    // ذرات طلایی ریز (بازتاب نور چراغ‌ها) — جزئیات هم‌رنگ برند
    for (let i = 0; i < 55; i++) {
      const x = Math.random() * 256, y = Math.random() * 256;
      ctx.fillStyle = 'rgba(183,166,246,0.05)';
      ctx.fillRect(x, y, 2, 2);
    }
  }
  // خطوط کناری
  ctx.fillStyle = T.edge;
  ctx.fillRect(9, 0, 5, 256);
  ctx.fillRect(242, 0, 5, 256);
  // خط وسط
  if (day) {
    ctx.fillStyle = T.dash;
    ctx.fillRect(122, 6, 12, 142);
  } else {
    ctx.shadowColor = 'rgba(183,166,246,0.8)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = T.dash;
    ctx.fillRect(122, 6, 12, 142);
    ctx.shadowBlur = 0;
  }
}

/** تکسچر هاله‌ی عمومی (خورشید/ماه/شن طلایی/ستون نور افق) */
function makeGlowTexture(inner: string, outer: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  g.addColorStop(0, inner);
  g.addColorStop(0.42, outer);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** تکسچر ابر نرم (فقط تم روشن) */
function makeCloudTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const ctx = c.getContext('2d')!;
  const blobs: Array<[number, number, number]> = [
    [70, 74, 34], [110, 60, 40], [150, 72, 32], [190, 80, 26], [95, 86, 26], [130, 88, 30],
  ];
  for (const [x, y, r] of blobs) {
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.7)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return new THREE.CanvasTexture(c);
}

/** خط‌الرأس کوه‌های دوردست — نوار بسته دور دوربین */
function buildRidge(radius: number, base: number, amp: number, seed: number): THREE.BufferGeometry {
  const SEG = 160;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= SEG; i++) {
    const a = (i / SEG) * Math.PI * 2;
    const n = Math.sin(a * 3.1 + seed) * 0.5
      + Math.sin(a * 7.7 + seed * 2.3) * 0.3
      + Math.sin(a * 13.3 + seed * 4.1) * 0.2;
    const x = Math.cos(a) * radius;
    const z = Math.sin(a) * radius;
    pos.push(x, -4, z);
    pos.push(x, base + n * amp, z);
  }
  for (let i = 0; i < SEG; i++) {
    const a = i * 2, b = i * 2 + 1, c = i * 2 + 2, d = i * 2 + 3;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/** تابلوی سه‌بعدی یک نشان */
function paintSign(ctx: CanvasRenderingContext2D, b: BadgeItem, day: boolean) {
  const W = 512, H = 320;
  ctx.clearRect(0, 0, W, H);
  const tier = TIER_COLORS[b.tier] || TIER_COLORS.bronze;

  // بدنه تابلو
  const r = 34;
  ctx.beginPath();
  ctx.moveTo(r, 4); ctx.lineTo(W - r, 4); ctx.quadraticCurveTo(W - 4, 4, W - 4, r);
  ctx.lineTo(W - 4, H - r); ctx.quadraticCurveTo(W - 4, H - 4, W - r, H - 4);
  ctx.lineTo(r, H - 4); ctx.quadraticCurveTo(4, H - 4, 4, H - r);
  ctx.lineTo(4, r); ctx.quadraticCurveTo(4, 4, r, 4);
  ctx.closePath();

  if (b.isEarned) {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#DACEFC'); g.addColorStop(0.5, '#B7A6F6'); g.addColorStop(1, '#6C56C9');
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = day ? '#F4F4F5' : '#1E1E23';
  }
  ctx.fill();
  ctx.lineWidth = 9;
  ctx.strokeStyle = b.isEarned ? 'rgba(255,255,255,0.85)' : tier;
  ctx.stroke();

  // مدالیون: تیک (کسب‌شده) یا قفل
  const mx = 104, my = H / 2, mr = 62;
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  ctx.fillStyle = b.isEarned ? '#09090B' : tier;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.stroke();

  if (b.isEarned) {
    ctx.beginPath();
    ctx.moveTo(mx - 26, my + 2);
    ctx.lineTo(mx - 7, my + 22);
    ctx.lineTo(mx + 28, my - 20);
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#B7A6F6';
    ctx.stroke();
  } else {
    // قفل
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(mx, my - 10, 15, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    const rr = 7;
    ctx.moveTo(mx - 22 + rr, my - 4);
    ctx.lineTo(mx + 22 - rr, my - 4);
    ctx.quadraticCurveTo(mx + 22, my - 4, mx + 22, my + 3);
    ctx.lineTo(mx + 22, my + 22 - rr);
    ctx.quadraticCurveTo(mx + 22, my + 22, mx + 22 - rr, my + 22);
    ctx.lineTo(mx - 22 + rr, my + 22);
    ctx.quadraticCurveTo(mx - 22, my + 22, mx - 22, my + 22 - rr);
    ctx.lineTo(mx - 22, my + 3);
    ctx.quadraticCurveTo(mx - 22, my - 4, mx - 22 + rr, my - 4);
    ctx.closePath();
    ctx.fill();
  }

  // عنوان نشان
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const textColor = b.isEarned ? '#17171A' : day ? '#1E1E23' : '#F4F4F5';
  let size = 44;
  const maxW = W - 220;
  ctx.font = `700 ${size}px ${canvasFontFamily()}, Tahoma, sans-serif`;
  while (ctx.measureText(b.title).width > maxW && size > 24) {
    size -= 2;
    ctx.font = `700 ${size}px ${canvasFontFamily()}, Tahoma, sans-serif`;
  }
  ctx.fillStyle = textColor;
  ctx.fillText(b.title, W - 34, H / 2 - (b.isEarned ? 14 : 0));

  // برچسب وضعیت
  ctx.font = '700 27px ' + canvasFontFamily() + ', Tahoma, sans-serif';
  const label = b.isEarned ? 'کسب شد' : 'در مسیر پیشرفت';
  ctx.fillStyle = b.isEarned ? '#09090B' : day ? 'rgba(26,40,72,0.62)' : 'rgba(234,240,255,0.6)';
  ctx.fillText(label, W - 34, H / 2 + 42);
}

/* ---------- ایستگاه‌های قفل‌گشایی ترازو (ترکیب دستاورد و فروشگاه) ---------- */

/** ترازوی ساده دو‌بعدی برای بوم ایستگاه */
function drawMiniScale(
  ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number,
  color: string, light: string,
) {
  ctx.save();
  // ستون
  ctx.fillStyle = color;
  ctx.fillRect(cx - s * 0.055, cy - s * 0.42, s * 0.11, s * 0.84);
  ctx.fillStyle = light;
  ctx.fillRect(cx - s * 0.035, cy - s * 0.42, s * 0.03, s * 0.84);
  // پایه
  ctx.fillStyle = color;
  ctx.fillRect(cx - s * 0.26, cy + s * 0.4, s * 0.52, s * 0.08);
  ctx.fillRect(cx - s * 0.32, cy + s * 0.48, s * 0.64, s * 0.06);
  // سر تزئینی
  ctx.beginPath();
  ctx.arc(cx, cy - s * 0.47, s * 0.07, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  // بازو
  ctx.fillRect(cx - s * 0.42, cy - s * 0.44, s * 0.84, s * 0.065);
  // دو نخ V شکل و کاسه‌های توپر
  for (const sgn of [-1, 1]) {
    const px = cx + sgn * s * 0.42;
    const rim = s * 0.14; // شعاع لبهٔ کاسه — نخ‌ها دقیقاً به دو لبه می‌رسند
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.4, s * 0.02);
    ctx.beginPath();
    ctx.moveTo(px, cy - s * 0.36);
    ctx.lineTo(px - rim, cy + s * 0.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px, cy - s * 0.36);
    ctx.lineTo(px + rim, cy + s * 0.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px, cy + s * 0.1, rim, 0, Math.PI);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, cy + s * 0.1, rim, 0, Math.PI);
    ctx.strokeStyle = light;
    ctx.lineWidth = Math.max(1, s * 0.014);
    ctx.stroke();
  }
  ctx.restore();
}

/** قفل کوچک برای آیتم‌های قفل */
function drawPadlock(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  ctx.save();
  ctx.strokeStyle = '#FFFFFF';
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = s * 0.16;
  ctx.beginPath();
  ctx.arc(cx, cy - s * 0.18, s * 0.26, Math.PI, 0);
  ctx.stroke();
  const w = s * 0.78, h = s * 0.58, r = s * 0.12;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2 + r, cy);
  ctx.lineTo(cx + w / 2 - r, cy);
  ctx.quadraticCurveTo(cx + w / 2, cy, cx + w / 2, cy + r);
  ctx.lineTo(cx + w / 2, cy + h - r);
  ctx.quadraticCurveTo(cx + w / 2, cy + h, cx + w / 2 - r, cy + h);
  ctx.lineTo(cx - w / 2 + r, cy + h);
  ctx.quadraticCurveTo(cx - w / 2, cy + h, cx - w / 2, cy + h - r);
  ctx.lineTo(cx - w / 2, cy + r);
  ctx.quadraticCurveTo(cx - w / 2, cy, cx - w / 2 + r, cy);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** گلیف ساده اکسسوری‌ها */
function drawAddonGlyph(ctx: CanvasRenderingContext2D, id: string, cx: number, cy: number, s: number, gold: string) {
  ctx.save();
  ctx.translate(cx, cy);
  switch (id) {
    case 'law-book': {
      ctx.fillStyle = '#33333A';
      ctx.fillRect(-s * 0.5, -s * 0.34, s, s * 0.68);
      ctx.fillStyle = gold;
      ctx.fillRect(-s * 0.5, -s * 0.34, s, s * 0.18);
      ctx.fillStyle = '#F5F1E6';
      ctx.fillRect(-s * 0.38, -s * 0.14, s * 0.76, s * 0.4);
      ctx.strokeStyle = '#B0A379';
      ctx.lineWidth = s * 0.03;
      for (const yy of [-0.02, 0.12]) {
        ctx.beginPath();
        ctx.moveTo(-s * 0.3, s * yy);
        ctx.lineTo(s * 0.3, s * yy);
        ctx.stroke();
      }
      break;
    }
    case 'gavel': {
      ctx.rotate(-0.6);
      ctx.fillStyle = '#8B5E3C';
      ctx.fillRect(-s * 0.08, -s * 0.1, s * 0.16, s * 0.9);
      ctx.fillStyle = gold;
      ctx.fillRect(-s * 0.4, -s * 0.5, s * 0.8, s * 0.36);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(-s * 0.4, -s * 0.5, s * 0.8, s * 0.1);
      break;
    }
    case 'papers': {
      ctx.rotate(0.08);
      ctx.fillStyle = '#F5F1E6';
      ctx.strokeStyle = '#B0A379';
      ctx.lineWidth = s * 0.03;
      ctx.fillRect(-s * 0.36, -s * 0.46, s * 0.72, s * 0.92);
      ctx.strokeRect(-s * 0.36, -s * 0.46, s * 0.72, s * 0.92);
      ctx.strokeStyle = '#C9BC96';
      for (const yy of [-0.24, -0.06, 0.12, 0.3]) {
        ctx.beginPath();
        ctx.moveTo(-s * 0.24, s * yy);
        ctx.lineTo(s * 0.24, s * yy);
        ctx.stroke();
      }
      break;
    }
    case 'judge-robe': {
      ctx.fillStyle = '#1E1E23';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.5);
      ctx.lineTo(-s * 0.42, s * 0.5);
      ctx.lineTo(s * 0.42, s * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = gold;
      ctx.fillRect(-s * 0.42, s * 0.36, s * 0.84, s * 0.14);
      break;
    }
    case 'golden-base': {
      ctx.fillStyle = gold;
      ctx.beginPath();
      ctx.ellipse(0, s * 0.3, s * 0.52, s * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-s * 0.2, -s * 0.3, s * 0.4, s * 0.62);
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.3, s * 0.3, s * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'laurel': {
      ctx.strokeStyle = gold;
      ctx.lineWidth = s * 0.09;
      ctx.lineCap = 'round';
      for (const sgn of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(sgn * s * 0.1, s * 0.48);
        ctx.quadraticCurveTo(sgn * s * 0.52, s * 0.05, sgn * s * 0.3, -s * 0.44);
        ctx.stroke();
      }
      break;
    }
    default: {
      // شکل / افکت: ستاره چهارپر
      ctx.fillStyle = gold;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.5);
      ctx.quadraticCurveTo(0, 0, s * 0.5, 0);
      ctx.quadraticCurveTo(0, 0, 0, s * 0.5);
      ctx.quadraticCurveTo(0, 0, -s * 0.5, 0);
      ctx.quadraticCurveTo(0, 0, 0, -s * 0.5);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** بوم ایستگاه قفل‌گشایی ترازو — دیسک دایره‌ای هم‌سبک تابلوی نشان‌ها */
function paintScaleStation(
  ctx: CanvasRenderingContext2D, item: ScaleUnlockItem, unlocked: boolean, day: boolean,
) {
  const S = 256;
  ctx.clearRect(0, 0, S, S);
  const cx = S / 2, cy = S / 2, R = 116;
  const gold = '#B7A6F6';

  // دیسک
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  if (unlocked) {
    const g = ctx.createLinearGradient(0, 0, S, S);
    g.addColorStop(0, '#DACEFC'); g.addColorStop(0.5, '#B7A6F6'); g.addColorStop(1, '#6C56C9');
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = day ? '#F4F4F5' : '#1E1E23';
  }
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = unlocked ? 'rgba(255,255,255,0.85)' : '#6B6B74';
  ctx.stroke();

  // آیتم آیکنی
  const lockedColor = '#9A9AA2';
  if (item.kind === 'tier') {
    const t = MASCOT_TIER_COLORS[item.refId];
    const main = unlocked ? (t?.primary ?? gold) : lockedColor;
    const lite = unlocked ? (t?.light ?? '#DACEFC') : 'rgba(138,147,180,0.55)';
    drawMiniScale(ctx, cx, cy - 22, 72, main, lite);
  } else if (item.kind === 'addon') {
    drawAddonGlyph(ctx, item.refId, cx, cy - 24, 52, unlocked ? gold : lockedColor);
  } else {
    // shape / effect — ترازوی طلایی
    drawMiniScale(ctx, cx, cy - 22, 72, unlocked ? gold : lockedColor, unlocked ? '#FFF3C4' : 'rgba(138,147,180,0.5)');
  }

  // قفل
  if (!unlocked) {
    drawPadlock(ctx, cx, cy + 34, 15);
  }

  // عنوان
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let size = 30;
  ctx.font = `700 ${size}px ${canvasFontFamily()}, Tahoma, sans-serif`;
  while (ctx.measureText(item.title).width > R * 1.5 && size > 20) {
    size -= 2;
    ctx.font = `700 ${size}px ${canvasFontFamily()}, Tahoma, sans-serif`;
  }
  ctx.fillStyle = unlocked ? '#17171A' : day ? '#1E1E23' : '#F4F4F5';
  ctx.fillText(item.title, cx, cy + 62);

  // آستانه ایکس‌پی
  ctx.font = '700 24px ' + canvasFontFamily() + ', Tahoma, sans-serif';
  ctx.fillStyle = unlocked ? '#5B4A0F' : day ? 'rgba(26,40,72,0.62)' : gold;
  const xpLabel = item.xp === 0 ? 'همراه همیشگی' : `${toFaDigits(item.xp)} ایکس‌پی`;
  ctx.fillText(xpLabel, cx, cy + 90);
}

interface SignEntry {
  badge: BadgeItem;
  group: THREE.Group;
  board: THREE.Mesh;
  boardMat: THREE.MeshBasicMaterial;
  boardCanvas: HTMLCanvasElement;
  boardTex: THREE.CanvasTexture;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  beacon: THREE.Mesh;
  beaconMat: THREE.MeshBasicMaterial;
  y: number;
}

interface ScaleStationEntry {
  item: ScaleUnlockItem;
  group: THREE.Group;
  board: THREE.Mesh;
  boardCanvas: HTMLCanvasElement;
  boardTex: THREE.CanvasTexture;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  beacon: THREE.Mesh;
  beaconMat: THREE.MeshBasicMaterial;
  y: number;
  lastUnlocked: boolean | null;
  lastNext: boolean | null;
}

export function ProgressRoad3D({ user }: { user: RoadUser }) {
  const [badges, setBadges] = useState<BadgeItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [isLight, setIsLight] = useState(false);

  const mountRef = useRef<HTMLDivElement | null>(null);

  /* تم روز / شب */
  useEffect(() => {
    const html = document.documentElement;
    const update = () => setIsLight(html.classList.contains('light'));
    update();
    const obs = new MutationObserver(update);
    obs.observe(html, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/achievements')
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        if (d && Array.isArray(d.badges)) setBadges(d.badges);
        else setFailed(true);
      })
      .catch(() => active && setFailed(true));
    return () => { active = false; };
  }, []);

  /** ترتیب تابلوها روی جاده */
  const ordered = useMemo(() => {
    if (!badges) return [];
    return [...badges].sort((a, b) => {
      const ta = TIER_RANK[a.tier] ?? 0;
      const tb = TIER_RANK[b.tier] ?? 0;
      if (ta !== tb) return ta - tb;
      if (a.requirementValue !== b.requirementValue) return a.requirementValue - b.requirementValue;
      return a.slug.localeCompare(b.slug);
    });
  }, [badges]);

  /** پیشرفت مسیر برای نوار فوتر (هم‌سبک نوار XP کارنامه امتیازی) */
  const journey = useMemo(() => {
    if (!ordered.length) return { pct: 0, earned: 0, total: 0 };
    let maxE = -1;
    let nextIdx = -1;
    ordered.forEach((b, i) => { if (b.isEarned) maxE = i; });
    for (let i = maxE + 1; i < ordered.length; i++) {
      if (!ordered[i].isEarned) { nextIdx = i; break; }
    }
    const partial = nextIdx >= 0 ? partialFor(ordered[nextIdx], user) : 0;
    const pos = maxE + 1 + partial;
    const pct = Math.round(clamp01(pos / ordered.length) * 100);
    return { pct, earned: maxE + 1, total: ordered.length };
  }, [ordered, user]);

  /** نردبان قفل‌گشایی ترازو — ایستگاه‌های جاده */
  /* آخرین داده‌ها برای حلقه رندر (بدون re-init صحنه) */
  const liveRef = useRef({ ordered: [] as BadgeItem[], user, day: false });
  useEffect(() => {
    liveRef.current.ordered = ordered;
    liveRef.current.user = user;
  }, [ordered, user]);
  useEffect(() => {
    liveRef.current.day = isLight;
  }, [isLight]);

  /* ===== صحنه سه‌بعدی ===== */
  useEffect(() => {
    if (badges === null) return;
    const mount = mountRef.current;
    if (!mount) return;

    let disposed = false;
    let raf = 0;
    let frameNo = 0;

    const reduced = typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* --- renderer --- */
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      // WebGL در دسترس نیست — خارج از بدنه‌ی مستقیم effect وضعیت به‌روز می‌شود
      Promise.resolve().then(() => setFailed(true));
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const w0 = mount.clientWidth || 340;
    const h0 = mount.clientHeight || 360;
    renderer.setSize(w0, h0, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(66, w0 / h0, 0.1, 900);

    const curve = makeCurve();
    const ROAD_LEN = curve.getLength();

    /* --- مه و پس‌زمینه --- */
    scene.fog = new THREE.Fog('#111113', 38, 165);

    /* --- آسمان (گنبد گرادیانی با هاله طلایی افق) + خورشید/ماه/ستاره‌ها/کوه/ابر --- */
    const skyGroup = new THREE.Group();
    scene.add(skyGroup);

    const domeMat = new THREE.ShaderMaterial({
      uniforms: {
        topC: { value: new THREE.Color(THEME.night.skyTop) },
        botC: { value: new THREE.Color(THEME.night.skyHor) },
        glowC: { value: new THREE.Color(THEME.night.glowC) },
        glowI: { value: THEME.night.glowI },
        fogC: { value: new THREE.Color(THEME.night.fog) },
      },
      vertexShader: `
        varying vec3 vP;
        void main() {
          vP = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 topC;
        uniform vec3 botC;
        uniform vec3 glowC;
        uniform float glowI;
        uniform vec3 fogC;
        varying vec3 vP;
        void main() {
          float h = normalize(vP).y;
          float f = pow(max(h, 0.0), 0.55);
          vec3 col = mix(botC, topC, f);
          float band = pow(1.0 - clamp(abs(h), 0.0, 1.0), 9.0);
          col = mix(col, glowC, band * glowI);
          // زیر افق هم‌رنگ مه می‌شود تا مرز زمین/آسمان دیده نشود
          float below = clamp(-h * 900.0, 0.0, 1.0);
          col = mix(col, fogC, below);
          gl_FragColor = vec4(col, 1.0);
        }`,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(480, 24, 14), domeMat);
    skyGroup.add(dome);

    const sunMat = new THREE.SpriteMaterial({
      map: makeGlowTexture('rgba(218,206,252,1)', 'rgba(183,166,246,0.85)'),
      transparent: true, fog: false, depthWrite: false,
    });
    const sun = new THREE.Sprite(sunMat);
    sun.scale.setScalar(85);
    sun.position.set(-130, 105, -400);
    skyGroup.add(sun);

    const moonMat = new THREE.SpriteMaterial({
      map: makeGlowTexture('rgba(220,240,228,1)', 'rgba(183,166,246,0.55)'),
      transparent: true, fog: false, depthWrite: false,
    });
    const moon = new THREE.Sprite(moonMat);
    moon.scale.setScalar(58);
    moon.position.set(115, 95, -410);
    skyGroup.add(moon);

    // ستاره‌ها
    const starGeo = new THREE.BufferGeometry();
    const starPos: number[] = [];
    for (let i = 0; i < 650; i++) {
      const a = Math.random() * Math.PI * 2;
      const el = Math.random() * Math.PI * 0.48 + 0.06;
      const rr = 460;
      starPos.push(
        rr * Math.cos(el) * Math.cos(a),
        rr * Math.sin(el),
        rr * Math.cos(el) * Math.sin(a),
      );
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: '#F4F4F5', size: 1.7, sizeAttenuation: false,
      transparent: true, opacity: 0.9, fog: false, depthWrite: false,
    });
    const stars = new THREE.Points(starGeo, starMat);
    skyGroup.add(stars);

    // کوه‌های دوردست (دو لایه سیلوئت — عمق افق)
    const mountNearMat = new THREE.MeshBasicMaterial({
      color: THEME.night.mountNear, fog: false, side: THREE.DoubleSide, depthWrite: false,
    });
    const mountNear = new THREE.Mesh(buildRidge(290, 15, 9, 1.7), mountNearMat);
    skyGroup.add(mountNear);

    const mountFarMat = new THREE.MeshBasicMaterial({
      color: THEME.night.mountFar, fog: false, side: THREE.DoubleSide, depthWrite: false,
    });
    const mountFar = new THREE.Mesh(buildRidge(420, 25, 14, 4.2), mountFarMat);
    skyGroup.add(mountFar);

    // ابرهای نرم (فقط روز) — چرخش خیلی آرام
    const cloudGroup = new THREE.Group();
    const cloudTex = makeCloudTexture();
    const cloudMat = new THREE.SpriteMaterial({
      map: cloudTex, transparent: true, opacity: 0.8, fog: false, depthWrite: false,
    });
    for (let i = 0; i < 6; i++) {
      const cl = new THREE.Sprite(cloudMat);
      const a = (i / 6) * Math.PI * 2 + Math.random() * 0.6;
      const r = 330 + Math.random() * 70;
      cl.position.set(Math.cos(a) * r, 75 + Math.random() * 70, Math.sin(a) * r);
      cl.scale.set(95 + Math.random() * 60, 26 + Math.random() * 14, 1);
      cloudGroup.add(cl);
    }
    cloudGroup.visible = false;
    skyGroup.add(cloudGroup);

    /* --- هاله‌ی طلایی افق؛ جاده به نور گم می‌شود --- */
    const horizonBeaconMat = new THREE.SpriteMaterial({
      map: makeGlowTexture('rgba(200,235,210,1)', 'rgba(183,166,246,0.5)'),
      transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    });
    const horizonBeacon = new THREE.Sprite(horizonBeaconMat);
    horizonBeacon.scale.set(120, 34, 1);
    scene.add(horizonBeacon);

    /* --- شن‌های طلایی شناور (فقط شب) --- */
    const ffGroup = new THREE.Group();
    const ffGeo = new THREE.BufferGeometry();
    const ffPos: number[] = [];
    for (let i = 0; i < 110; i++) {
      ffPos.push(
        (Math.random() - 0.5) * 76,
        0.4 + Math.random() * 6.5,
        (Math.random() - 0.5) * 170 - 30,
      );
    }
    ffGeo.setAttribute('position', new THREE.Float32BufferAttribute(ffPos, 3));
    const ffMat = new THREE.PointsMaterial({
      map: makeGlowTexture('rgba(180,225,195,1)', 'rgba(183,166,246,0.45)'),
      size: 0.55, transparent: true, opacity: 0, sizeAttenuation: true,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    });
    const fireflies = new THREE.Points(ffGeo, ffMat);
    ffGroup.add(fireflies);
    ffGroup.visible = false;
    scene.add(ffGroup);

    /* --- نورها --- */
    const hemi = new THREE.HemisphereLight('#33333A', '#0E0E10', THEME.night.hemiI);
    scene.add(hemi);
    const dir = new THREE.DirectionalLight(THEME.night.dirColor, THEME.night.dirI);
    dir.position.set(-60, 90, -120);
    scene.add(dir);
    // نور گرم جلو دوربین (شب) — مثل چراغ خودرو
    const headlight = new THREE.PointLight('#B7A6F6', 0, 60, 1.7);
    scene.add(headlight);

    /* --- زمین --- */
    const groundMat = new THREE.MeshLambertMaterial({ color: THEME.night.ground });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(1500, 48), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.07, -1000);
    scene.add(ground);

    /* --- شانه خاکی + آسفالت --- */
    const buildRibbon = (width: number, y: number) => {
      const SEG = 460;
      const pos: number[] = [];
      const uv: number[] = [];
      const idx: number[] = [];
      const hw = width / 2;
      for (let i = 0; i <= SEG; i++) {
        const d = (i / SEG) * ROAD_LEN;
        const p = curve.getPointAt(d / ROAD_LEN);
        const t = curve.getTangentAt(d / ROAD_LEN);
        const n = new THREE.Vector3(-t.z, 0, t.x).normalize();
        pos.push(p.x - n.x * hw, y, p.z - n.z * hw);
        pos.push(p.x + n.x * hw, y, p.z + n.z * hw);
        const v = d / DASH_CYCLE;
        uv.push(0, v, 1, v);
      }
      for (let i = 0; i < SEG; i++) {
        const a = i * 2, b = i * 2 + 1, c = i * 2 + 2, e = i * 2 + 3;
        idx.push(a, c, b, b, c, e);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      return g;
    };

    const shoulderMat = new THREE.MeshLambertMaterial({
      color: THEME.night.shoulder, side: THREE.DoubleSide,
    });
    const shoulder = new THREE.Mesh(buildRibbon(ROAD_W + 3.4, -0.035), shoulderMat);
    scene.add(shoulder);

    const roadCanvas = document.createElement('canvas');
    roadCanvas.width = roadCanvas.height = 256;
    const roadCtx = roadCanvas.getContext('2d')!;
    const roadTex = new THREE.CanvasTexture(roadCanvas);
    roadTex.wrapS = THREE.ClampToEdgeWrapping;
    roadTex.wrapT = THREE.RepeatWrapping;
    roadTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const roadMat = new THREE.MeshLambertMaterial({
      map: roadTex, color: THEME.night.road, side: THREE.DoubleSide,
    });
    const roadMesh = new THREE.Mesh(buildRibbon(ROAD_W, 0), roadMat);
    scene.add(roadMesh);

    /* --- تیرهای کنار جاده (نمونه‌سازی شده) --- */
    const POST_STEP = 16;
    const postCount = Math.floor((ROAD_LEN - 10) / POST_STEP) + 1;
    const poleGeo = new THREE.CylinderGeometry(0.05, 0.08, 1.15, 7);
    poleGeo.translate(0, 0.575, 0);
    const capGeo = new THREE.SphereGeometry(0.11, 8, 8);
    capGeo.translate(0, 1.2, 0);
    const glowGeo = new THREE.SphereGeometry(0.34, 8, 8);
    glowGeo.translate(0, 1.2, 0);
    const poleMat = new THREE.MeshLambertMaterial({ color: THEME.night.postPole });
    const capMat = new THREE.MeshLambertMaterial({
      color: '#B7A6F6', emissive: '#B7A6F6', emissiveIntensity: 0,
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: '#B7A6F6', transparent: true, opacity: 0.12,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, postCount);
    const caps = new THREE.InstancedMesh(capGeo, capMat, postCount);
    const glows = new THREE.InstancedMesh(glowGeo, glowMat, postCount);
    glows.visible = false;
    const mtx = new THREE.Matrix4();
    for (let i = 0; i < postCount; i++) {
      const d = 8 + i * POST_STEP;
      const p = curve.getPointAt(Math.min(1, d / ROAD_LEN));
      const t = curve.getTangentAt(Math.min(1, d / ROAD_LEN));
      const n = new THREE.Vector3(-t.z, 0, t.x).normalize();
      const side = i % 2 === 0 ? 1 : -1;
      mtx.makeTranslation(p.x + n.x * side * 7.6, 0, p.z + n.z * side * 7.6);
      poles.setMatrixAt(i, mtx);
      caps.setMatrixAt(i, mtx);
      glows.setMatrixAt(i, mtx);
    }
    scene.add(poles, caps, glows);

    /* --- تابلوهای نشان‌ها --- */
    // فاصله تابلوها با تعداد نشان‌ها تنظیم می‌شود تا همه داخل جاده جا شوند
    const signStep = Math.min(SIGN_STEP, (ROAD_LEN - SIGN_D0 - 120) / Math.max(1, ordered.length - 1));
    const beaconGeo = new THREE.CylinderGeometry(0.55, 0.55, 17, 12, 1, true);

    const signs: SignEntry[] = ordered.map((b, i) => {
      const d = SIGN_D0 + i * signStep;
      const p = curve.getPointAt(Math.min(1, d / ROAD_LEN));
      const t = curve.getTangentAt(Math.min(1, d / ROAD_LEN));
      const n = new THREE.Vector3(-t.z, 0, t.x).normalize();
      const side = i % 2 === 0 ? 1 : -1;

      const group = new THREE.Group();
      group.position.set(p.x + n.x * side * 6.6, 0, p.z + n.z * side * 6.6);

      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.13, 4.2, 8),
        new THREE.MeshLambertMaterial({ color: '#3F3F46' }),
      );
      pole.position.y = 2.1;
      group.add(pole);

      const boardCanvas = document.createElement('canvas');
      boardCanvas.width = 512;
      boardCanvas.height = 320;
      const boardTex = new THREE.CanvasTexture(boardCanvas);
      boardTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      const boardMat = new THREE.MeshBasicMaterial({ map: boardTex, fog: true, transparent: true });
      const board = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.5), boardMat);
      const y = 5.85;
      board.position.y = y;
      group.add(board);

      const ringMat = new THREE.MeshBasicMaterial({
        color: b.isEarned ? '#B7A6F6' : '#6B6B74',
        transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(new THREE.CircleGeometry(2.4, 36), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;
      group.add(ring);

      // ستون نور نشان بعدی — از دور قابل مشاهده است
      const beaconMat = new THREE.MeshBasicMaterial({
        color: '#B7A6F6', transparent: true, opacity: 0.13,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
      });
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.y = 8.5;
      beacon.visible = false;
      group.add(beacon);

      scene.add(group);
      return { badge: b, group, board, boardMat, boardCanvas, boardTex, ring, ringMat, beacon, beaconMat, y };
    });

    const redrawSign = (s: SignEntry, day: boolean) => {
      const ctx = s.boardCanvas.getContext('2d')!;
      paintSign(ctx, s.badge, day);
      s.boardTex.needsUpdate = true;
    };
    // پس از لود فونت وب، تابلوها با وزیرمتن دوباره رسم می‌شوند
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (disposed) return;
        signs.forEach((s) => redrawSign(s, liveRef.current.day));
      });
    }

    /* --- ایستگاه‌های قفل‌گشایی ترازو (ترکیب دستاورد و فروشگاه) --- */
    // نردبان فروشگاه از نزدیکی ابتدای جاده پخش می‌شود تا کاربر تازه‌کار هم ایستگاه‌ها را ببیند؛
    // سمت هر ایستگاه مخالف نزدیک‌ترین تابلوی نشان است تا هیچ‌گاه دو تابلو هم‌سمت چسبیده نشوند
    const stationBeaconGeo = new THREE.CylinderGeometry(0.5, 0.5, 13, 12, 1, true);
    const stationStep = (ROAD_LEN - 188) / SCALE_LADDER.length;

    const stations: ScaleStationEntry[] = SCALE_LADDER.map((item, j) => {
      const d = 58 + j * stationStep;
      const p = curve.getPointAt(Math.min(1, d / ROAD_LEN));
      const t = curve.getTangentAt(Math.min(1, d / ROAD_LEN));
      const n = new THREE.Vector3(-t.z, 0, t.x).normalize();
      const nearestBadge = Math.max(0, Math.min(ordered.length - 1, Math.round((d - SIGN_D0) / signStep)));
      const side = ((nearestBadge % 2 === 0) ? 1 : -1) * -1;

      const group = new THREE.Group();
      group.position.set(p.x + n.x * side * 6.2, 0, p.z + n.z * side * 6.2);

      // سکوی سنگی
      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.5, 0.62, 1.0, 10),
        new THREE.MeshLambertMaterial({ color: '#3F3F46' }),
      );
      pedestal.position.y = 0.5;
      group.add(pedestal);

      const stationCanvas = document.createElement('canvas');
      stationCanvas.width = stationCanvas.height = 256;
      const stationTex = new THREE.CanvasTexture(stationCanvas);
      stationTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      const stationMat = new THREE.MeshBasicMaterial({ map: stationTex, fog: true, transparent: true });
      const board = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5), stationMat);
      const y = 3.05;
      board.position.y = y;
      group.add(board);

      const ringMat = new THREE.MeshBasicMaterial({
        color: '#6B6B74', transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(new THREE.CircleGeometry(1.7, 36), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;
      group.add(ring);

      const beaconMat = new THREE.MeshBasicMaterial({
        color: '#B7A6F6', transparent: true, opacity: 0.11,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
      });
      const beacon = new THREE.Mesh(stationBeaconGeo, beaconMat);
      beacon.position.y = 6.5;
      beacon.visible = false;
      group.add(beacon);

      scene.add(group);
      return { item, group, board, boardCanvas: stationCanvas, boardTex: stationTex, ring, ringMat, beacon, beaconMat, y, lastUnlocked: null, lastNext: null };
    });

    const redrawStation = (st: ScaleStationEntry, day: boolean, unlocked: boolean, isNext: boolean) => {
      const ctx = st.boardCanvas.getContext('2d')!;
      paintScaleStation(ctx, st.item, unlocked, day);
      st.boardTex.needsUpdate = true;
      st.lastUnlocked = unlocked;
      st.lastNext = isNext;
    };

    // رسم اولیه ایستگاه‌ها
    stations.forEach((st) => {
      const xpNow = liveRef.current.user.xp || 0;
      redrawStation(st, liveRef.current.day, xpNow >= st.item.xp, false);
    });

    // پس از لود فونت وب، ایستگاه‌ها هم با وزیرمتن دوباره رسم می‌شوند
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (disposed) return;
        stations.forEach((st) => {
          const xpNow = liveRef.current.user.xp || 0;
          redrawStation(st, liveRef.current.day, xpNow >= st.item.xp, st.lastNext === true);
        });
      });
    }

    /* --- اعمال تم روز / شب --- */
    let themeApplied = liveRef.current.day;
    const applyTheme = (day: boolean) => {
      const T = day ? THEME.day : THEME.night;
      (scene.fog as THREE.Fog).color.set(T.fog);
      renderer.setClearColor(T.fog);
      domeMat.uniforms.topC.value.set(T.skyTop);
      domeMat.uniforms.botC.value.set(T.skyHor);
      domeMat.uniforms.glowC.value.set(T.glowC);
      domeMat.uniforms.glowI.value = T.glowI;
      domeMat.uniforms.fogC.value.set(T.fog);
      hemi.color.set(T.hemiSky);
      hemi.groundColor.set(T.hemiGnd);
      hemi.intensity = T.hemiI;
      dir.color.set(T.dirColor);
      dir.intensity = T.dirI;
      dir.position.set(-60, 90, -120);
      groundMat.color.set(T.ground);
      shoulderMat.color.set(T.shoulder);
      roadMat.color.set(T.road);
      poleMat.color.set(T.postPole);
      mountNearMat.color.set(T.mountNear);
      mountFarMat.color.set(T.mountFar);
      paintRoad(roadCtx, day);
      roadTex.needsUpdate = true;
      capMat.emissiveIntensity = day ? 0 : 1.1;
      glowMat.opacity = day ? 0 : 0.12;
      glows.visible = !day;
      headlight.intensity = day ? 0 : 55;
      sun.visible = day;
      moon.visible = !day;
      stars.visible = !day;
      starMat.opacity = day ? 0 : 0.9;
      cloudGroup.visible = day;
      cloudMat.opacity = day ? 0.8 : 0;
      ffGroup.visible = !day;
      horizonBeaconMat.opacity = T.beacon;
      signs.forEach((s) => redrawSign(s, day));
      stations.forEach((st) => redrawStation(st, day, st.lastUnlocked === true, st.lastNext === true));
    };

    /* --- اندازه --- */
    const updateSize = () => {
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(updateSize);
    ro.observe(mount);

    /* --- توقف رندر وقتی کارت دیده نمی‌شود --- */
    let visible = true;
    const io = new IntersectionObserver((es) => { visible = es[0]?.isIntersecting ?? true; });
    io.observe(mount);

    /* --- حلقه انیمیشن --- */
    let lastMs = performance.now();
    let elapsed = 0;
    let baseD = -1;
    const camPos = new THREE.Vector3();
    const lookPos = new THREE.Vector3();
    const fwd = new THREE.Vector3();

    const progressTargetD = (): number => {
      const { ordered: ord, user: u } = liveRef.current;
      let maxE = -1;
      let nextIdx = -1;
      ord.forEach((b, i) => { if (b.isEarned) maxE = i; });
      for (let i = maxE + 1; i < ord.length; i++) {
        if (!ord[i].isEarned) { nextIdx = i; break; }
      }
      const partial = nextIdx >= 0 ? partialFor(ord[nextIdx], u) : 0;
      const step = Math.min(SIGN_STEP, (ROAD_LEN - SIGN_D0 - 120) / Math.max(1, ord.length - 1));
      // دوربین کمی بعد از آخرین نشان کسب‌شده؛ با پیشرفت جزئی جلو می‌رود
      // و دقیقاً هنگام کسب نشان بعدی به تابلوی آن می‌رسد
      const base = SIGN_D0 + maxE * step + CAR_PASS;
      if (nextIdx < 0) return base;
      const headStart = maxE < 0 ? (CAR_D0 - CAR_PASS) : 0; // کاربر تازه‌کار کمی عقب‌تر شروع می‌کند
      return base + partial * (step - CAR_PASS + headStart);
    };

    const nextBadgeId = (): string | null => {
      const ord = liveRef.current.ordered;
      for (let i = 0; i < ord.length; i++) {
        if (!ord[i].isEarned) return ord[i].id;
      }
      return null;
    };

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const nowMs = performance.now();
      const dt = Math.min(0.05, (nowMs - lastMs) / 1000);
      lastMs = nowMs;
      elapsed += dt;

      // تم
      if (liveRef.current.day !== themeApplied) {
        themeApplied = liveRef.current.day;
        applyTheme(themeApplied);
      }

      // پیشروی دوربین: پایه (با تغییر پیشرفت نرم جلو می‌رود) + رانش آرام
      const targetD = progressTargetD();
      if (baseD < 0) baseD = Math.max(CAR_D0 + 2, targetD - 70); // ورود اول‌شخص به صحنه
      baseD += (targetD - baseD) * Math.min(1, dt * 1.15);
      const drift = reduced ? 0 : 6.5 * Math.sin(elapsed * 0.45);
      const D = Math.max(2, Math.min(ROAD_LEN - 6, baseD + drift));

      const u = D / ROAD_LEN;
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u);
      const n = new THREE.Vector3(-t.z, 0, t.x).normalize();
      const sway = reduced ? 0 : 0.14 * Math.sin(elapsed * 0.8);
      const bob = reduced ? 0 : 0.045 * Math.sin(elapsed * 2.3) + 0.03 * Math.sin(elapsed * 1.3);
      const lat = 1.5 + sway; // سمت راست مسیر (رانندگی راست)

      camPos.copy(p).addScaledVector(n, lat);
      camPos.y = 1.62 + bob;
      camera.position.copy(camPos);

      const D2 = Math.min(ROAD_LEN - 2, D + 16);
      const p2 = curve.getPointAt(D2 / ROAD_LEN);
      lookPos.copy(p2).addScaledVector(n, lat * 0.5);
      lookPos.y = 1.28;
      camera.lookAt(lookPos);

      // چراغ جلو همراه دوربین
      fwd.copy(t).normalize();
      headlight.position.copy(camPos).addScaledVector(fwd, 7);
      headlight.position.y = 1.15;

      // هاله‌ی طلایی افق جلوِ مسیر
      horizonBeacon.position.copy(camPos).addScaledVector(fwd, 150);
      horizonBeacon.position.y = 8;
      const T0 = themeApplied ? THEME.day : THEME.night;
      horizonBeaconMat.opacity = T0.beacon * (0.8 + 0.2 * Math.sin(elapsed * 0.8));

      // شن‌های طلایی شناور (شب)
      ffGroup.position.set(camPos.x, 0, camPos.z);
      ffGroup.rotation.y = elapsed * 0.02;
      ffMat.opacity = reduced
        ? T0.firefly * 0.7
        : T0.firefly * (0.65 + 0.35 * Math.sin(elapsed * 1.4));

      // چرخش خیلی آرام ابرها (روز)
      if (themeApplied) cloudGroup.rotation.y = elapsed * 0.004;

      // آسمان همراه دوربین
      skyGroup.position.set(camPos.x, 0, camPos.z);

      // تابلوها رو به دوربین + حلقه و ستون نور نشان بعدی تپنده
      const nextId = nextBadgeId();
      for (let si = 0; si < signs.length; si++) {
        const s = signs[si];
        s.board.lookAt(camPos.x, s.y, camPos.z);
        const isNext = nextId !== null && s.badge.id === nextId;
        s.beacon.visible = isNext;
        if (isNext) {
          const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3.1);
          s.ring.scale.setScalar(1 + 0.22 * pulse);
          s.ringMat.opacity = 0.3 + 0.3 * pulse;
          s.ringMat.color.set('#B7A6F6');
          s.beaconMat.opacity = 0.1 + 0.08 * pulse;
        } else if (s.badge.isEarned) {
          // تپش ملایم طلایی برای نشان‌های کسب‌شده
          const soft = 0.5 + 0.5 * Math.sin(elapsed * 1.5 + si * 0.8);
          s.ring.scale.setScalar(1);
          s.ringMat.opacity = 0.2 + 0.12 * soft;
          s.ringMat.color.set('#B7A6F6');
        } else {
          s.ring.scale.setScalar(1);
          s.ringMat.opacity = 0.12;
          s.ringMat.color.set('#6B6B74');
        }
      }

      // ایستگاه‌های ترازو: رو به دوربین + تپش حلقه/ستون نور برای قفل بعدی
      const xpNow = liveRef.current.user.xp || 0;
      const nextScaleId = nextUnlock(xpNow)?.id ?? null;
      for (let si = 0; si < stations.length; si++) {
        const st = stations[si];
        st.board.lookAt(camPos.x, st.y, camPos.z);
        const unlocked = xpNow >= st.item.xp;
        const isNext = nextScaleId !== null && st.item.id === nextScaleId;
        if (unlocked !== st.lastUnlocked || isNext !== st.lastNext) {
          redrawStation(st, themeApplied, unlocked, isNext);
        }
        st.beacon.visible = isNext;
        if (isNext) {
          const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3.1);
          st.ring.scale.setScalar(1 + 0.22 * pulse);
          st.ringMat.opacity = 0.3 + 0.3 * pulse;
          st.ringMat.color.set('#B7A6F6');
          st.beaconMat.opacity = 0.1 + 0.08 * pulse;
        } else if (unlocked) {
          const soft = 0.5 + 0.5 * Math.sin(elapsed * 1.5 + si * 0.8);
          st.ring.scale.setScalar(1);
          st.ringMat.opacity = 0.18 + 0.1 * soft;
          st.ringMat.color.set('#B7A6F6');
        } else {
          st.ring.scale.setScalar(1);
          st.ringMat.opacity = 0.1;
          st.ringMat.color.set('#6B6B74');
        }
      }

      // چشمک ستاره‌ها
      if (!themeApplied) starMat.opacity = 0.72 + 0.22 * Math.sin(elapsed * 1.7);

      if (visible) {
        renderer.render(scene, camera);
        frameNo++;
        if (frameNo % 20 === 0) mount.dataset.camD = D.toFixed(1);
      }
    };

    applyTheme(themeApplied);
    updateSize();
    animate();

    /* --- پاک‌سازی --- */
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mat = (mesh as any).material;
        if (mat) {
          const m = Array.isArray(mat) ? mat : [mat];
          m.forEach((mm: any) => {
            if (mm.map) mm.map.dispose();
            if (mm.dispose) mm.dispose();
          });
        }
      });
      roadTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
    // این effect فقط یک‌بار پس از لود نشان‌ها اجرا می‌شود
  }, [badges === null]);

  /* --- اسکلت لودینگ هم‌سبک کارت --- */
  if (badges === null && !failed) {
    return (
      <div className="rounded-3xl overflow-hidden" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
        <div className="p-4 sm:p-5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-muted/60 animate-pulse shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-44 rounded bg-muted/60 animate-pulse" />
            <div className="h-2.5 w-24 rounded bg-muted/40 animate-pulse" />
          </div>
        </div>
        <div className="h-[330px] sm:h-[420px] bg-muted/30 animate-pulse" />
        <div className="p-4 sm:p-5">
          <div className="h-2 w-full rounded-full bg-muted/40 animate-pulse" />
        </div>
      </div>
    );
  }

  /* --- جایگزین سبک وقتی WebGL در دسترس نیست --- */
  if (failed) {
    return (
      <div className="rounded-3xl overflow-hidden" style={{ background: 'var(--card)', border: '1px solid var(--border-gold)', boxShadow: 'var(--shadow-md)' }}>
        <div className="p-6 sm:p-8 flex flex-col items-center justify-center text-center gap-3 min-h-[240px]">
          <p className="text-sm font-extrabold">نمایش سه‌بعدی جاده در دسترس نیست</p>
          <p className="text-[11px] text-foreground-muted max-w-[240px] leading-5">
            مرورگر شما از WebGL پشتیبانی نمی‌کند؛ جاده پیشرفت در مرورگر دیگری قابل مشاهده است.
          </p>
        </div>
      </div>
    );
  }

  /* --- کارت نهایی هم‌سبک طراحی سایت — v16: بدون هدر دستاوردها، صحنه فقط نمایشی --- */
  return (
    <div
      className="relative rounded-3xl overflow-hidden"
      style={{ background: 'var(--card)', border: '1px solid var(--border-gold)', boxShadow: 'var(--shadow-md)' }}
    >
      {/* صحنه سه‌بعدی — با وینیت محو در رنگ کارت */}
      <div className="relative select-none">
        <div ref={mountRef} className="h-[330px] sm:h-[420px]" aria-hidden />

        {/* محوشدن لبه‌ها در رنگ کارت */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-10"
          style={{ background: 'linear-gradient(180deg, var(--card) 0%, rgba(0,0,0,0) 100%)' }}
        />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-16"
          style={{ background: 'linear-gradient(0deg, var(--card) 6%, rgba(0,0,0,0) 100%)' }}
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{ boxShadow: isLight ? 'inset 0 0 90px rgba(24, 24, 27,0.16)' : 'inset 0 0 110px rgba(3,7,16,0.55)' }}
        />
      </div>

      {/* فوتر: نوار پیشرفت مسیر — هم‌سبک نوار XP کارنامه امتیازی */}
      {/* v17: برچسب «سطح بعد» در سمت چپ فوتر (درخواست کاربر) — سطح بعدی که کاربر به آن می‌رسد */}
      <div className="p-4 sm:p-5 pt-3.5 sm:pt-4 flex items-center gap-3" style={{ borderTop: '1px solid var(--border)' }}>
        <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-1000 relative"
            style={{ width: `${Math.max(2, journey.pct)}%`, background: 'var(--grad-xp)' }}
          >
            <div className="absolute inset-0 shimmer" />
          </div>
        </div>
        <span
          className="shrink-0 font-display text-sm sm:text-base font-extrabold tabular-nums leading-none"
          style={{ color: 'var(--gold-light)' }}
          title="سطح بعدی که به آن می‌رسی"
        >
          سطح {toFaDigits(user.level + 1)}
        </span>
      </div>
    </div>
  );
}
// خانواده فونت سایت (مودم) برای Canvas — نام واقعی next/font در زمان اجرا حل می‌شود
function canvasFontFamily(): string {
  try {
    const fam = getComputedStyle(document.body).fontFamily || '';
    const first = fam.split(',')[0].replace(/["']/g, '').trim();
    return first || 'Modam';
  } catch { return 'Modam'; }
}


