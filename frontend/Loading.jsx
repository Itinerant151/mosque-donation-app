import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { colors, shared } from './theme';

// The loading animation used on every screen: a sadaqah box (a donation box marked with a
// crescent) and a gold coin that drops into its slot, over and over. It is drawn with plain
// views and React Native's Animated, so it needs no extra library and no image file.
const WIDTH = 96;
const HEIGHT = 84;
const COIN = 18;
const FALL = 34; // how far the coin drops, from above the box into its slot
const LOOP = 2400; // one coin, in milliseconds

// color and textColor let a screen with its own background (the splash screen) choose
// colours that do not depend on the light or dark theme
export default function Loading({ label = 'Loading...', color, textColor }) {
  const t = useRef(new Animated.Value(0)).current;
  const native = Platform.OS !== 'web';

  const gold = color || colors.gold;
  const text = textColor || colors.cream;
  const body = color ? '#6B5427' : colors.goldDark; // the wood of the box
  const edge = color ? '#C9A961' : colors.goldDark; // the rim of the coin

  useEffect(() => {
    const loop = Animated.loop(Animated.timing(t, {
      toValue: 1, duration: LOOP, easing: Easing.linear, useNativeDriver: native,
    }));
    loop.start();
    return () => loop.stop();
  }, []);

  // The coin waits, speeds up as it falls (a quadratic curve drawn in steps), and is hidden
  // behind the box once it is inside
  const drop = t.interpolate({
    inputRange: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 1],
    outputRange: [0, 0, 1.4, 5.4, 12.2, 21.8, FALL, FALL],
  });
  const coinOpacity = t.interpolate({
    inputRange: [0, 0.08, 0.62, 0.7, 1],
    outputRange: [0, 1, 1, 0, 0],
  });
  // The box gives a small bounce as the coin lands
  const bounce = t.interpolate({
    inputRange: [0, 0.6, 0.67, 0.78, 1],
    outputRange: [1, 1, 1.05, 1, 1],
  });

  return (
    <View style={styles.wrap} accessibilityRole="progressbar"
      accessibilityLabel={label || 'Loading'}>
      <View style={styles.stage}>
        {/* The coin comes first, so the box is drawn over it once it is inside */}
        <Animated.View style={[styles.coin, {
          backgroundColor: gold, borderColor: edge, opacity: coinOpacity,
          transform: [{ translateY: drop }],
        }]}>
          <View style={[styles.coinRing, { borderColor: edge }]} />
        </Animated.View>

        <Animated.View style={[StyleSheet.absoluteFillObject, { transform: [{ scale: bounce }] }]}>
          <View style={[styles.body, { backgroundColor: body, borderColor: gold }]} />
          <View style={[styles.slot, { borderColor: gold }]} />
          {/* The crescent: a gold circle with a second circle in the colour of the box over it */}
          <View style={[styles.moon, { backgroundColor: gold }]} />
          <View style={[styles.moonCut, { backgroundColor: body }]} />
        </Animated.View>
      </View>
      {label ? <Text style={[styles.label, { color: text }]}>{label}</Text> : null}
    </View>
  );
}

// Shows the animation while a screen's message says it is loading, and the message as plain
// text otherwise (an error, an empty list)
export function Status({ text, style }) {
  if (!text) return null;
  if (/^Loading/i.test(text)) return <Loading label={text} />;
  return <Text style={style || shared.message}>{text}</Text>;
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingVertical: 24 },
  stage: { width: WIDTH, height: HEIGHT },
  coin: {
    position: 'absolute', left: (WIDTH - COIN) / 2, top: 2, width: COIN, height: COIN,
    borderRadius: COIN / 2, borderWidth: 2, alignItems: 'center', justifyContent: 'center',
  },
  coinRing: { width: 8, height: 8, borderRadius: 4, borderWidth: 1.5 },
  body: {
    position: 'absolute', left: 6, top: 36, width: 84, height: 44, borderRadius: 5,
    borderWidth: 2,
  },
  slot: {
    position: 'absolute', left: 30, top: 32, width: 36, height: 8, borderRadius: 3,
    borderWidth: 1.5, backgroundColor: '#171717',
  },
  moon: { position: 'absolute', left: 39, top: 51, width: 18, height: 18, borderRadius: 9 },
  moonCut: { position: 'absolute', left: 44, top: 50, width: 16, height: 16, borderRadius: 8 },
  label: { marginTop: 14, textAlign: 'center' },
});