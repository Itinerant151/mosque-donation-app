import { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Image, StyleSheet, Text, View } from 'react-native';
import { colors } from './theme';

const SHOW_FOR = 2500; // how long the splash stays, in milliseconds

export default function SplashScreen({ onFinish }) {
  const fade = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.9)).current;

  useEffect(() => {
    // The picture fades in while growing slightly to its full size
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 900, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 1, duration: 900, useNativeDriver: true }),
    ]).start();
    const timer = setTimeout(onFinish, SHOW_FOR);
    return () => clearTimeout(timer);
  }, []);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Animated.View style={{ opacity: fade, transform: [{ scale }], alignItems: 'center' }}>
        <Image source={require('./assets/sadaqah.png')} style={styles.logo}
          resizeMode="contain" />
        <Text style={[styles.name, { color: colors.gold }]}>SadaqahHub</Text>
      </Animated.View>
      <ActivityIndicator style={styles.spinner} color={colors.gold} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  logo: { width: 260, height: 160 },
  name: { fontFamily: 'serif', fontSize: 28, marginTop: 12, letterSpacing: 1 },
  spinner: { position: 'absolute', bottom: 70 },
});