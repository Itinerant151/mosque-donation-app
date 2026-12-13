import { ArefRuqaa_700Bold, useFonts } from '@expo-google-fonts/aref-ruqaa';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export default function WelcomeScreen({ onStart, onSignUp }) {
  const [fontsLoaded, fontError] = useFonts({ ArefRuqaa_700Bold });

  if (!fontsLoaded && !fontError) return <View style={styles.screen} />;

  return (
    <View style={styles.screen}>
      <Text style={styles.arabic}>صَدَقَة</Text>
      <Text style={styles.title}>SadaqahHub</Text>
      <Text style={styles.motto}>Small gifts, lasting reward.</Text>
      <Pressable style={styles.button} onPress={onStart}>
        <Text style={styles.buttonText}>View campaigns</Text>
      </Pressable>
      <Pressable onPress={onSignUp}>
        <Text style={styles.link}>Create account</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#0B3D2E' },
  arabic: { fontFamily: 'ArefRuqaa_700Bold', fontSize: 72, lineHeight: 130, color: '#D4AF37' },
  title: { fontSize: 28, fontWeight: 'bold', color: '#F8F4E9', marginBottom: 8 },
  motto: { fontSize: 16, fontStyle: 'italic', color: '#F8F4E9', marginBottom: 40 },
  button: { backgroundColor: '#D4AF37', paddingVertical: 14, paddingHorizontal: 32, borderRadius: 8 },
  buttonText: { fontSize: 16, fontWeight: 'bold', color: '#0B3D2E' },
  link: { fontSize: 16, color: '#F8F4E9', marginTop: 20, textDecorationLine: 'underline' },
});