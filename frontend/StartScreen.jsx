import { ImageBackground, Pressable, StyleSheet, Text } from 'react-native';
import GoldButton from './GoldButton';

export default function StartScreen({ user, onCampaigns, onZakat, onNewCampaign, onSignUp, onLogin, onLogout, onRegisterMosque, onBack }) {
  return (
    <ImageBackground source={require('./assets/background.png')} style={styles.screen} resizeMode="cover">
      <Text style={styles.heading}>
        {user ? `Welcome, ${user.name}` : 'How would you like to continue?'}
      </Text>

      <GoldButton label="View campaigns" onPress={onCampaigns} />
      <GoldButton label="Zakat calculator" onPress={onZakat} />

      {user ? (
        <>
          {user.role === 'MOSQUE_ADMIN' ? (
            <GoldButton label="New campaign" onPress={onNewCampaign} />
          ) : null}
          <GoldButton label="Log out" onPress={onLogout} />
        </>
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
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#0E0E0E' },
  heading: { fontFamily: 'serif', fontSize: 24, textAlign: 'center', color: '#F2D27E', marginBottom: 16 },
  back: { color: '#E8D5A8', textAlign: 'center', marginTop: 24 },
});