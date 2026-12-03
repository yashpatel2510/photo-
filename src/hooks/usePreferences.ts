import { useCallback, useEffect, useState } from 'react';
import { createMarginsFromPreset } from '../data/paperPresets';
import type { ThemePreference, UserPreferences } from '../types';

const PREFS_STORAGE_KEY = 'passportprintpro:preferences:v1';
const THEME_STORAGE_KEY = 'color-scheme';

export const DEFAULT_PREFERENCES: UserPreferences = {
  defaultPresetId: 'studio-mm-35x45',
  defaultPaperId: 'a4',
  defaultDpi: 300,
  defaultMargins: createMarginsFromPreset('standard'),
  defaultGaps: { x: 2, y: 2, linked: true },
  defaultOrientation: 'portrait',
  defaultCuttingLines: 'none',
  defaultCornerCropMarks: false,
  theme: 'system',
  unit: 'mm',
  language: 'en',
  calibration: {
    enabled: false,
    scaleX: 1,
    scaleY: 1,
    measuredWidthMm: 100,
    measuredHeightMm: 100,
    printerLabel: 'Default Printer',
  },
};

function applyThemeToDocument(theme: ThemePreference): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  const content = theme === 'system' ? 'light dark' : theme;
  if (meta) {
    meta.content = content;
  }

  // Update storage key used by FOUC script
  try {
    if (theme === 'system') {
      localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }

  // Also set resolved class for Tailwind v4 custom dark variant compatibility
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const resolvedDark = theme === 'dark' || (theme === 'system' && prefersDark);
  document.documentElement.classList.toggle('dark', resolvedDark);
}

function loadSavedPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
      defaultMargins: {
        ...DEFAULT_PREFERENCES.defaultMargins,
        ...(parsed.defaultMargins ?? {}),
      },
      defaultGaps: {
        ...DEFAULT_PREFERENCES.defaultGaps,
        ...(parsed.defaultGaps ?? {}),
      },
      calibration: {
        ...DEFAULT_PREFERENCES.calibration,
        ...(parsed.calibration ?? {}),
      },
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function usePreferences() {
  const [preferences, setPreferences] = useState<UserPreferences>(loadSavedPreferences);

  useEffect(() => {
    applyThemeToDocument(preferences.theme);
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      // Ignore storage errors
    }
  }, [preferences]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onMqChange = () => {
      if (preferences.theme === 'system') {
        applyThemeToDocument('system');
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === PREFS_STORAGE_KEY && e.newValue) {
        setPreferences(loadSavedPreferences());
      }
    };
    mq.addEventListener('change', onMqChange);
    window.addEventListener('storage', onStorage);
    return () => {
      mq.removeEventListener('change', onMqChange);
      window.removeEventListener('storage', onStorage);
    };
  }, [preferences.theme]);

  const updatePreferences = useCallback(
    (updater: Partial<UserPreferences> | ((prev: UserPreferences) => UserPreferences)) => {
      setPreferences((prev) =>
        typeof updater === 'function' ? updater(prev) : { ...prev, ...updater }
      );
    },
    []
  );

  const resetPreferences = useCallback(() => {
    setPreferences(DEFAULT_PREFERENCES);
    try {
      localStorage.removeItem(PREFS_STORAGE_KEY);
      localStorage.removeItem(THEME_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  return {
    preferences,
    updatePreferences,
    resetPreferences,
  };
}
