import { Anton_400Regular } from '@expo-google-fonts/anton/400Regular';
import { useFonts } from 'expo-font';
import { useCalendars } from 'expo-localization';
import { useEffect, useEffectEvent, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { canSwitchDnd, mustStayOpen, type AlarmProblem } from '../alarm';
import { Checklist } from '../components/Checklist';
import { Glow } from '../components/Glow';
import { MainButton } from '../components/MainButton';
import { BUTTON_BOTTOM, BUTTON_HEIGHT } from '../components/menuLayout';
import { Title } from '../components/Title';
import { WakeClock } from '../components/WakeClock';
import { clockText, endOf, NIGHT_AFTER, startOf, type Settings } from '../dawn';
import { colors } from '../theme';
import { usePluggedIn } from '../usePluggedIn';

/** How long the glow takes to spread and die before a preview, and the black after it. */
const SPREAD = 3_500;
const PAUSE = 400;

type Props = {
  settings: Settings;
  problems: AlarmProblem[] | null;
  /** The countdown to the night screen is running. */
  nightComing: boolean;
  onTime: (hour: number, minute: number) => void;
  onFix: (problem: AlarmProblem) => void;
  onTurnOn: () => void;
  onTurnOff: () => void;
  onPreview: () => void;
};

export function HomeScreen({
  settings,
  problems,
  nightComing,
  onTime,
  onFix,
  onTurnOn,
  onTurnOff,
  onPreview,
}: Props) {
  const uses24h = useCalendars()[0]?.uses24hourClock ?? true;
  const { enabled } = settings;
  const pluggedIn = usePluggedIn();
  const waking = useSharedValue(0);
  const nightfall = useSharedValue(0);
  const [leaving, setLeaving] = useState(false);
  const dark = nightComing || leaving;
  useEffect(() => {
    nightfall.set(
      dark
        ? withTiming(1, {
            duration: leaving ? SPREAD : NIGHT_AFTER,
            easing: Easing.linear,
            reduceMotion: ReduceMotion.Never,
          })
        : withTiming(0, { duration: 900, easing: Easing.out(Easing.cubic) })
    );
  }, [dark, leaving, nightfall]);
  // Changes with every render of the app, which shouldn't restart the wait.
  const preview = useEffectEvent(onPreview);
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => preview(), SPREAD + PAUSE);
    return () => clearTimeout(timer);
  }, [leaving]);

  // The menu gives way as the glow spreads over it.
  const fade = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(1, Math.max(0, (nightfall.get() - 0.15) / 0.35)),
  }));
  // Once it can't be seen, it can't be tapped either.
  const [covered, setCovered] = useState(false);
  useEffect(() => {
    if (!dark) return;
    const timer = setTimeout(() => setCovered(true), (leaving ? SPREAD : NIGHT_AFTER) * 0.4);
    return () => {
      clearTimeout(timer);
      setCovered(false);
    };
  }, [dark, leaving]);

  const quiet = canSwitchDnd ? problems != null && !problems.includes('dnd') : settings.dnd;
  const wakeProblem = problems?.find((problem) => problem !== 'dnd');
  const checks = [
    {
      label: 'Do Not Disturb',
      done: quiet,
      onFix: quiet ? undefined : () => onFix('dnd'),
    },
    {
      label: mustStayOpen ? 'Screen stays on' : 'Screen can wake up',
      done: problems != null && !wakeProblem,
      onFix: wakeProblem && (() => onFix(wakeProblem)),
    },
    { label: 'Plugged in', done: pluggedIn },
  ];
  const ready = checks.every((check) => check.done);
  const lit = enabled || ready;
  const [title, setTitle] = useState<{ y: number; width: number }>();
  const [titleReady] = useFonts({ Anton_400Regular });

  return (
    <View style={styles.fill}>
      {/* Behind the text, so that stays white. */}
      <Glow
        asleep={!enabled}
        waking={waking}
        level={lit ? 0.72 : 0.45}
        title={titleReady ? title : undefined}
        nightfall={nightfall}
      />
      <Animated.View style={[styles.menu, covered && styles.covered, fade]}>
        <View
          style={[styles.titleBox, !titleReady && styles.hidden]}
          onLayout={({ nativeEvent: { layout } }) =>
            setTitle({ y: layout.y + layout.height / 2, width: layout.width })
          }
        >
          <Title style={styles.title} />
        </View>
        <View style={styles.middle}>
          <View style={styles.clocks}>
            <SideClock label="Starts at" text={clockText(startOf(settings), uses24h)} />
            <WakeClock time={settings} uses24h={uses24h} onChange={onTime} />
            <SideClock label="Ends at" text={clockText(endOf(settings), uses24h)} />
          </View>
          <Checklist checks={checks} />
        </View>
      </Animated.View>
      <View style={styles.button}>
        <MainButton
          label={enabled ? 'Turn off' : 'Turn on'}
          disabled={!lit}
          waking={waking}
          nightfall={nightfall}
          onPress={leaving ? () => {} : enabled ? onTurnOff : onTurnOn}
          onHold={() => setLeaving(true)}
        />
      </View>
    </View>
  );
}

function SideClock({ label, text }: { label: string; text: string }) {
  return (
    <View style={styles.side} accessible accessibilityLabel={`${label} ${text}`}>
      <Text style={styles.sideLabel} maxFontSizeMultiplier={1.2}>
        {label}
      </Text>
      <Text style={styles.sideTime} maxFontSizeMultiplier={1.2} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  menu: {
    flex: 1,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    paddingHorizontal: 32,
    // The title brings room of its own for its glow.
    paddingTop: Platform.OS === 'web' ? 30 : 66,
    paddingBottom: BUTTON_BOTTOM + BUTTON_HEIGHT,
  },
  covered: { pointerEvents: 'none' },
  middle: {
    flex: 1,
    // The same space over and under the checklist.
    justifyContent: 'space-evenly',
  },
  button: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: BUTTON_BOTTOM,
    alignItems: 'center',
    pointerEvents: 'box-none',
  },
  title: {
    fontFamily: 'Anton_400Regular',
    fontSize: 30,
    lineHeight: 46,
    textAlign: 'center',
  },
  titleBox: { alignSelf: 'center' },
  hidden: { opacity: 0 },
  clocks: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  side: { flex: 1, alignItems: 'center' },
  sideLabel: { fontSize: 13, color: colors.white },
  sideTime: { fontSize: 18, color: colors.white, marginTop: 2, fontVariant: ['tabular-nums'] },
});
