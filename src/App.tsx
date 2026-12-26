import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, StyleSheet, View } from 'react-native';

import * as alarm from './alarm';
import { currentDawn, isOver, NIGHT_AFTER, nextTime, previewDawn, startOf, type Dawn, type Settings } from './dawn';
import { Glow } from './components/Glow';
import { guideFor } from './guides';
import { useLight } from './light';
import { BedsideScreen } from './screens/BedsideScreen';
import { DawnScreen } from './screens/DawnScreen';
import { HomeScreen } from './screens/HomeScreen';
import { SettingsGuide } from './screens/SettingsGuide';
import { useSettings } from './useSettings';

/** An alarm left on from yesterday only brings the night back this close to its sunrise. */
const EVENING = 12 * 60 * 60_000;

/** After a sunrise, or a tap in the dark, the menu stays at least this long before it goes dark again. */
const REST = 10_000;

/** A second tap this soon after one in the dark was meant for the dark too. */
const DOUBLE_TAP = 700;

export default function App() {
  const { settings, save } = useSettings();
  const [dawn, setDawn] = useState<Dawn | null>(null);
  const [bedside, setBedside] = useState(false);
  const [nightComing, setNightComing] = useState(false);
  const [justTurnedOn, setJustTurnedOn] = useState(false);
  // Null until they have been looked up.
  const [problems, setProblems] = useState<alarm.AlarmProblem[] | null>(null);
  const [guide, setGuide] = useState<alarm.AlarmProblem | null>(null);
  const light = useLight();
  const dawnRef = useRef<Dawn | null>(null);
  const restUntil = useRef(0);
  const shownAt = useRef(0);

  const show = useCallback((next: Dawn | null) => {
    dawnRef.current = next;
    setDawn(next);
  }, []);

  const closeGuide = useCallback(() => setGuide(null), []);

  const apply = useCallback(async (next: Settings) => {
    try {
      const start = startOf(next);
      if (next.enabled) await alarm.arm(start.hour, start.minute);
      else await alarm.disarm();
      setProblems(await alarm.findProblems());
    } catch (error) {
      // An alarm that looks set but isn't is the worst outcome, so turn it off and say so.
      if (next.enabled) save({ enabled: false });
      setBedside(false);
      Alert.alert('The alarm could not be set', String(error));
    }
  }, [save]);

  const endDawn = useCallback(() => {
    const ended = dawnRef.current;
    restUntil.current = Date.now() + REST;
    if (ended?.preview === false) {
      save({ endedAt: Date.now() });
      setBedside(false);
      setJustTurnedOn(false);
      alarm.morningOver();
    }
    // The sunrise's glow lives on in the menu.
    light.gone.set(0);
    show(null);
    alarm.dawnEnded();
    // A preview leaves Dawnlight on, like a real sunrise does.
    if (ended?.preview && !settings?.enabled) {
      setJustTurnedOn(true);
      apply(save({ enabled: true, armedAt: Date.now(), endedAt: 0 }));
    }
  }, [apply, light, save, settings?.enabled, show]);

  useEffect(() => {
    alarm.findProblems().then(setProblems);
  }, []);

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
      } else if (showing?.preview && isOver(showing, now)) {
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
      // Back from system settings, where a permission may have changed.
      if (AppState.currentState === 'active') apply(settings);
    });
    return () => {
      clearInterval(timer);
      appState.remove();
    };
  }, [settings, show, endDawn, apply]);

  const changeTime = (hour: number, minute: number) => {
    apply(save({ hour, minute, armedAt: Date.now(), endedAt: 0 }));
  };

  const fix = async (problem: alarm.AlarmProblem) => {
    // Nothing reports back on this one, so a visit counts.
    if (problem === 'dnd' && !alarm.canSwitchDnd) save({ dnd: true });
    if (problem === 'notifications') {
      await alarm.askPermission().catch(() => {});
      const left = await alarm.findProblems();
      setProblems(left);
      if (!left.includes(problem)) return;
    }
    if (guideFor(problem)) setGuide(problem);
    else alarm.openSettingsFor(problem);
  };

  const turnOn = async () => {
    const next = save({ enabled: true, armedAt: Date.now(), endedAt: 0 });
    setJustTurnedOn(true);
    await alarm.askPermission().catch(() => {});
    await apply(next);
  };

  const turnOff = () => {
    if (Date.now() - shownAt.current < DOUBLE_TAP) return;
    setBedside(false);
    apply(save({ enabled: false }));
  };

  // Someone who taps in the dark may only want to check the time they set, so it stays on.
  const showMenu = useCallback(() => {
    shownAt.current = Date.now();
    restUntil.current = Date.now() + REST;
    setNightComing(false);
    setBedside(false);
  }, []);

  const video = guide && guideFor(guide);

  // Bedtime: go dark by itself, unless the user is still busy with something.
  const waiting = settings?.enabled && !bedside && !dawn && !video;
  useEffect(() => {
    if (!waiting) return;
    const check = () => {
      if (Date.now() < restUntil.current) return;
      if (justTurnedOn || nextTime(startOf(settings), Date.now()) - Date.now() < EVENING) {
        setNightComing(true);
      }
    };
    const soon = setTimeout(check, 0);
    const timer = setInterval(check, 1000);
    return () => {
      clearTimeout(soon);
      clearInterval(timer);
      setNightComing(false);
    };
  }, [waiting, justTurnedOn, settings]);

  useEffect(() => {
    if (!nightComing) return;
    const timer = setTimeout(() => setBedside(true), NIGHT_AFTER);
    return () => clearTimeout(timer);
  }, [nightComing]);

  let screen = null;
  if (dawn) {
    screen = <DawnScreen key={dawn.startedAt} dawn={dawn} light={light} onEnd={endDawn} />;
  } else if (settings && bedside && settings.enabled) {
    screen = <BedsideScreen onExit={showMenu} />;
  } else if (settings) {
    screen = (
      <HomeScreen
        light={light}
        settings={settings}
        problems={problems}
        nightComing={nightComing}
        onTime={changeTime}
        onFix={fix}
        onTurnOn={turnOn}
        onTurnOff={turnOff}
        onStay={showMenu}
        onPreview={() => {
          show(previewDawn(Date.now()));
          // Makes sure it can be heard, just like the real one.
          alarm.dawnStarted();
        }}
      />
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" hidden={dawn != null || bedside} />
      {screen}
      {/* The only one, over every screen, so it never starts over. Touches go through it. */}
      {settings && (
        <Glow light={light} dawn={dawn} asleep={!settings.enabled} paused={bedside && !dawn} />
      )}
      {guide && video && !dawn && (
        <SettingsGuide problem={guide} video={video} onDone={closeGuide} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
});
