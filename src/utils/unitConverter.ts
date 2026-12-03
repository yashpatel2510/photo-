import type { Unit } from '../types';

export const MM_PER_INCH = 25.4;
export const MM_PER_CM = 10;

export function toMm(value: number, unit: Unit): number {
  if (!Number.isFinite(value)) return NaN;
  switch (unit) {
    case 'mm':
      return value;
    case 'cm':
      return value * MM_PER_CM;
    case 'in':
      return value * MM_PER_INCH;
  }
}

export function fromMm(mm: number, unit: Unit): number {
  if (!Number.isFinite(mm)) return NaN;
  switch (unit) {
    case 'mm':
      return mm;
    case 'cm':
      return mm / MM_PER_CM;
    case 'in':
      return mm / MM_PER_INCH;
  }
}

export function roundToDecimals(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) return NaN;
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function formatMeasurement(mm: number, unit: Unit): string {
  if (!Number.isFinite(mm)) return '—';
  const converted = fromMm(mm, unit);
  const decimals = unit === 'mm' ? 1 : 2;
  const formatted = Number(converted.toFixed(decimals)).toString();
  return `${formatted} ${unit}`;
}
