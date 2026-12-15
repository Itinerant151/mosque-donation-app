import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image, ImageBackground, ScrollView, StyleSheet, Text, View } from 'react-native';
import GoldButton from './GoldButton';
import { colors } from './theme';

const FEATURES = [
  { icon: 'hand-coin', title: 'Sadaqah', text: 'Give to causes you care about.' },
  { icon: 'calculator-variant', title: 'Zakat', text: 'Calculate and give your Zakat.' },
  { icon: 'mosque', title: 'Mosques', text: 'Support approved mosques anywhere.' },
];

export default function WelcomeScreen({ onStart }) {
  const styles = makeStyles();

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.banner}>
        <Image source={require('./assets/sadaqah.png')} style={styles.calligraphy}
          resizeMode="contain" />
      </View>

      <View style={styles.brandRow}>
        <View style={styles.emblem}>
          <MaterialCommunityIcons name="mosque" size={30} color={colors.gold} />
        </View>
        <View>
          <Text style={styles.brand}>SadaqahHub</Text>
          <Text style={styles.motto}>Small gifts, lasting reward.</Text>
        </View>
      </View>

      <ImageBackground source={require('./assets/welcome.jpg')} style={styles.hero}
        imageStyle={styles.heroImage} resizeMode="cover">
        <View style={styles.shade}>
          <Text style={styles.headline}>Give. Grow.{'\n'}Be Rewarded.</Text>
          <Text style={styles.intro}>
            Support your mosque with Sadaqah and Zakat, wherever you are.
          </Text>
          <GoldButton label="Get Started" onPress={onStart} />
        </View>
      </ImageBackground>

      <Text style={styles.section}>FEATURES</Text>
      <View style={styles.cards}>
        {FEATURES.map((feature) => (
          <View key={feature.title} style={styles.card}>
            <MaterialCommunityIcons name={feature.icon} size={34} color={colors.gold} />
            <Text style={styles.cardTitle}>{feature.title}</Text>
            <Text style={styles.cardText}>{feature.text}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const makeStyles = () => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingTop: 84, paddingBottom: 60 },
  banner: { backgroundColor: '#0E0E0E', borderRadius: 16 },
  calligraphy: { width: '90%', height: undefined, aspectRatio: 1400 / 742, alignSelf: 'center' },
  brandRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 12 },
  emblem: {
    borderWidth: 1.5, borderColor: colors.goldDark, borderRadius: 14, padding: 8, marginRight: 12,
  },
  brand: { fontFamily: 'serif', fontSize: 28, color: colors.gold },
  motto: { fontSize: 13, color: colors.cream },
  hero: { marginTop: 24, minHeight: 420 },
  heroImage: { borderRadius: 20 },
  // Text on the photo stays light in both modes
  shade: {
    flex: 1, justifyContent: 'flex-end', padding: 18, borderRadius: 20,
    borderWidth: 1, borderColor: colors.goldDark, backgroundColor: 'rgba(14, 14, 14, 0.55)',
  },
  headline: {
    fontFamily: 'serif', fontSize: 36, lineHeight: 46, textAlign: 'center', color: '#F2D27E',
  },
  intro: { fontSize: 15, lineHeight: 22, textAlign: 'center', color: '#FFF4D6', marginTop: 12, marginBottom: 14 },
  section: { color: colors.gold, fontWeight: 'bold', letterSpacing: 1.5, marginTop: 34, marginBottom: 12 },
  cards: { flexDirection: 'row', gap: 10 },
  card: {
    flex: 1, alignItems: 'center', padding: 10, paddingVertical: 18,
    borderWidth: 1, borderColor: colors.goldDark, borderRadius: 12, backgroundColor: colors.card,
  },
  cardTitle: { color: colors.gold, fontWeight: 'bold', fontSize: 16, marginVertical: 8 },
  cardText: { color: colors.cream, fontSize: 12, lineHeight: 18, textAlign: 'center' },
});