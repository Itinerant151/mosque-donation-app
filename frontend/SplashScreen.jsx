import { useEffect, useRef } from 'react';
import {
  ActivityIndicator, Animated, Image, ImageBackground, StyleSheet, Text, View,
} from 'react-native';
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
    <ImageBackground source={require('./assets/splash-bg.jpg')} style={styles.screen}
      resizeMode="cover">
      {/* A dark layer so the painting does not compete with the name */}
      <View style={styles.shade} />
      <View style={styles.topShade} />
      <View style={styles.bottomShade} />
      <Animated.View style={{ opacity: fade, transform: [{ scale }], alignItems: 'center' }}>
        <Image source={require('./assets/sadaqah.png')} style={styles.logo}
          resizeMode="contain" />
        <Text style={[styles.name, { color: colors.gold }]}>SadaqahHub</Text>
      </Animated.View>
      <ActivityIndicator style={styles.spinner} color={colors.gold} />
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#000000',
  },
  shade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.45)' },
  topShade: {
    position: 'absolute', top: 0, left: 0, right: 0, height: '30%',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  bottomShade: {
    position: 'absolute', bottom: 0, left: 0, right: 0, height: '25%',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  logo: { width: 260, height: 160 },
  name: {
    fontFamily: 'serif', fontSize: 28, marginTop: 12, letterSpacing: 1,
    textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 8,
  },
  spinner: { position: 'absolute', bottom: 70 },
});