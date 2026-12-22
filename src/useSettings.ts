import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';

import { DEFAULTS, type Settings } from './dawn';

const KEY = 'dawnlight.settings';

/** Saved settings, or null while they load. */
export function useSettings() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const latest = useRef<Settings>(DEFAULTS);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => (raw ? { ...DEFAULTS, ...JSON.parse(raw) } : DEFAULTS))
      .catch(() => DEFAULTS)
      .then((loaded: Settings) => {
        latest.current = loaded;
        setSettings(loaded);
      });
  }, []);

  const save = useCallback((change: Partial<Settings>) => {
    const next = { ...latest.current, ...change };
    latest.current = next;
    setSettings(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
    return next;
  }, []);

  return { settings, save };
}
