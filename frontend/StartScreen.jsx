import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ImageBackground, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import GoldButton from './GoldButton';
import { colors } from './theme';

// The bottom bar (Home, Campaigns, Messages, Profile, Settings) and the tour are drawn by
// App.js. This screen only keeps the things that the bottom bar does not have, and hands
// their refs to the tour through spotRefs. Log out is under Settings.
export default function StartScreen({
  user, spotRefs, onZakat, onNewCampaign, onPayouts, onMyDonations, onMembers, onCommittee, onReport,
  onEvents, onReminders, onSignUp, onLogin, onRegisterMosque,
}) {
  const isMosque = user?.role === 'MOSQUE_ADMIN';

  const tiles = isMosque ? [
    ['newCampaign', 'plus-circle-outline', 'New campaign', onNewCampaign],
    ['payouts', 'bank-outline', 'Bank account', onPayouts],
    ['report', 'chart-bar', 'Monthly report', onReport],
    ['events', 'calendar-star', 'Events', onEvents],
    ['members', 'account-group-outline', 'Members', onMembers],
    ['committee', 'account-tie-outline', 'Committee', onCommittee],
    ['reminders', 'bell-outline', 'Reminders', onReminders],
  ] : [
    ['zakat', 'calculator-variant-outline', 'Zakat calculator', onZakat],
    ['myDonations', 'receipt', 'My donations', onMyDonations],
  ];

  // Wraps a visitor's button so the tour can find where it is on the screen
  const spot = (key, label, onPress) => (
    <View ref={spotRefs[key]} collapsable={false} style={styles.spot}>
      <GoldButton label={label} onPress={onPress} />
    </View>
  );

  return (
    <ImageBackground source={require('./assets/background.png')} style={styles.fill} resizeMode="cover">
      <ScrollView style={{ backgroundColor: colors.startShade }} contentContainerStyle={styles.content}>
        <Text style={[styles.heading, { color: colors.gold }]}>
          {user ? `Welcome, ${user.mosqueName || user.name}` : 'How would you like to continue?'}
        </Text>

        {user ? (
          <View style={styles.grid}>
            {tiles.map(([key, icon, label, onPress]) => (
              <Pressable key={key} ref={spotRefs[key]} collapsable={false} onPress={onPress}
                accessibilityRole="button" accessibilityLabel={label}
                style={({ pressed }) => [styles.tile, pressed && styles.pressed]}>
                <View style={[styles.icon,
                  { borderColor: colors.goldDark, backgroundColor: colors.card }]}>
                  <MaterialCommunityIcons name={icon} size={30} color={colors.gold} />
                </View>
                <Text style={[styles.label, { color: colors.cream }]}>{label}</Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <>
            {spot('login', 'Log in', onLogin)}
            {spot('signUp', 'Create donor account', onSignUp)}
            {spot('mosque', 'Register a mosque', onRegisterMosque)}
          </>
        )}
      </ScrollView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, width: '100%' },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  heading: { fontFamily: 'serif', fontSize: 24, textAlign: 'center', marginBottom: 24 },
  grid: {
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center',
    width: '100%', maxWidth: 360, alignSelf: 'center',
  },
  tile: { width: '33.33%', alignItems: 'center', paddingVertical: 10 },
  pressed: { opacity: 0.6 },
  icon: {
    width: 64, height: 64, borderRadius: 18, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center', marginBottom: 6,
  },
  label: { fontSize: 13, textAlign: 'center' },
  spot: { width: '100%', maxWidth: 300, alignSelf: 'center' },
});