import { useEffect, useRef, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';

import { colors } from '../theme';

const ROW = 88;
const SETTLE = 160;

type Props = {
  label: string;
  values: string[];
  index: number;
  onChange: (index: number) => void;
};

/** A vertical wheel that snaps to one value. */
export function TimeWheel({ label, values, index, onChange }: Props) {
  const scroll = useRef<ScrollViewInstance>(null);
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const mounted = useRef(false);
  const [centred, setCentred] = useState(index);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimeout(settle.current);
    };
  }, []);

  const clamp = (i: number) => Math.min(values.length - 1, Math.max(0, i));

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    // A closing list reports one last scroll to 0, which must not become the alarm time.
    if (!mounted.current) return;
    const y = event.nativeEvent.contentOffset.y;
    const nearest = clamp(Math.round(y / ROW));
    setCentred(nearest);
    clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      // Browsers don't snap this list by themselves.
      if (Platform.OS === 'web' && Math.abs(y - nearest * ROW) > 1) {
        scroll.current?.scrollTo({ y: nearest * ROW, animated: true });
      }
      if (nearest !== index) onChange(nearest);
    }, SETTLE);
  };

  const moveTo = (i: number) => scroll.current?.scrollTo({ y: clamp(i) * ROW, animated: true });

  return (
    <View
      style={styles.wheel}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: values[centred] }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) =>
        moveTo(centred + (event.nativeEvent.actionName === 'increment' ? 1 : -1))
      }
    >
      <ScrollView
        ref={scroll}
        showsVerticalScrollIndicator={false}
        snapToInterval={ROW}
        decelerationRate="fast"
        scrollEventThrottle={16}
        contentContainerStyle={styles.content}
        onLayout={() => scroll.current?.scrollTo({ y: index * ROW, animated: false })}
        onScroll={onScroll}
      >
        {values.map((value, i) => (
          // Plain text: pressable rows take keyboard focus, and Enter would move the alarm.
          <Text
            key={i}
            allowFontScaling={false}
            style={[styles.value, i !== centred && styles.faded]}
          >
            {value}
          </Text>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wheel: { height: ROW * 3, width: 124 },
  content: { paddingVertical: ROW },
  value: {
    height: ROW,
    lineHeight: ROW,
    fontSize: 80,
    fontWeight: '200',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    color: colors.cream,
  },
  faded: { opacity: 0.2 },
});
