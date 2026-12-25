import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import confirm from './confirm';
import { colors, shared } from './theme';

export default function SettingsScreen({
  user, mode, onToggleMode, onChangePassword, onGuide, onAbout, onSchedules, onLogout,
}) {
  const styles = makeStyles();
  const dark = mode === 'dark';

  function askLogout() {
    confirm('Log out', 'Are you sure you want to log out?', onLogout);
  }

  const rows = [
    ...(user ? [
      { icon: 'calendar-check', label: 'My schedules and reminders', onPress: onSchedules },
      { icon: 'lock-reset', label: 'Change password', onPress: onChangePassword },
    ] : []),
    { icon: 'compass-outline', label: 'How to use SadaqahHub', onPress: onGuide },
    { icon: 'information-outline', label: 'About', onPress: onAbout },
    ...(user ? [{ icon: 'logout', label: 'Log out', onPress: askLogout }] : []),
  ];

  return (
    <View style={[shared.screen, styles.top]}>
      <Text style={shared.heading}>Settings</Text>
      {rows.map((row) => (
        <Pressable key={row.label} style={styles.row} onPress={row.onPress}>
          <MaterialCommunityIcons name={row.icon} size={24} color={colors.gold} />
          <Text style={styles.label}>{row.label}</Text>
          <MaterialCommunityIcons name="chevron-right" size={24} color={colors.placeholder} />
        </Pressable>
      ))}
      {/* Sun or moon at the top right, level with the Back button. It comes last
          so that nothing on the page covers it. */}
      <Pressable style={styles.mode} onPress={onToggleMode} accessibilityRole="button"
        accessibilityLabel={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
        <MaterialCommunityIcons name={dark ? 'white-balance-sunny' : 'weather-night'}
          size={22} color={colors.gold} />
      </Pressable>
    </View>
  );
}

const makeStyles = () => StyleSheet.create({
  top: { justifyContent: 'flex-start', paddingTop: 90 },
  mode: {
    position: 'absolute', zIndex: 10, elevation: 10, top: 36, right: 16, width: 40, height: 40, borderRadius: 20,
    borderWidth: 1, borderColor: colors.goldDark, backgroundColor: colors.card,
    alignItems: 'center', justifyContent: 'center',
  },
  row: {
    flexDirection: 'row', alignItems: 'center', padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: colors.goldDark, borderRadius: 12,
    backgroundColor: colors.card,
  },
  label: { flex: 1, marginLeft: 14, fontSize: 16, color: colors.cream },
});