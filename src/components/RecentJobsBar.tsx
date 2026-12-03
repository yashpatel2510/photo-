import React from 'react';
import { BookmarkPlus, History, Trash2 } from 'lucide-react';
import type { RecentSavedJob } from '../types';

interface RecentJobsBarProps {
  jobs: RecentSavedJob[];
  canSaveCurrent: boolean;
  onSaveCurrentJob: () => void;
  onLoadJob: (job: RecentSavedJob) => void;
  onDeleteJob: (id: string) => void;
}

/**
 * Local IndexedDB-backed re-print history strip inside Photo Maker.
 */
export const RecentJobsBar: React.FC<RecentJobsBarProps> = ({
  jobs,
  canSaveCurrent,
  onSaveCurrentJob,
  onLoadJob,
  onDeleteJob,
}) => {
  if (!canSaveCurrent && jobs.length === 0) return null;

  return (
    <div className="space-y-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
          <History className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
          Saved Re-Print History ({jobs.length})
        </span>
        {canSaveCurrent && (
          <button
            type="button"
            onClick={onSaveCurrentJob}
            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-800 px-2 py-1 text-[11px] font-semibold text-[#2563EB] dark:text-blue-300 hover:bg-blue-50"
          >
            <BookmarkPlus className="h-3 w-3" aria-hidden="true" />
            Save for Re-Print
          </button>
        )}
      </div>

      {jobs.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {jobs.map((job) => (
            <div
              key={job.id}
              className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 p-1 pr-1.5"
            >
              <button
                type="button"
                onClick={() => onLoadJob(job)}
                title={`Load ${job.label} (${job.widthMm}×${job.heightMm} mm)`}
                className="flex min-w-0 items-center gap-1.5 text-left hover:text-[#2563EB]"
              >
                <img
                  src={job.dataUrl}
                  alt={job.label}
                  className="h-7 w-6 shrink-0 rounded border object-cover"
                />
                <span className="min-w-0">
                  <span className="block max-w-[115px] truncate text-[10px] font-semibold">
                    {job.label}
                  </span>
                  <span className="block text-[9px] text-slate-500">
                    {job.widthMm}×{job.heightMm}mm{job.jobCode ? ` · #${job.jobCode}` : ''}
                  </span>
                </span>
              </button>
              <button
                type="button"
                aria-label={`Delete saved job ${job.label}`}
                onClick={() => onDeleteJob(job.id)}
                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/30"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
