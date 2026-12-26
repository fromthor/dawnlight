import { Anton_400Regular } from '@expo-google-fonts/anton/400Regular';
import { useFonts } from 'expo-font';
import { useCalendars } from 'expo-localization';
import { useEffect, useEffectEvent, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  ReduceMotion,
  useAnimatedStyle,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { canSwitchDnd, mustStayOpen, type AlarmProblem } from '../alarm';
import { Checklist } from '../components/Checklist';
import { GlowButton } from '../components/GlowButton';
import { WakeClock } from '../components/WakeClock';
import { clockText, DIE, endOf, GROW, NIGHT_AFTER, startOf, type Settings } from '../dawn';
import type { Light } from '../light';
import { colors } from '../theme';
import { usePluggedIn } from '../usePluggedIn';

/** The way into the night: the glow fills the screen, and already dies from the inside as it grows. */
const BEDTIME = { grow: GROW, wait: NIGHT_AFTER - DIE - 1_000, die: DIE };
/** The same before a preview, but quicker, and the black after it. */
const PREVIEW = { grow: 2_200, wait: 1_000, die: 2_400 };
const PAUSE = 300;
/** Back from the dark: what is left of the old glow dies out, up to this long, */
const LAST_OF_IT = 450;
/** and then a new one grows in the middle. */
const RISE = 1_800;

type Props = {
  light: Light;
  settings: Settings;
  problems: AlarmProblem[] | null;
  /** On the way to the night screen. */
  nightComing: boolean;
  onTime: (hour: number, minute: number) => void;
  onFix: (problem: AlarmProblem) => void;
  onTurnOn: () => void;
  onTurnOff: () => void;
  /** Called off the way to the night screen, to look at the menu a little longer. */
  onStay: () => void;
  onPreview: () => void;
};

export function HomeScreen({
  light,
  settings,
  problems,
  nightComing,
  onTime,
  onFix,
  onTurnOn,
  onTurnOff,
  onStay,
  onPreview,
}: Props) {
  const uses24h = useCalendars()[0]?.uses24hourClock ?? true;
  const { enabled } = settings;
  const pluggedIn = usePluggedIn();
  const { lit, touch, held, waking, grow, die, gone } = light;
  const [leaving, setLeaving] = useState(false);
  const way = leaving ? PREVIEW : nightComing ? BEDTIME : null;
  useEffect(() => {
    if (way) {
      const never = ReduceMotion.Never;
      grow.set(
        withTiming(1, { duration: way.grow, easing: Easing.inOut(Easing.quad), reduceMotion: never })
      );
      const dying = { duration: way.die, easing: Easing.linear, reduceMotion: never };
      die.set(withDelay(way.wait, withTiming(1, dying), never));
      return;
    }
    // Back from the dark: it grows from nothing, rather than playing the night backwards.
    const died = die.get();
    if (died > 0.25) {
      const last = { duration: LAST_OF_IT * (1 - died), easing: Easing.linear };
      die.set(
        withTiming(1, last, (finished) => {
          if (!finished) return;
          // All at once, so the old glow never flashes up again.
          gone.set(1);
          grow.set(0);
          die.set(0);
          gone.set(withTiming(0, { duration: RISE, easing: Easing.linear }));
        })
      );
      return;
    }
    const back = { duration: 900, easing: Easing.out(Easing.cubic) };
    grow.set(withTiming(0, back));
    die.set(withTiming(0, back));
    gone.set(withTiming(0, back));
  }, [die, gone, grow, way]);
  // Changes with every render of the app, which shouldn't restart the wait.
  const preview = useEffectEvent(onPreview);
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => preview(), PREVIEW.wait + PREVIEW.die + PAUSE);
    return () => clearTimeout(timer);
  }, [leaving]);

  // Coming back from the dark, the menu appears along with the glow.
  // The glow rolls over the menu, which goes away while it is covered: after the glow has
  // reached the clock, and before the dark from the middle reaches the hint.
  const fade = useAnimatedStyle(() => ({
    opacity: (1 - Math.min(1, Math.max(0, (grow.get() - 0.8) / 0.1))) * (1 - gone.get()),
  }));
  // Once it can't be seen, a tap anywhere brings it back.
  const [covered, setCovered] = useState(false);
  useEffect(() => {
    if (!nightComing) return;
    const timer = setTimeout(() => setCovered(true), GROW * 0.7);
    return () => {
      clearTimeout(timer);
      setCovered(false);
    };
  }, [nightComing]);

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
  // The checklist stands in for the glow until everything is done, plus a moment to see it so.
  const [listing, setListing] = useState(false);
  const known = problems != null;
  useEffect(() => {
    if (!known) return;
    const timer = setTimeout(() => setListing(!ready), ready ? 900 : 0);
    return () => clearTimeout(timer);
  }, [known, ready]);
  // Once on, it can always be turned off, even if the charger comes loose.
  const showGlow = enabled || (ready && !listing);
  useEffect(() => {
    lit.set(withTiming(showGlow ? 1 : 0, { duration: 900 }));
  }, [lit, showGlow]);
  const [titleReady] = useFonts({ Anton_400Regular });

  return (
    <Animated.View style={styles.fill} entering={FadeIn.duration(900)}>
      <Animated.View style={[styles.menu, leaving && styles.covered, fade]}>
        <Text
          style={[styles.title, !titleReady && styles.hidden]}
          accessibilityRole="header"
          maxFontSizeMultiplier={1.3}
        >
          Dawnlight
        </Text>
        <View style={styles.clocks}>
          <SideClock label="Starts at" text={clockText(startOf(settings), uses24h)} />
          <WakeClock time={settings} uses24h={uses24h} onChange={onTime} />
          <SideClock label="Ends at" text={clockText(endOf(settings), uses24h)} />
        </View>
      </Animated.View>
      <View style={styles.middle}>
        <Animated.View style={[styles.content, leaving && styles.covered, fade]}>
          {showGlow ? (
            <Animated.View key="glow" entering={FadeIn.duration(900)}>
              <GlowButton
                label={enabled ? 'Turn off' : 'Turn on'}
                hint={enabled ? 'Tap to turn off' : 'Tap to turn on, hold to preview'}
                touch={touch}
                held={held}
                waking={waking}
                onPress={enabled ? onTurnOff : onTurnOn}
                onHold={() => setLeaving(true)}
              />
            </Animated.View>
          ) : (
            listing && (
              <Animated.View
                key="list"
                style={styles.list}
                entering={FadeIn.duration(400)}
                exiting={FadeOut.duration(400)}
              >
                <Checklist checks={checks} />
              </Animated.View>
            )
          )}
        </Animated.View>
      </View>
      {covered && !leaving && (
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityRole="button"
          accessibilityLabel="Show the menu"
          onPress={onStay}
        />
      )}
    </Animated.View>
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
    paddingTop: Platform.OS === 'web' ? 40 : 76,
    justifyContent: 'space-between',
    paddingBottom: 44,
  },
  covered: { pointerEvents: 'none' },
  // Over the menu, in the exact middle, where the glow and the sunrise are. A plain View,
  // because in the browser an animated one ignores `box-none` and blocks the clock.
  middle: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'box-none',
  },
  content: { width: '100%', alignItems: 'center' },
  list: { width: '100%', paddingHorizontal: 32 },
  title: {
    fontFamily: 'Anton_400Regular',
    fontSize: 30,
    lineHeight: 46,
    color: colors.white,
    textAlign: 'center',
  },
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
