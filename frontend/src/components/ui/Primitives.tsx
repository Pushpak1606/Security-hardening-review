import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/utils/format'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
}

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  type = 'button',
  ...props
}: ButtonProps) {
  const variants = {
    primary: 'bg-emerald-heritage text-ivory hover:bg-emerald-deep disabled:bg-emerald-heritage/50',
    secondary: 'bg-gold-antique text-white hover:bg-[#9b7638] disabled:bg-gold-antique/50',
    outline: 'border border-emerald-heritage text-emerald-heritage hover:bg-emerald-tint bg-transparent',
    ghost: 'text-charcoal hover:bg-ivory-surface bg-transparent',
    danger: 'bg-[#8B2635] text-white hover:bg-[#701d29] disabled:bg-[#8B2635]/50',
  }
  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2.5 text-sm',
    lg: 'px-6 py-3 text-sm tracking-wide',
  }
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-antique focus-visible:ring-offset-2 disabled:cursor-not-allowed',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  )
}

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode
  tone?: 'emerald' | 'gold' | 'neutral' | 'danger' | 'info'
  className?: string
}) {
  const tones = {
    emerald: 'bg-emerald-tint text-emerald-heritage border-emerald-heritage/20',
    gold: 'bg-gold-tint text-[#7a5b24] border-gold-antique/30',
    neutral: 'bg-ivory-surface text-charcoal-muted border-ivory-border',
    danger: 'bg-[#FBECEE] text-[#8B2635] border-[#8B2635]/20',
    info: 'bg-[#EAF0F5] text-[#264B68] border-[#264B68]/20',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-sm border px-2.5 py-0.5 text-xs font-medium',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

export function StatusBadge({ status, label }: { status: string; label: string }) {
  const toneMap: Record<string, 'emerald' | 'gold' | 'neutral' | 'danger' | 'info'> = {
    CONFIRMED: 'emerald',
    CHECKED_IN: 'info',
    COMPLETED: 'neutral',
    PENDING: 'gold',
    CANCELLED: 'danger',
    PAY_AT_HOTEL: 'gold',
    DEMO_PAID: 'emerald',
    REFUND_PENDING: 'info',
    VOID: 'neutral',
    SUCCESS: 'emerald',
    FAILURE: 'danger',
    DENIED: 'danger',
  }
  return <Badge tone={toneMap[status] ?? 'neutral'}>{label}</Badge>
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('rounded-sm border border-ivory-border bg-white shadow-card', className)}>
      {children}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-sm bg-ivory-surface', className)} aria-hidden="true" />
}

export function Modal({
  open,
  title,
  onClose,
  children,
  size = 'md',
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  size?: 'md' | 'lg'
}) {
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className={cn(
          'max-h-[90vh] w-full overflow-y-auto rounded-sm border border-ivory-border bg-ivory p-6 shadow-heritage',
          size === 'lg' ? 'max-w-2xl' : 'max-w-lg',
        )}
      >
        <div className="mb-5 flex items-start justify-between gap-4 border-b border-ivory-border pb-3">
          <h2 id="modal-title" className="font-serif text-2xl font-semibold text-emerald-heritage">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-sm p-1 text-charcoal-muted hover:bg-ivory-surface hover:text-charcoal"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  loading = false,
}: {
  open: boolean
  title: string
  body: string
  confirmLabel: string
  cancelLabel: string
  onConfirm: () => void
  onCancel: () => void
  loading?: boolean
}) {
  return (
    <Modal open={open} title={title} onClose={onCancel}>
      <p className="mb-6 text-sm leading-relaxed text-charcoal-muted">{body}</p>
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="outline" onClick={onCancel} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button variant="danger" onClick={onConfirm} disabled={loading}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  )
}
