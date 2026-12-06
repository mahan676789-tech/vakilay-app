'use client';
import { Pencil, Trash2, X } from 'lucide-react';

import { useState, ReactNode } from 'react';

interface Column<T> {
  key: string;
  label: string;
  render?: (item: T) => ReactNode;
  sortable?: boolean;
}

interface CrudTableProps<T> {
  items: T[];
  columns: Column<T>[];
  loading?: boolean;
  onEdit?: (item: T) => void;
  onDelete?: (item: T) => void;
  onRowClick?: (item: T) => void;
  emptyMessage?: string;
}

export function CrudTable<T extends { id: string }>({
  items, columns, loading, onEdit, onDelete, onRowClick, emptyMessage,
}: CrudTableProps<T>) {
  if (loading) {
    return (
      <div className="admin-table-wrap">
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--admin-muted)' }}>
          در حال بارگذاری...
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="admin-table-wrap">
        <div className="admin-empty">
          {emptyMessage || 'هیچ موردی یافت نشد'}
        </div>
      </div>
    );
  }

  return (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead>
          <tr>
            {columns.map(c => (
              <th key={c.key}>{c.label}</th>
            ))}
            {(onEdit || onDelete) && <th style={{ width: '100px' }}>عملیات</th>}
          </tr>
        </thead>
        <tbody>
          {items.map(item => (
            <tr
              key={item.id}
              onClick={() => onRowClick?.(item)}
              style={{ cursor: onRowClick ? 'pointer' : 'default' }}
            >
              {columns.map(c => (
                <td key={c.key}>
                  {c.render ? c.render(item) : String((item as any)[c.key] ?? '—')}
                </td>
              ))}
              {(onEdit || onDelete) && (
                <td>
                  <div style={{ display: 'flex', gap: '0.25rem' }}>
                    {onEdit && (
                      <button
                        className="admin-btn-icon"
                        onClick={(e) => { e.stopPropagation(); onEdit(item); }}
                        title="ویرایش"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    )}
                    {onDelete && (
                      <button
                        className="admin-btn-icon"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (confirm('از حذف این مورد مطمئن هستید؟')) onDelete(item);
                        }}
                        title="حذف"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Pagination component
export function Pagination({
  page, pageSize, total, onPageChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  const totalPages = Math.ceil(total / pageSize);
  if (totalPages <= 1) return null;

  const toFa = (n: number) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[parseInt(d, 10)]);

  return (
    <div className="admin-pagination">
      <div>
        نمایش {toFa((page - 1) * pageSize + 1)} تا {toFa(Math.min(page * pageSize, total))} از {toFa(total)} مورد
      </div>
      <div className="admin-pagination-buttons">
        <button
          className="admin-btn admin-btn-sm admin-btn-secondary"
          disabled={page === 1}
          onClick={() => onPageChange(page - 1)}
        >
          قبلی
        </button>
        <span style={{ padding: '0 0.5rem', fontSize: '13px' }}>
          {toFa(page)} / {toFa(totalPages)}
        </span>
        <button
          className="admin-btn admin-btn-sm admin-btn-secondary"
          disabled={page === totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          بعدی
        </button>
      </div>
    </div>
  );
}

// Modal component
export function Modal({
  open, onClose, title, children, footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <div className="admin-modal-title">{title}</div>
          <button className="admin-btn-icon" onClick={onClose}><X className="w-4 h-4" /></button>
        </div>
        <div className="admin-modal-body">
          {children}
        </div>
        {footer && (
          <div className="admin-modal-footer">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

// Search + filter bar
export function SearchBar({
  value, onChange, placeholder, children,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  children?: ReactNode;
}) {
  return (
    <div className="admin-search">
      <input
        type="text"
        className="admin-input admin-search-input"
        placeholder={placeholder || 'جستجو...'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {children}
    </div>
  );
}

// Form field
export function Field({
  label, children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="admin-field">
      <label className="admin-label">{label}</label>
      {children}
    </div>
  );
}

const toFa = (n: number) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[parseInt(d, 10)]);
