"use client";

/**
 * محافظت محتوای وکیلای
 * جلوگیری از کپی متن‌های وبسایت (به‌خصوص درس‌نامه‌ها) با:
 *  - مسدود کردن رویدادهای copy / cut / contextmenu / selectstart / dragstart
 *  - مسدود کردن کلیدهای ترکیبی Ctrl+C / X / A / S / U / P و میان‌برهای DevTools
 *  - CSS سراسری (user-select:none) + مسدود کردن چاپ (print)
 * توجه: برای فیلدهای ورودی (جستجو، OTP، ساخت محتوا) انتخاب و تایپ آزاد می‌ماند.
 */

import { useEffect, useRef } from "react";
import { toast } from "sonner";

const EDITABLE_SELECTOR =
  "input, textarea, select, [contenteditable='true'], [contenteditable='']";

const TOAST_TITLE = "کپی کردن محتوای وکیلای مجاز نیست";
const TOAST_DESC = "این محتوا به‌صورت اختصاصی برای استفاده شخصی کاربران تهیه شده است";

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return target.closest(EDITABLE_SELECTOR) !== null;
}

export function CopyProtection() {
  const lastToastRef = useRef(0);

  useEffect(() => {
    const notify = () => {
      const now = Date.now();
      if (now - lastToastRef.current < 2000) return;
      lastToastRef.current = now;
      toast.warning(TOAST_TITLE, { description: TOAST_DESC, duration: 2600 });
    };

    const onCopy = (e: ClipboardEvent) => {
      if (isEditable(e.target)) return;
      e.preventDefault();
      notify();
    };

    const onCut = (e: ClipboardEvent) => {
      if (isEditable(e.target)) return;
      e.preventDefault();
      notify();
    };

    const onContextMenu = (e: MouseEvent) => {
      if (isEditable(e.target)) return;
      e.preventDefault();
    };

    const onSelectStart = (e: Event) => {
      if (isEditable(e.target)) return;
      e.preventDefault();
    };

    const onDragStart = (e: DragEvent) => {
      if (isEditable(e.target)) return;
      e.preventDefault();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditable(e.target)) return;
      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;

      // کپی/برش/انتخاب‌همه/ذخیره/سورس/چاپ
      if (mod && !e.altKey && ["c", "x", "a", "s", "u", "p"].includes(key)) {
        e.preventDefault();
        if (key === "c" || key === "x") notify();
        return;
      }
      // میان‌برهای ابزار توسعه‌دهنده
      if (e.key === "F12") {
        e.preventDefault();
        return;
      }
      if (mod && e.shiftKey && ["i", "j", "c", "k"].includes(key)) {
        e.preventDefault();
      }
    };

    document.addEventListener("copy", onCopy);
    document.addEventListener("cut", onCut);
    document.addEventListener("contextmenu", onContextMenu);
    document.addEventListener("selectstart", onSelectStart);
    document.addEventListener("dragstart", onDragStart);
    document.addEventListener("keydown", onKeyDown, true);

    return () => {
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("cut", onCut);
      document.removeEventListener("contextmenu", onContextMenu);
      document.removeEventListener("selectstart", onSelectStart);
      document.removeEventListener("dragstart", onDragStart);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, []);

  return null;
}
