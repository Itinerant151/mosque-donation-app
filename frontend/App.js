import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ImageBackground, Pressable, StyleSheet, View } from 'react-native';
import AboutScreen from './AboutScreen';
import CampaignsScreen from './CampaignsScreen';
import ChangePasswordScreen from './ChangePasswordScreen';
import LoginScreen from './LoginScreen';
import MosqueRegisterScreen from './MosqueRegisterScreen';
import NewCampaignScreen from './NewCampaignScreen';
import SettingsScreen from './SettingsScreen';
import SignUpScreen from './SignUpScreen';
import StartScreen from './StartScreen';
import { applyTheme, colors } from './theme';
import WelcomeScreen from './WelcomeScreen';
import ZakatScreen from './ZakatScreen';

export default function App() {
  const [page, setPage] = useState('welcome');
  const [session, setSession] = useState(null);
  const [mode, setMode] = useState('dark');
  const [tourSeen, setTourSeen] = useState(true);
  const [tour, setTour] = useState(false);
  const [settingsFrom, setSettingsFrom] = useState('start'); // where Back goes from Settings
  const goStart = () => setPage('start');

  // Remember whether this phone has already seen the tour
  useEffect(() => {
    async function checkTour() {
      try {
        setTourSeen((await SecureStore.getItemAsync('guideSeen')) === 'yes');
      } catch {
        setTourSeen(false);
      }
    }
    checkTour();
  }, []);

  async function finishTour() {
    setTour(false);
    setTourSeen(true);
    try {
      await SecureStore.setItemAsync('guideSeen', 'yes');
    } catch {
      // storage is not available (for example in a browser): the tour may show again
    }
  }

  function toggleMode() {
    const next = mode === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    setMode(next);
  }

  function openSettings() {
    setSettingsFrom(page);
    setPage('settings');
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
    if (page === 'changePassword') {
      return <ChangePasswordScreen token={session?.token} onBack={() => setPage('settings')} />;
    }
    if (page === 'about') return <AboutScreen onBack={() => setPage('settings')} />;
    if (page === 'settings') {
      return (
        <SettingsScreen
          user={session?.user}
          mode={mode}
          onToggleMode={toggleMode}
          onChangePassword={() => setPage('changePassword')}
          onGuide={() => {
            setPage('start');
            setTour(true);
          }}
          onAbout={() => setPage('about')}
          onBack={() => setPage(settingsFrom)}
        />
      );
    }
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
          tourOpen={tour}
          onTourDone={finishTour}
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
    return (
      <WelcomeScreen
        onStart={() => {
          goStart();
          if (!tourSeen) setTour(true);
        }}
      />
    );
  }

  // The welcome and start screens already have their own pictures
  const hasOwnBackground = page === 'welcome' || page === 'start';
  const showGear = page !== 'settings';

  return (
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      {hasOwnBackground ? renderPage() : (
        <ImageBackground source={require('./assets/background.png')} style={styles.fill}
          resizeMode="cover">
          <View style={[styles.fill, { backgroundColor: colors.overlay }]}>{renderPage()}</View>
        </ImageBackground>
      )}
      {showGear ? (
        <Pressable accessibilityLabel="Settings" pointerEvents={tour ? 'none' : 'auto'}
          style={[styles.gear, { backgroundColor: colors.card, borderColor: colors.goldDark }]}
          onPress={openSettings}>
          <MaterialCommunityIcons name="cog" size={22} color={colors.gold} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  gear: {
    position: 'absolute', top: 36, right: 16, width: 40, height: 40, borderRadius: 20,
    borderWidth: 1, alignItems: 'center', justifyContent: 'center',
  },
});