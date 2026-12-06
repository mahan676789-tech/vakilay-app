'use client';

import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Bold, Italic, Highlighter, Sparkles, Star, BookText, Gavel, FileText, Quote, List, ListOrdered } from 'lucide-react';
import { VakiloScaleIcon } from './vakilo-scale-icon';
import { toast } from 'sonner';

interface RichLessonEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export function RichLessonEditor({ value, onChange, placeholder }: RichLessonEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const insertTag = (open: string, close: string, defaultText = '') => {
    const ta = textareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const selected = value.substring(start, end) || defaultText;
    const newValue = value.substring(0, start) + open + selected + close + value.substring(end);
    onChange(newValue);
    setTimeout(() => {
      ta.focus();
      ta.selectionStart = start + open.length;
      ta.selectionEnd = start + open.length + selected.length;
    }, 0);
  };

  const insertLine = (prefix: string) => {
    const ta = textareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const newValue = value.substring(0, lineStart) + prefix + value.substring(lineStart);
    onChange(newValue);
    setTimeout(() => { ta.focus(); ta.selectionStart = ta.selectionEnd = start + prefix.length; }, 0);
  };

  const insertIcon = (icon: string) => {
    const ta = textareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const newValue = value.substring(0, start) + ` :${icon}: ` + value.substring(start);
    onChange(newValue);
    setTimeout(() => { ta.focus(); ta.selectionStart = ta.selectionEnd = start + icon.length + 5; }, 0);
  };

  const tools = [
    { icon: Bold, label: 'پررنگ', action: () => insertTag('**', '**', 'متن پررنگ') },
    { icon: Italic, label: 'کج', action: () => insertTag('*', '*', 'متن کج') },
    { icon: Sparkles, label: 'درخشش', action: () => insertTag(':::', ':::', 'متن درخشان') },
    { icon: Highlighter, label: 'هایلایت', action: () => insertTag('==', '==', 'متن هایلایت شده') },
    { icon: Star, label: 'طلایی', action: () => insertTag('{{', '}}', 'متن طلایی') },
    { icon: Quote, label: 'نقل قول', action: () => insertLine('> ') },
    { icon: List, label: 'لیست', action: () => insertLine('- ') },
    { icon: ListOrdered, label: 'لیست شماره‌دار', action: () => insertLine('1. ') },
  ];

  const icons = [
    { icon: VakiloScaleIcon, label: 'ترازو', code: 'scale' },
    { icon: Gavel, label: 'چکش', code: 'gavel' },
    { icon: BookText, label: 'کتاب', code: 'book' },
    { icon: FileText, label: 'سند', code: 'document' },
  ];

  return (
    <div className="border border-border rounded-xl overflow-hidden bg-card">
      {/* Toolbar */}
      <div className="border-b border-border p-2 flex items-center gap-1 flex-wrap bg-muted/30">
        {tools.map((t, i) => {
          const Icon = t.icon;
          return (
            <button
              key={i}
              onClick={t.action}
              title={t.label}
              className="w-8 h-8 rounded-lg hover:bg-[var(--gold)]/10 hover:text-[var(--gold)] flex items-center justify-center transition-colors text-muted-foreground"
            >
              <Icon className="w-4 h-4" />
            </button>
          );
        })}
        <div className="w-px h-6 bg-border mx-1" />
        {icons.map((ic, i) => {
          const Icon = ic.icon;
          return (
            <button
              key={i}
              onClick={() => insertIcon(ic.code)}
              title={ic.label}
              className="w-8 h-8 rounded-lg hover:bg-[var(--gold)]/10 hover:text-[var(--gold)] flex items-center justify-center transition-colors text-muted-foreground"
            >
              <Icon className="w-4 h-4" />
            </button>
          );
        })}
      </div>

      {/* Textarea */}
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder || 'محتوای درس‌نامه را اینجا بنویس...'}
        rows={12}
        className="w-full p-4 text-sm bg-background border-0 outline-none resize-y leading-7"
        dir="rtl"
      />

      {/* Help bar */}
      <div className="border-t border-border p-2 text-[10px] text-muted-foreground bg-muted/20">
        دستورات: **پررنگ** *کج* ==هایلایت== {"{{طلایی}}"} :::درخشان::: :scale: :gavel: :book:
      </div>
    </div>
  );
}

/**
 * Parse rich markdown into HTML for rendering
 */
export function renderRichContent(content: string): string {
  let html = content;

  // Gold text {{text}}
  html = html.replace(/\{\{(.+?)\}\}/g, '<span style="color: var(--gold); font-weight: bold;">$1</span>');

  // Glow text :::text:::
  html = html.replace(/:::(.+?):::/g, '<span style="text-shadow: 0 0 10px rgba(183,166,246,0.6); color: var(--gold-light);">$1</span>');

  // Highlight ==text==
  html = html.replace(/==(.+?)==/g, '<mark style="background: rgba(183,166,246,0.20); padding: 2px 4px; border-radius: 3px;">$1</mark>');

  // Icons :scale: :gavel: :book: :document: — rendered as inline SVG icons (no emojis)
  html = html.replace(/:(\w+):/g, (_, code) => `<span class="lek-icon lek-${code}" aria-hidden="true"></span>`);

  // Bold **text**
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

  // Italic *text*
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');

  // Blockquote
  html = html.replace(/^> (.+)$/gm, '<blockquote style="border-right: 3px solid var(--gold); padding-right: 12px; margin: 8px 0; color: var(--foreground-muted);">$1</blockquote>');

  // List items
  html = html.replace(/^- (.+)$/gm, '<li>$1</li>');
  html = html.replace(/(<li>.*<\/li>\n?)+/g, '<ul>$&</ul>');

  // Numbered list
  html = html.replace(/^\d+\. (.+)$/gm, '<li>$1</li>');

  // Headings
  html = html.replace(/^### (.+)$/gm, '<h3 style="color: var(--gold); margin: 12px 0 6px;">$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2 style="color: var(--gold); margin: 16px 0 8px;">$1</h2>');
  html = html.replace(/^# (.+)$/gm, '<h1 style="color: var(--gold); margin: 20px 0 10px;">$1</h1>');

  // Paragraphs
  html = html.split('\n\n').map(p => {
    if (p.startsWith('<')) return p;
    return `<p style="margin: 8px 0; line-height: 1.8;">${p.replace(/\n/g, '<br>')}</p>`;
  }).join('\n');

  return html;
}
