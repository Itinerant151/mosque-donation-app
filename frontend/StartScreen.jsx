import { ImageBackground, Pressable, StyleSheet, Text, View } from 'react-native';
import GoldButton from './GoldButton';
import { colors } from './theme';

export default function StartScreen({ user, onCampaigns, onZakat, onNewCampaign, onSignUp, onLogin, onLogout, onRegisterMosque, onBack }) {
  return (
    <ImageBackground source={require('./assets/background.png')} style={styles.fill} resizeMode="cover">
      <View style={[styles.content, { backgroundColor: colors.startShade }]}>
        <Text style={[styles.heading, { color: colors.gold }]}>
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
          <Text style={[styles.back, { color: colors.cream }]}>Back</Text>
        </Pressable>
      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flex: 1, justifyContent: 'center', padding: 24 },
  heading: { fontFamily: 'serif', fontSize: 24, textAlign: 'center', marginBottom: 16 },
  back: { textAlign: 'center', marginTop: 24 },
});