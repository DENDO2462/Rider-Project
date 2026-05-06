import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface SettingsContextType {
  darkMode: boolean;
  /**
   * Always `true`.  Order-arrival notifications and their accompanying
   * sound + vibration are mandatory for safety reasons (a rider missing an
   * incoming offer would lose income), so notifications cannot be turned
   * off from inside the app.  `setNotifications` is kept for API
   * compatibility but is a no-op.
   */
  notifications: true;
  locationSharing: boolean;
  setDarkMode: (val: boolean) => void;
  /** No-op — notifications are mandatory.  Retained for type compatibility. */
  setNotifications: (val: boolean) => void;
  setLocationSharing: (val: boolean) => void;
  loading: boolean;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [darkMode, setDarkModeState] = useState(false);
  const notifications = true as const;
  const [locationSharing, setLocationSharingState] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const savedSettings = await AsyncStorage.getItem('@app_settings');
        if (savedSettings) {
          const { darkMode, locationSharing } = JSON.parse(savedSettings);
          setDarkModeState(darkMode ?? false);
          setLocationSharingState(locationSharing ?? true);
        }
      } catch (e) {
        console.error('Failed to load settings:', e);
      } finally {
        setLoading(false);
      }
    };
    loadSettings();
  }, []);

  const saveSettings = async (updates: Partial<{ darkMode: boolean; locationSharing: boolean }>) => {
    try {
      const current = { darkMode, locationSharing };
      const next = { ...current, ...updates };
      await AsyncStorage.setItem('@app_settings', JSON.stringify(next));
    } catch (e) {
      console.error('Failed to save settings:', e);
    }
  };

  const setDarkMode = useCallback((val: boolean) => {
    setDarkModeState(val);
    saveSettings({ darkMode: val });
  }, [darkMode, locationSharing]);

  // Order-alert notifications must remain enabled. We intentionally swallow
  // any toggle attempts so legacy callers don't crash.
  const setNotifications = useCallback((_val: boolean) => {
    /* no-op: notifications are mandatory */
  }, []);

  const setLocationSharing = useCallback((val: boolean) => {
    setLocationSharingState(val);
    saveSettings({ locationSharing: val });
  }, [darkMode, locationSharing]);

  return (
    <SettingsContext.Provider
      value={{
        darkMode,
        notifications,
        locationSharing,
        setDarkMode,
        setNotifications,
        setLocationSharing,
        loading,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
};