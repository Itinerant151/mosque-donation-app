import { useEffect, useRef } from 'react';
import { Animated, Image, ImageBackground, StyleSheet, Text, View } from 'react-native';
import Loading from './Loading';

const SHOW_FOR = 2500; // how long the splash stays, in milliseconds

// The splash screen always sits on the same dark painting, so its colours are fixed and do not
// follow the light or dark theme
const GOLD = '#F2D27E';
const NAME = '#FFF1C9'; // a warm white that stands out from the golden painting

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
        {/* The dark plate behind the name keeps it readable on any part of the painting */}
        <View style={styles.plate}>
          <Text style={styles.name}>SadaqahHub</Text>
        </View>
      </Animated.View>
      <View style={styles.spinner}>
        <Loading label="" color={GOLD} textColor={NAME} />
      </View>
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
  plate: {
    marginTop: 12, paddingHorizontal: 22, paddingVertical: 8, borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  name: {
    fontFamily: 'serif', fontSize: 30, letterSpacing: 1, color: NAME,
    textShadowColor: 'rgba(0,0,0,0.9)', textShadowRadius: 10, textShadowOffset: { width: 0, height: 2 },
  },
  spinner: { position: 'absolute', bottom: 40 },
});