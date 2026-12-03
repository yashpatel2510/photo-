import React, { useRef } from 'react';
import { Crop, Trash2, Upload, UserPlus, Users } from 'lucide-react';
import type { SheetPersonEntry } from '../types';

interface MultiPersonPanelProps {
  extraPeople: SheetPersonEntry[];
  totalSheetSlots: number;
  activePhotoUrl: string | null;
  isBusy?: boolean;
  onUploadExtraPeople: (files: FileList | File[]) => void;
  onSaveCurrentAsPerson: () => void;
  onSwapPersonIntoEditor: (id: string) => void;
  onRenamePerson: (id: string, nextLabel: string) => void;
  onUpdatePersonCopies: (id: string, delta: number) => void;
  onSplitEvenly: () => void;
  onRemovePerson: (id: string) => void;
}

/**
 * Compact multi-person mixer allowing 2–4 people directly on a single Photo Maker sheet.
 */
export const MultiPersonPanel: React.FC<MultiPersonPanelProps> = ({
  extraPeople,
  totalSheetSlots,
  activePhotoUrl,
  isBusy = false,
  onUploadExtraPeople,
  onSaveCurrentAsPerson,
  onSwapPersonIntoEditor,
  onRenamePerson,
  onUpdatePersonCopies,
  onSplitEvenly,
  onRemovePerson,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const extraCopiesUsed = extraPeople.reduce((sum, p) => sum + p.copies, 0);
  const activePersonCopies = Math.max(0, totalSheetSlots - extraCopiesUsed);
  const maxMore = Math.max(0, 3 - extraPeople.length);

  return (
    <div className="space-y-2 rounded-xl border border-blue-200/80 dark:border-blue-900/50 bg-blue-50/40 dark:bg-slate-800/50 p-2.5 text-xs">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/bmp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.bmp,.heic,.heif"
        aria-label="Upload photos for Person 2, 3, or 4 on this sheet"
        className="sr-only"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onUploadExtraPeople(e.target.files);
          }
          e.target.value = '';
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 font-semibold text-[#0F172A] dark:text-slate-100">
          <Users className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
          <span>2–4 People on 1 A4 / Sheet</span>
        </div>
        {extraPeople.length > 0 && (
          <button
            type="button"
            onClick={onSplitEvenly}
            className="rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-[#2563EB] hover:bg-slate-100"
          >
            Split Evenly
          </button>
        )}
      </div>

      {/* Primary Action Strip: Upload Another Person OR Save Current Crop */}
      <div className="flex flex-wrap items-center gap-1.5">
        {maxMore > 0 && (
          <button
            type="button"
            disabled={isBusy || totalSheetSlots < 2}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex flex-1 min-w-[140px] items-center justify-center gap-1 rounded-lg bg-[#2563EB] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700 disabled:opacity-45"
          >
            <Upload className="h-3 w-3 shrink-0" aria-hidden="true" />
            {isBusy
              ? 'Adding…'
              : `+ Add Person ${extraPeople.length + 2} (Browse)`}
          </button>
        )}
        {maxMore > 0 && activePhotoUrl && (
          <button
            type="button"
            disabled={isBusy || totalSheetSlots < 2}
            onClick={onSaveCurrentAsPerson}
            title="Duplicate or lock current cropped photo as next person"
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-800 px-2 py-1.5 text-[11px] font-semibold text-[#2563EB] dark:text-blue-300 hover:bg-blue-50 disabled:opacity-45"
          >
            <UserPlus className="h-3 w-3 shrink-0" aria-hidden="true" />
            Save Crop
          </button>
        )}
      </div>

      {extraPeople.length === 0 ? (
        <p className="text-[10px] leading-snug text-slate-600 dark:text-slate-400">
          Put 2 or 3 different people on one A4 page: click{' '}
          <strong>+ Add Person 2</strong> to pick their photos (select multiple at once!), and copies split evenly automatically.
        </p>
      ) : (
        <div className="space-y-1.5">
          {/* Active Editor Person 1 */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 dark:border-blue-900/50 bg-white dark:bg-slate-900/80 px-2 py-1 text-[11px]">
            <div className="flex items-center gap-2 min-w-0">
              {activePhotoUrl ? (
                <img
                  src={activePhotoUrl}
                  alt="Person 1 (Active Editor)"
                  className="h-7 w-6 shrink-0 rounded border object-cover"
                />
              ) : (
                <span className="flex h-7 w-6 shrink-0 items-center justify-center rounded border border-dashed border-slate-300 text-[9px] text-slate-400">
                  P1
                </span>
              )}
              <span className="truncate font-semibold text-[#0F172A] dark:text-slate-100">
                Person 1 (In Cropper)
              </span>
            </div>
            <span className="font-mono font-semibold text-[#2563EB] dark:text-blue-300">
              {activePersonCopies} copies
            </span>
          </div>

          {/* Saved Extra People */}
          {extraPeople.map((person) => (
            <div
              key={person.id}
              className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1"
            >
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                <img
                  src={person.dataUrl}
                  alt={person.label}
                  className="h-7 w-6 shrink-0 rounded border object-cover"
                />
                <input
                  type="text"
                  aria-label={`Label for ${person.label}`}
                  maxLength={24}
                  value={person.label}
                  onChange={(e) => onRenamePerson(person.id, e.target.value)}
                  className="min-w-0 w-24 flex-1 rounded border border-transparent hover:border-slate-200 focus:border-[#2563EB] bg-transparent px-1 py-0.5 text-[11px] font-semibold outline-none"
                />
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {activePhotoUrl && (
                  <button
                    type="button"
                    title="Swap into Photo Editor to fine-tune crop"
                    aria-label={`Edit crop for ${person.label}`}
                    onClick={() => onSwapPersonIntoEditor(person.id)}
                    className="rounded p-1 text-[#2563EB] hover:bg-blue-50 dark:hover:bg-blue-950/30"
                  >
                    <Crop className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  aria-label={`Decrease copies for ${person.label}`}
                  disabled={person.copies <= 1}
                  onClick={() => onUpdatePersonCopies(person.id, -1)}
                  className="h-6 w-6 rounded border border-[#E2E8F0] dark:border-slate-600 text-xs font-bold disabled:opacity-40"
                >
                  −
                </button>
                <span className="w-6 text-center font-mono text-[11px] font-semibold">
                  {person.copies}
                </span>
                <button
                  type="button"
                  aria-label={`Increase copies for ${person.label}`}
                  disabled={activePersonCopies <= 0}
                  onClick={() => onUpdatePersonCopies(person.id, 1)}
                  className="h-6 w-6 rounded border border-[#E2E8F0] dark:border-slate-600 text-xs font-bold disabled:opacity-40"
                >
                  +
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${person.label}`}
                  onClick={() => onRemovePerson(person.id)}
                  className="rounded p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
