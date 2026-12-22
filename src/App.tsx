import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, StyleSheet, View } from 'react-native';

import * as alarm from './alarm';
import { currentDawn, previewDawn, type Dawn, type Settings } from './dawn';
import { BedsideScreen } from './screens/BedsideScreen';
import { DawnScreen } from './screens/DawnScreen';
import { HomeScreen } from './screens/HomeScreen';
import { useSettings } from './useSettings';

const PREVIEW_HOLD = 15_000;

export default function App() {
  const { settings, save } = useSettings();
  const [dawn, setDawn] = useState<Dawn | null>(null);
  const [bedside, setBedside] = useState(false);
  const [problem, setProblem] = useState<alarm.AlarmProblem>(null);
  const dawnRef = useRef<Dawn | null>(null);

  const show = useCallback((next: Dawn | null) => {
    dawnRef.current = next;
    setDawn(next);
  }, []);

  const endDawn = useCallback(() => {
    if (dawnRef.current?.preview === false) {
      save({ endedAt: Date.now() });
      setBedside(false);
    }
    show(null);
    alarm.dawnEnded();
  }, [save, show]);

  // The clock decides: start a sunrise that is due, end one that has run its course.
  useEffect(() => {
    if (!settings) return;
    const check = () => {
      if (AppState.currentState !== 'active') return;
      const now = Date.now();
      const showing = dawnRef.current;
      const due = currentDawn(settings, now);
      if (due && (!showing || showing.preview)) {
        show(due);
        alarm.dawnStarted();
      } else if (showing?.preview && now > showing.startedAt + showing.duration + PREVIEW_HOLD) {
        endDawn();
      } else if (showing && !showing.preview && !due) {
        endDawn();
      }
    };
    const refresh = () => {
      check();
      // Opened by an alarm that no longer applies: give the lock screen back.
      if (!dawnRef.current && AppState.currentState === 'active') alarm.dawnEnded();
    };
    refresh();
    const timer = setInterval(check, 1000);
    const appState = AppState.addEventListener('change', () => {
      refresh();
      if (settings.enabled) alarm.findProblem().then(setProblem);
    });
    return () => {
      clearInterval(timer);
      appState.remove();
    };
  }, [settings, show, endDawn]);

  const apply = useCallback(async (next: Settings) => {
    try {
      if (next.enabled) await alarm.arm(next.hour, next.minute);
      else await alarm.disarm();
      setProblem(next.enabled ? await alarm.findProblem() : null);
    } catch (error) {
      // An alarm that looks set but isn't is the worst outcome, so turn it off and say so.
      if (next.enabled) save({ enabled: false });
      setBedside(false);
      Alert.alert('The alarm could not be set', String(error));
    }
  }, [save]);

  const change = (update: Partial<Settings>) => {
    const next = save({ ...update, armedAt: Date.now(), endedAt: 0 });
    if (next.enabled) apply(next);
  };

  const turnOn = async () => {
    if (!alarm.canWakePhone) setBedside(true);
    const next = save({ enabled: true, armedAt: Date.now(), endedAt: 0 });
    await alarm.askPermission().catch(() => {});
    await apply(next);
  };

  const turnOff = () => {
    apply(save({ enabled: false }));
  };

  let screen = null;
  if (dawn) {
    screen = <DawnScreen key={dawn.startedAt} dawn={dawn} onEnd={endDawn} />;
  } else if (settings && bedside && settings.enabled) {
    screen = <BedsideScreen settings={settings} onExit={() => setBedside(false)} />;
  } else if (settings) {
    screen = (
      <HomeScreen
        settings={settings}
        problem={problem}
        onChange={change}
        onTurnOn={turnOn}
        onTurnOff={turnOff}
        onBedside={() => setBedside(true)}
        onPreview={() => show(previewDawn(Date.now()))}
      />
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" hidden={dawn != null || bedside} />
      {screen}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
});
