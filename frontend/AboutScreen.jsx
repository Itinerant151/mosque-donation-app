import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, shared } from './theme';

const SECTIONS = [
  {
    title: 'What is it for?',
    text: 'SadaqahHub connects donors with mosques. Give Sadaqah to a mosque project or Zakat to a mosque, and keep a clear record of it.',
  },
  {
    title: 'How it works',
    text: 'Mosques register with their details and are checked by an admin before they can appear. Approved mosques post campaigns with a target, and donors see how much each has raised.',
  },
  {
    title: 'Giving',
    text: 'You pay through Paystack, which settles your gift into the mosque\'s confirmed bank account, less Paystack\'s fee. SadaqahHub keeps the record and sends you a receipt, which you can save as an image. You can also give anonymously.',
  },
  {
    title: 'Zakat',
    text: 'The calculator is a guide based on the nisab and a rate of 2.5%. Send your request to a mosque, and pay once it is approved. Please ask a knowledgeable scholar about your own situation.',
  },
  {
    title: 'For mosques',
    text: 'Add a bank account for online donations, record cash gifts, answer Zakat requests, manage members and committee access, publish events and share a monthly report.',
  },
  {
    title: 'Events and reminders',
    text: 'See upcoming events on each mosque\'s page. Set Jumu\'ah and Eid reminders and plan donations; you pay only when you choose to. Eid dates are calculated, so check your local moon sighting.',
  },
  {
    title: 'Messages',
    text: 'Donors can message a mosque with a question. Messages show whether they were sent, delivered or read, and can be edited or deleted within 15 minutes.',
  },
];

export default function AboutScreen({ onBack }) {
  const styles = makeStyles();

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.emblem}>
        <MaterialCommunityIcons name="mosque" size={36} color={colors.gold} />
      </View>
      <Text style={shared.heading}>About SadaqahHub</Text>
      <Text style={styles.motto}>Small gifts, lasting reward.</Text>

      {SECTIONS.map((section) => (
        <View key={section.title} style={styles.card}>
          <Text style={styles.title}>{section.title}</Text>
          <Text style={styles.text}>{section.text}</Text>
        </View>
      ))}

      <Text style={styles.version}>Version 1.0.0</Text>
      <Pressable onPress={onBack}>
        <Text style={shared.message}>Back</Text>
      </Pressable>
    </ScrollView>
  );
}

const makeStyles = () => StyleSheet.create({
  content: { padding: 24, paddingTop: 90, paddingBottom: 60 },
  emblem: {
    alignSelf: 'center', borderWidth: 1.5, borderColor: colors.goldDark,
    borderRadius: 16, padding: 10, marginBottom: 12,
  },
  motto: { color: colors.cream, textAlign: 'center', marginTop: -8, marginBottom: 20 },
  card: {
    borderWidth: 1, borderColor: colors.goldDark, borderRadius: 12,
    padding: 16, marginBottom: 12, backgroundColor: colors.card,
  },
  title: { fontFamily: 'serif', fontSize: 18, color: colors.gold, marginBottom: 6 },
  text: { color: colors.cream, lineHeight: 22 },
  version: { color: colors.placeholder, textAlign: 'center', marginTop: 8 },
});