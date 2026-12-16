import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { BackHandler, ImageBackground, Pressable, StyleSheet, View } from 'react-native';
import AboutScreen from './AboutScreen';
import CampaignsScreen from './CampaignsScreen';
import ChangePasswordScreen from './ChangePasswordScreen';
import DonationHistoryScreen from './DonationHistoryScreen';
import LoginScreen from './LoginScreen';
import MosqueCampaignsScreen from './MosqueCampaignsScreen';
import MosqueRegisterScreen from './MosqueRegisterScreen';
import NewCampaignScreen from './NewCampaignScreen';
import PayoutScreen from './PayoutScreen';
import ProfileScreen from './ProfileScreen';
import SettingsScreen from './SettingsScreen';
import SignUpScreen from './SignUpScreen';
import SplashScreen from './SplashScreen';
import StartScreen from './StartScreen';
import { applyTheme, colors } from './theme';
import WelcomeScreen from './WelcomeScreen';
import ZakatScreen from './ZakatScreen';

// Each account has its own "tour seen" flag; visitors who are not logged in share one
function guideKey(data) {
  const who = data?.user?.id ?? data?.user?.email;
  if (who === undefined || who === null) return 'guideSeen';
  // SecureStore keys may only contain letters, digits, ".", "-" and "_"
  return `guideSeen_${String(who).replace(/[^A-Za-z0-9._-]/g, '_')}`;
}

export default function App() {
  const [page, setPage] = useState('splash');
  const [session, setSession] = useState(null);
  const [mode, setMode] = useState('dark');
  const [tourSeen, setTourSeen] = useState(true);
  const [tour, setTour] = useState(false);
  const [settingsFrom, setSettingsFrom] = useState('start'); // where Back goes from Settings
  const goStart = () => setPage('start');

  // Remember whether this phone has already shown the tour to a visitor who is not logged in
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

  // Makes the phone's Back button move between screens instead of closing the app
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (tour) {
        finishTour();
        return true;
      }
      if (page === 'splash' || page === 'welcome') return false; // let the phone leave the app
      if (page === 'start') setPage('welcome');
      else if (page === 'settings') setPage(settingsFrom);
      else if (page === 'changePassword' || page === 'about') setPage('settings');
      else goStart();
      return true;
    });
    return () => subscription.remove();
  }, [page, tour, settingsFrom, session]);

  async function finishTour() {
    setTour(false);
    setTourSeen(true);
    try {
      await SecureStore.setItemAsync(guideKey(session), 'yes');
    } catch {
      // storage is not available (for example in a browser): the tour may show again
    }
  }

  // After logging in, show the tour if this account has not seen it yet
  async function handleLogin(data) {
    setSession(data);
    goStart();
    let seen = false;
    try {
      seen = (await SecureStore.getItemAsync(guideKey(data))) === 'yes';
    } catch {
      seen = false;
    }
    if (!seen) setTour(true);
  }

  // Keeps the welcome message in step when the person edits their name
  function handleNameChanged(name) {
    setSession((current) => (current ? { ...current, user: { ...current.user, name } } : current));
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
    if (page === 'splash') return <SplashScreen onFinish={() => setPage('welcome')} />;
    if (page === 'campaigns') {
      return (
        <CampaignsScreen
          token={session?.token}
          user={session?.user}
          onLogin={() => setPage('login')}
          onBack={goStart}
        />
      );
    }
    if (page === 'zakat') return <ZakatScreen onBack={goStart} />;
    if (page === 'newCampaign') return <NewCampaignScreen token={session?.token} onBack={goStart} />;
    if (page === 'myCampaigns') {
      return <MosqueCampaignsScreen token={session?.token} onBack={goStart} />;
    }
    if (page === 'payouts') {
      return <PayoutScreen token={session?.token} onBack={goStart} />;
    }
    if (page === 'myDonations') {
      return <DonationHistoryScreen token={session?.token} onBack={goStart} />;
    }
    if (page === 'profile') {
      return (
        <ProfileScreen
          token={session?.token}
          onNameChanged={handleNameChanged}
          onBack={goStart}
        />
      );
    }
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
          onLogin={handleLogin}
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
          onMyCampaigns={() => setPage('myCampaigns')}
          onPayouts={() => setPage('payouts')}
          onMyDonations={() => setPage('myDonations')}
          onProfile={() => setPage('profile')}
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

  // The splash, welcome and start screens already have their own pictures
  const hasOwnBackground = page === 'splash' || page === 'welcome' || page === 'start';
  const showGear = page !== 'settings' && page !== 'splash';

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