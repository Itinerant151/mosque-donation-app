import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import GoldButton from './GoldButton';

const FEATURES = [
  { icon: 'hand-coin', title: 'Sadaqah', text: 'Give to causes you care about.' },
  { icon: 'calculator-variant', title: 'Zakat', text: 'Calculate and give your Zakat.' },
  { icon: 'mosque', title: 'Mosques', text: 'Support approved mosques anywhere.' },
];

export default function WelcomeScreen({ onStart }) {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Image source={require('./assets/sadaqah.png')} style={styles.calligraphy}
        resizeMode="contain" />

      <View style={styles.brandRow}>
        <View style={styles.emblem}>
          <MaterialCommunityIcons name="mosque" size={30} color="#F2D27E" />
        </View>
        <View>
          <Text style={styles.brand}>SadaqahHub</Text>
          <Text style={styles.motto}>Small gifts, lasting reward.</Text>
        </View>
      </View>

      <Text style={styles.headline}>Give. Grow.{'\n'}Be Rewarded.</Text>
      <Text style={styles.intro}>
        Support your mosque with Sadaqah and Zakat, wherever you are.
      </Text>

      <GoldButton label="Get Started" onPress={onStart} />

      <Text style={styles.section}>FEATURES</Text>
      <View style={styles.cards}>
        {FEATURES.map((feature) => (
          <View key={feature.title} style={styles.card}>
            <MaterialCommunityIcons name={feature.icon} size={34} color="#F2D27E" />
            <Text style={styles.cardTitle}>{feature.title}</Text>
            <Text style={styles.cardText}>{feature.text}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0E0E0E' },
  content: { padding: 20, paddingTop: 40, paddingBottom: 60 },
  calligraphy: { width: '90%', height: undefined, aspectRatio: 1400 / 742, alignSelf: 'center' },
  brandRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 12 },
  emblem: {
    borderWidth: 1.5, borderColor: '#C99A3E', borderRadius: 14, padding: 8, marginRight: 12,
  },
  brand: { fontFamily: 'serif', fontSize: 28, color: '#F2D27E' },
  motto: { fontSize: 13, color: '#E8D5A8' },
  headline: {
    fontFamily: 'serif', fontSize: 40, lineHeight: 50, textAlign: 'center',
    color: '#F2D27E', marginTop: 28,
  },
  intro: { fontSize: 15, lineHeight: 22, textAlign: 'center', color: '#E8D5A8', marginTop: 14, marginBottom: 10 },
  section: { color: '#C99A3E', fontWeight: 'bold', letterSpacing: 1.5, marginTop: 34, marginBottom: 12 },
  cards: { flexDirection: 'row', gap: 10 },
  card: {
    flex: 1, alignItems: 'center', padding: 10, paddingVertical: 18,
    borderWidth: 1, borderColor: '#6B5427', borderRadius: 12, backgroundColor: '#171717',
  },
  cardTitle: { color: '#F2D27E', fontWeight: 'bold', fontSize: 16, marginVertical: 8 },
  cardText: { color: '#E8D5A8', fontSize: 12, lineHeight: 18, textAlign: 'center' },
});