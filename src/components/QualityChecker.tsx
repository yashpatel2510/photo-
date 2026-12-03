import React from 'react';
import { AlertTriangle, CheckCircle2, Eye, XCircle } from 'lucide-react';
import type { QualityCheckItem, QualityCheckStatus } from '../types';

interface QualityCheckerProps {
  checks: QualityCheckItem[];
  labels: Record<QualityCheckStatus, string>;
  title: string;
}

export const QualityChecker: React.FC<QualityCheckerProps> = ({
  checks,
  labels,
  title,
}) => {
  if (checks.length === 0) return null;

  const badgeStyle = (status: QualityCheckStatus) => {
    switch (status) {
      case 'passed':
        return {
          cls: 'bg-emerald-50 text-[#16A34A] border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-900',
          icon: <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
        };
      case 'warning':
        return {
          cls: 'bg-amber-50 text-[#B45309] dark:text-[#F59E0B] border-amber-200 dark:bg-amber-950/40 dark:border-amber-900',
          icon: <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
        };
      case 'failed':
        return {
          cls: 'bg-red-50 text-[#DC2626] dark:text-red-400 border-red-200 dark:bg-red-950/40 dark:border-red-900',
          icon: <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
        };
      case 'manual-review':
        return {
          cls: 'bg-slate-100 text-slate-700 dark:text-slate-300 border-slate-200 dark:bg-slate-800 dark:border-slate-700',
          icon: <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
        };
    }
  };

  return (
    <section aria-label={title} className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          {title}
        </h3>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          Advisory only
        </span>
      </div>

      <ul className="space-y-1.5">
        {checks.map((item) => {
          const style = badgeStyle(item.status);
          return (
            <li
              key={item.id}
              className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                  {item.title}
                </p>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${style.cls}`}
                >
                  {style.icon}
                  {labels[item.status]}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                {item.detail}
              </p>
              {item.actionHint && (
                <p className="mt-1 text-[11px] font-medium text-[#2563EB] dark:text-blue-400">
                  Tip: {item.actionHint}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};
