import { useCalendars } from 'expo-localization';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { canWakePhone, openSettingsFor, type AlarmProblem } from '../alarm';
import { Glow } from '../components/Glow';
import { TimeWheel } from '../components/TimeWheel';
import { LENGTHS, nextTime, untilText, type Settings } from '../dawn';
import { colors } from '../theme';

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

const stillGlow = () => 0.22;

const PROBLEMS = {
  notifications: 'Dawnlight needs notifications allowed to turn on your screen.',
  'full-screen': 'Dawnlight needs permission to open full screen while your phone is locked.',
};

type Props = {
  settings: Settings;
  problem: AlarmProblem;
  onChange: (update: Partial<Settings>) => void;
  onTurnOn: () => void;
  onTurnOff: () => void;
  onBedside: () => void;
  onPreview: () => void;
};

export function HomeScreen({
  settings,
  problem,
  onChange,
  onTurnOn,
  onTurnOff,
  onBedside,
  onPreview,
}: Props) {
  const uses24h = useCalendars()[0]?.uses24hourClock ?? true;
  const { enabled } = settings;
  const hours = HOURS.map((h) => (uses24h ? String(h).padStart(2, '0') : String(h % 12 || 12)));

  return (
    <View style={styles.fill}>
      <Glow progressAt={stillGlow} />
      <ScrollView contentContainerStyle={styles.content} alwaysBounceVertical={false}>
        <Text style={styles.title} accessibilityRole="header">
          Dawnlight
        </Text>

        <View style={styles.middle}>
          <View style={styles.time}>
            <TimeWheel
              key={String(uses24h)}
              label="Hour"
              values={hours}
              index={settings.hour}
              onChange={(hour) => onChange({ hour })}
            />
            <Text style={styles.colon} allowFontScaling={false}>
              :
            </Text>
            <TimeWheel
              label="Minute"
              values={MINUTES}
              index={settings.minute}
              onChange={(minute) => onChange({ minute })}
            />
            {!uses24h && <Text style={styles.period}>{settings.hour < 12 ? 'AM' : 'PM'}</Text>}
          </View>
          <Status settings={settings} />
        </View>

        <View style={styles.lengths} accessibilityRole="radiogroup" accessibilityLabel="Sunrise length">
          {LENGTHS.map((length) => {
            const selected = length === settings.length;
            return (
              <Pressable
                key={length}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                aria-checked={selected}
                onPress={() => onChange({ length })}
                style={[styles.length, selected && styles.lengthSelected]}
              >
                <Text style={[styles.lengthText, selected && styles.lengthTextSelected]}>
                  {length} min
                </Text>
              </Pressable>
            );
          })}
        </View>

        {enabled && problem && (
          <Pressable
            accessibilityRole="button"
            onPress={() => openSettingsFor(problem)}
            style={styles.problem}
          >
            <Text style={styles.problemText}>{PROBLEMS[problem]}</Text>
            <Text style={styles.problemAction}>Open settings</Text>
          </Pressable>
        )}

        {canWakePhone ? (
          <Button
            label={enabled ? 'Turn off' : 'Turn on'}
            quiet={enabled}
            onPress={enabled ? onTurnOff : onTurnOn}
          />
        ) : (
          <Button label="Start the night" onPress={enabled ? onBedside : onTurnOn} />
        )}
        <View style={styles.links}>
          <Link label="Preview in 1 minute" onPress={onPreview} />
          {!canWakePhone && enabled && <Link label="Turn off" onPress={onTurnOff} />}
        </View>
      </ScrollView>
    </View>
  );
}

function Status({ settings }: { settings: Settings }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (!settings.enabled) {
    return <Text style={styles.status}>The light starts at this time and fills the room slowly.</Text>;
  }
  const until = untilText(nextTime(settings, now) - now);
  return (
    <Text style={styles.status}>
      {canWakePhone
        ? `Sunrise in ${until}, and every morning after. You can lock your phone.`
        : `Sunrise in ${until}. Keep Dawnlight open tonight.`}
    </Text>
  );
}

function Button({ label, quiet, onPress }: { label: string; quiet?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, quiet && styles.buttonQuiet, pressed && styles.pressed]}
    >
      <Text style={[styles.buttonText, quiet && styles.buttonTextQuiet]}>{label}</Text>
    </Pressable>
  );
}

function Link({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}
    >
      <Text style={styles.linkText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    paddingHorizontal: 36,
    paddingTop: Platform.OS === 'web' ? 56 : 84,
    paddingBottom: 48,
  },
  title: { fontSize: 20, fontWeight: '500', color: colors.cream, textAlign: 'center' },
  middle: { flexGrow: 1, justifyContent: 'center', paddingVertical: 16 },
  time: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  colon: { fontSize: 64, fontWeight: '200', color: colors.cream, marginBottom: 10 },
  period: { fontSize: 20, color: colors.cream, width: 34 },
  status: {
    fontSize: 16,
    lineHeight: 23,
    minHeight: 46,
    color: colors.creamMuted,
    textAlign: 'center',
    marginTop: 8,
  },
  lengths: { flexDirection: 'row', gap: 8, marginBottom: 20 },
  length: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.creamFaint,
  },
  lengthSelected: { borderColor: colors.amber, backgroundColor: 'rgba(255, 180, 84, 0.16)' },
  lengthText: { fontSize: 14, color: colors.creamMuted },
  lengthTextSelected: { color: colors.cream, fontWeight: '600' },
  problem: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderWidth: 1,
    borderColor: colors.amber,
  },
  problemText: { fontSize: 15, lineHeight: 21, color: colors.cream },
  problemAction: { fontSize: 15, fontWeight: '600', color: colors.amber, marginTop: 6 },
  button: {
    minHeight: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.amber,
  },
  buttonQuiet: { backgroundColor: 'rgba(0, 0, 0, 0.5)', borderWidth: 1, borderColor: colors.cream },
  buttonText: { fontSize: 18, fontWeight: '600', color: colors.ink },
  buttonTextQuiet: { color: colors.cream },
  pressed: { opacity: 0.7 },
  links: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 8 },
  link: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  linkText: { fontSize: 16, color: colors.cream },
});
