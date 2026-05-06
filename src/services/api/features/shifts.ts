/**
 * Shifts service.
 *
 * Driver-service does NOT expose /api/v1/shifts/*. Shift "preferences" are a
 * pure client-side preference, persisted via AsyncStorage. The schedule and
 * active-shift queries return inert defaults so UI never crashes.
 *
 * The exported surface matches the previous version so screens/hooks don't
 * need updates.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface ShiftPreferences {
  presets: { morning: boolean; afternoon: boolean; night: boolean };
  customWindow: { start: string; end: string };
  updatedAt: string;
}

export type DemandLevel = 'low' | 'medium' | 'high' | 'very_high';

export interface UpcomingShift {
  date: string;
  shift: 'morning' | 'afternoon' | 'night';
  demandLevel: DemandLevel;
  estimatedEarnings: { min: number; max: number };
}

export interface ShiftSchedule {
  upcoming: UpcomingShift[];
  weeklyForecast: Record<
    'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday',
    DemandLevel
  >;
}

export interface ActiveShift {
  isActive: boolean;
  shift: 'morning' | 'afternoon' | 'night' | null;
  startedAt: string | null;
  endsAt: string | null;
}

const STORAGE_KEY = '@shift_preferences';

const DEFAULT_PREFS: ShiftPreferences = {
  presets: { morning: true, afternoon: false, night: false },
  customWindow: { start: '08:00', end: '17:00' },
  updatedAt: new Date(0).toISOString(),
};

const DEFAULT_FORECAST: ShiftSchedule['weeklyForecast'] = {
  Monday: 'medium',
  Tuesday: 'medium',
  Wednesday: 'medium',
  Thursday: 'high',
  Friday: 'high',
  Saturday: 'very_high',
  Sunday: 'high',
};

export const shiftsService = {
  async getPreferences(): Promise<ShiftPreferences> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ShiftPreferences;
        return {
          presets: { ...DEFAULT_PREFS.presets, ...parsed.presets },
          customWindow: { ...DEFAULT_PREFS.customWindow, ...parsed.customWindow },
          updatedAt: parsed.updatedAt ?? new Date().toISOString(),
        };
      }
    } catch {
      /* fall through to default */
    }
    return DEFAULT_PREFS;
  },

  async setPreferences(body: Pick<ShiftPreferences, 'presets' | 'customWindow'>): Promise<ShiftPreferences> {
    const saved: ShiftPreferences = {
      presets: { ...DEFAULT_PREFS.presets, ...body.presets },
      customWindow: { ...DEFAULT_PREFS.customWindow, ...body.customWindow },
      updatedAt: new Date().toISOString(),
    };
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      /* swallow — storage is best-effort */
    }
    return saved;
  },

  async getSchedule(): Promise<ShiftSchedule> {
    return { upcoming: [], weeklyForecast: DEFAULT_FORECAST };
  },

  async getActive(): Promise<ActiveShift> {
    return { isActive: false, shift: null, startedAt: null, endsAt: null };
  },
};
