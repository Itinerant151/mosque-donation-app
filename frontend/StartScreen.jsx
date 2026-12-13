import { Pressable, StyleSheet, Text, View } from 'react-native';
import GoldButton from './GoldButton';

export default function StartScreen({ user, onCampaigns, onSignUp, onLogin, onLogout, onRegisterMosque, onBack }) {
  return (
    <View style={styles.screen}>
      <Text style={styles.heading}>
        {user ? `Welcome, ${user.name} (${user.role})` : 'How would you like to continue?'}
      </Text>

      <GoldButton label="View campaigns" onPress={onCampaigns} />

      {user ? (
        <GoldButton label="Log out" onPress={onLogout} />
      ) : (
        <>
          <GoldButton label="Log in" onPress={onLogin} />
          <GoldButton label="Create donor account" onPress={onSignUp} />
          <GoldButton label="Register a mosque" onPress={onRegisterMosque} />
        </>
      )}

      <Pressable onPress={onBack}>
        <Text style={styles.back}>Back</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#0E0E0E' },
  heading: { fontFamily: 'serif', fontSize: 22, textAlign: 'center', color: '#F2D27E', marginBottom: 16 },
  back: { color: '#E8D5A8', textAlign: 'center', marginTop: 24 },
});