import { StyleSheet, Text, View, type TextStyle } from 'react-native';

import { colors } from '../theme';

/** Each letter with the colour of its edge. */
const LETTERS = [
  ['D', '#8F5CFF'],
  ['a', '#4F6BFF'],
  ['w', '#2AA4FF'],
  ['n', '#2FE6D8'],
  ['l', '#6BEB72'],
  ['i', '#DDEB48'],
  ['g', '#FFC93A'],
  ['h', '#FF8A34'],
  ['t', '#FF4B5C'],
] as const;

/** White letters with a thin rainbow edge. The wide glow around them is part of `Glow`. */
export function Title({ style }: { style: TextStyle }) {
  return (
    <View
      style={styles.box}
      accessible
      accessibilityRole="header"
      accessibilityLabel="Dawnlight"
    >
      <Edge style={style} />
      {/* On top, so no letter is tinted by its neighbour's light. */}
      <Text style={[style, styles.text]} maxFontSizeMultiplier={1.3}>
        Dawnlight
      </Text>
    </View>
  );
}

function Edge({ style }: { style: TextStyle }) {
  return (
    <Text style={[style, styles.text, styles.edge]} maxFontSizeMultiplier={1.3}>
      {LETTERS.map(([letter, color], i) => (
        <Text
          key={i}
          style={{
            textShadowColor: color,
            textShadowRadius: 4,
            textShadowOffset: { width: 0, height: 0 },
          }}
        >
          {letter}
        </Text>
      ))}
    </Text>
  );
}

const styles = StyleSheet.create({
  box: { alignSelf: 'center' },
  // Room for the edge, which Android cuts off at the edge of the text.
  text: { color: colors.white, paddingHorizontal: 10, paddingVertical: 10 },
  edge: { position: 'absolute', top: 0, left: 0 },
});
