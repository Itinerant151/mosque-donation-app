import { StyleSheet } from 'react-native';

export const colors = {
  background: '#0E0E0E',
  card: '#171717',
  gold: '#F2D27E',
  goldDark: '#6B5427',
  cream: '#E8D5A8',
  placeholder: '#8F8266',
};

export const shared = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: colors.background },
  heading: { fontFamily: 'serif', fontSize: 28, color: colors.gold, textAlign: 'center', marginBottom: 20 },
  input: {
    borderWidth: 1, borderColor: colors.goldDark, borderRadius: 10, padding: 13,
    marginBottom: 12, backgroundColor: colors.card, color: colors.cream,
  },
  message: { marginTop: 16, textAlign: 'center', color: colors.cream },
});