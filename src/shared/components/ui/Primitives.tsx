import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
} from 'react';
import { useEffect, useRef } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger';
}

export function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`uf-btn uf-btn-${variant} ${className}`.trim()}
      {...props}
    />
  );
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export function Input({ label, id, error, className = '', ...props }: InputProps) {
  const inputId = id ?? `field-${label.toLowerCase().replace(/\s+/g, '-')}`;
  return (
    <div className="uf-field">
      <label className="uf-label" htmlFor={inputId}>
        {label}
      </label>
      <input id={inputId} className={`uf-input ${className}`.trim()} {...props} />
      {error && (
        <span role="alert" style={{ color: 'var(--uf-danger)', fontSize: 12 }}>
          {error}
        </span>
      )}
    </div>
  );
}

export function Card({
  title,
  subtitle,
  actions,
  children,
}: {
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="uf-card">
      {(title || actions) && (
        <header
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 12,
            marginBottom: 14,
          }}
        >
          <div>
            {title && <h2 style={{ margin: 0, fontSize: 16 }}>{title}</h2>}
            {subtitle && (
              <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--uf-text-muted)' }}>
                {subtitle}
              </p>
            )}
          </div>
          {actions}
        </header>
      )}
      {children}
    </section>
  );
}

export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger';
  children: ReactNode;
}) {
  return <span className={`uf-badge uf-badge-${tone}`}>{children}</span>;
}

export function PageHeader({
  title,
  description,
  badge,
  actions,
}: {
  title: string;
  description: string;
  badge?: string;
  actions?: ReactNode;
}) {
  return (
    <header
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 16,
      }}
    >
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <h1 style={{ margin: 0, fontSize: 22, letterSpacing: '-0.02em' }}>{title}</h1>
          {badge && <Badge tone="primary">{badge}</Badge>}
        </div>
        <p style={{ margin: '4px 0 0', color: 'var(--uf-text-muted)', fontSize: 14 }}>
          {description}
        </p>
      </div>
      {actions}
    </header>
  );
}

export function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="uf-card" style={{ padding: 16 }}>
      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--uf-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
        {label}
      </div>
      <div className="uf-tabular" style={{ fontSize: 26, fontWeight: 700, marginTop: 6 }}>
        {value}
      </div>
      {hint && (
        <div style={{ fontSize: 12, color: 'var(--uf-text-muted)', marginTop: 4 }}>{hint}</div>
      )}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="uf-dialog"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <h3 style={{ margin: 0, fontSize: 17 }}>{title}</h3>
        <Button variant="secondary" onClick={onClose} aria-label="Cerrar modal">
          Cerrar
        </Button>
      </div>
      {children}
    </dialog>
  );
}
