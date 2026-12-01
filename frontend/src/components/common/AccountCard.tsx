'use client';

import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

export interface AccountCardProps {
  id: string;
  icon?: LucideIcon;
  eyebrow: string;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}

export function AccountCard({
  id,
  icon: Icon,
  eyebrow,
  title,
  action,
  children,
}: AccountCardProps) {
  return (
    <section
      id={id}
      className="rounded-2xl border border-[var(--border,#E2D5B8)] bg-[var(--bg-surface,#FAF6EA)] p-6 shadow-sm transition hover:shadow-md sm:p-8"
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border,#E2D5B8)]/60 pb-4">
        <div className="flex items-center gap-3">
          {Icon && (
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-[#F5EEDC] to-[#EAE0CB] border border-[var(--border,#E2D5B8)] text-[var(--primary,#7A1F24)] shadow-xs">
              <Icon size={20} />
            </div>
          )}
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--gold,#B8893F)]">
              {eyebrow}
            </span>
            <h2 className="font-[family-name:var(--font-heading)] text-xl sm:text-2xl font-bold text-[var(--text-body,#2D1A10)]">
              {title}
            </h2>
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
