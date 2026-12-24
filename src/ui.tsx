import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, X } from 'lucide-react';

export function Logo({ compact = false }: { compact?: boolean }) {
  return <div className="brand"><div className="brand-mark" aria-hidden="true"><svg width="19" height="19" viewBox="0 0 24 24" fill="none"><path d="M5 19V5h15v3.5H9v2.7h8.5v3.4H9V19H5Z" fill="currentColor"/><path d="M18.5 5h1.5v1.5h-1.5z" fill="#D4B26A"/></svg></div>{!compact && <div className="brand-name">finora<span>.</span></div>}</div>;
}
export function Button({ children, variant = 'default', className = '', ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'default' | 'primary' | 'quiet' | 'danger' }) {
  return <button className={`button ${variant === 'primary' ? 'button-primary' : variant === 'quiet' ? 'button-quiet' : variant === 'danger' ? 'button-danger' : ''} ${className}`} {...props}>{children}</button>;
}
export function Modal({ open, onClose, title, description, children, className = '' }: { open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode; className?: string }) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    const handle = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = [...dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]')];
        if (!focusable.length) return;
        const first = focusable[0]; const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', handle);
    return () => { document.removeEventListener('keydown', handle); previous?.focus(); };
  }, [open, onClose]);
  if (!open) return null;
  return <div className="overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><div className={`dialog ${className}`} role="dialog" aria-modal="true" aria-labelledby="dialog-title" tabIndex={-1} ref={dialogRef}><div className="dialog-header"><div><h2 id="dialog-title">{title}</h2>{description && <p>{description}</p>}</div><button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={17} /></button></div>{children}</div></div>;
}
export type ToastItem = { id: number; message: string; actionLabel?: string; action?: () => void };
export function notify(message: string, actionLabel?: string, action?: () => void) { window.dispatchEvent(new CustomEvent('finora-toast', { detail: { message, actionLabel, action } })); }
export function ToastViewport() {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ message: string; actionLabel?: string; action?: () => void }>).detail;
      const id = Date.now() + Math.random();
      setItems((current) => [...current, { id, ...detail }]);
      window.setTimeout(() => setItems((current) => current.filter((item) => item.id !== id)), 3200);
    };
    window.addEventListener('finora-toast', handler);
    return () => window.removeEventListener('finora-toast', handler);
  }, []);
  return <div className="toast-stack" aria-live="polite">{items.map((item) => <div className="toast" key={item.id}><Check size={16} /><span style={{ flex: 1 }}>{item.message}</span>{item.actionLabel && <button className="button button-quiet" style={{ minHeight: 28, padding: '0 7px', color: 'var(--primary)' }} onClick={() => { item.action?.(); setItems((current) => current.filter((toast) => toast.id !== item.id)); }}>{item.actionLabel}</button>}</div>)}</div>;
}
