import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ImageBackground, Pressable, StyleSheet, View } from 'react-native';
import CampaignsScreen from './CampaignsScreen';
import LoginScreen from './LoginScreen';
import MosqueRegisterScreen from './MosqueRegisterScreen';
import NewCampaignScreen from './NewCampaignScreen';
import SignUpScreen from './SignUpScreen';
import StartScreen from './StartScreen';
import { applyTheme, colors } from './theme';
import WelcomeScreen from './WelcomeScreen';
import ZakatScreen from './ZakatScreen';

export default function App() {
  const [page, setPage] = useState('welcome');
  const [session, setSession] = useState(null);
  const [mode, setMode] = useState('dark');
  const goStart = () => setPage('start');

  function toggleMode() {
    const next = mode === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    setMode(next);
  }

  function renderPage() {
    if (page === 'campaigns') {
      return (
        <CampaignsScreen
          token={session?.token}
          onLogin={() => setPage('login')}
          onBack={goStart}
        />
      );
    }
    if (page === 'zakat') return <ZakatScreen onBack={goStart} />;
    if (page === 'newCampaign') return <NewCampaignScreen token={session?.token} onBack={goStart} />;
    if (page === 'signup') return <SignUpScreen onBack={goStart} />;
    if (page === 'mosque') return <MosqueRegisterScreen onBack={goStart} />;
    if (page === 'login') {
      return (
        <LoginScreen
          onBack={goStart}
          onLogin={(data) => {
            setSession(data);
            goStart();
          }}
        />
      );
    }
    if (page === 'start') {
      return (
        <StartScreen
          user={session?.user}
          onCampaigns={() => setPage('campaigns')}
          onZakat={() => setPage('zakat')}
          onNewCampaign={() => setPage('newCampaign')}
          onSignUp={() => setPage('signup')}
          onLogin={() => setPage('login')}
          onLogout={() => setSession(null)}
          onRegisterMosque={() => setPage('mosque')}
          onBack={() => setPage('welcome')}
        />
      );
    }
    return <WelcomeScreen onStart={goStart} />;
  }

  // The welcome and start screens already have their own pictures
  const hasOwnBackground = page === 'welcome' || page === 'start';

  return (
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      {hasOwnBackground ? renderPage() : (
        <ImageBackground source={require('./assets/background.png')} style={styles.fill}
          resizeMode="cover">
          <View style={[styles.fill, { backgroundColor: colors.overlay }]}>{renderPage()}</View>
        </ImageBackground>
      )}
      <Pressable style={[styles.toggle, { backgroundColor: colors.card, borderColor: colors.goldDark }]}
        onPress={toggleMode}>
        <MaterialCommunityIcons name={mode === 'dark' ? 'white-balance-sunny' : 'weather-night'}
          size={22} color={colors.gold} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  toggle: {
    position: 'absolute', top: 36, right: 16, width: 40, height: 40, borderRadius: 20,
    borderWidth: 1, alignItems: 'center', justifyContent: 'center',
  },
});