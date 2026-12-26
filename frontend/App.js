import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import {
  BackHandler, ImageBackground, Keyboard, Pressable, StyleSheet, Text, View,
} from 'react-native';
import AboutScreen from './AboutScreen';
import CampaignsScreen from './CampaignsScreen';
import ChangePasswordScreen from './ChangePasswordScreen';
import ChatScreen from './ChatScreen';
import { API_URL } from './config';
import DonationHistoryScreen from './DonationHistoryScreen';
import EventsScreen from './EventsScreen';
import LoginScreen from './LoginScreen';
import MessagesScreen from './MessagesScreen';
import MosqueCampaignsScreen from './MosqueCampaignsScreen';
import MosqueRegisterScreen from './MosqueRegisterScreen';
import MosqueScreen from './MosqueScreen';
import NewCampaignScreen from './NewCampaignScreen';
import PayoutScreen from './PayoutScreen';
import ProfileScreen from './ProfileScreen';
import ReceiptScreen from './ReceiptScreen';
import SettingsScreen from './SettingsScreen';
import SignUpScreen from './SignUpScreen';
import SplashScreen from './SplashScreen';
import SpotlightTour from './SpotlightTour';
import CommitteeScreen from './CommitteeScreen';
import MembersScreen from './MembersScreen';
import ReportScreen from './ReportScreen';
import { ConfirmHost } from './confirm';
import MySchedulesScreen from './MySchedulesScreen';
import RemindersScreen from './RemindersScreen';
import { applyReminders, onReminderTap } from './reminders';
import StartScreen from './StartScreen';
import { applyTheme, colors } from './theme';
import { buildTourSteps } from './tourSteps';
import WelcomeScreen from './WelcomeScreen';
import ZakatRequestsScreen from './ZakatRequestsScreen';
import ZakatScreen from './ZakatScreen';

// The part of a storage key that tells accounts apart; visitors who are not logged in share one
function accountPart(data) {
  const who = data?.user?.id ?? data?.user?.email;
  if (who === undefined || who === null) return null;
  // SecureStore keys may only contain letters, digits, ".", "-" and "_"
  return String(who).replace(/[^A-Za-z0-9._-]/g, '_');
}

// Each account has its own "tour seen" flag; visitors who are not logged in share one
function guideKey(data) {
  const who = accountPart(data);
  return who === null ? 'guideSeen' : `guideSeen_${who}`;
}

// Each account has its own saved settings; visitors who are not logged in share one
function settingsKey(data) {
  const who = accountPart(data);
  return who === null ? 'settings_guest' : `settings_${who}`;
}

// Reads the saved settings of an account (or of the visitor when data is null)
async function loadSettings(data) {
  try {
    const saved = await SecureStore.getItemAsync(settingsKey(data));
    const settings = saved ? JSON.parse(saved) : null;
    if (settings && (settings.mode === 'dark' || settings.mode === 'light')) return settings;
    return null;
  } catch {
    return null;
  }
}

async function saveSettings(data, settings) {
  try {
    await SecureStore.setItemAsync(settingsKey(data), JSON.stringify(settings));
  } catch {
    // storage is not available (for example in a browser): the settings are not kept
  }
}

// The buttons on the bottom panel; they depend on who is using the app
function tabsFor(user) {
  const home = { key: 'start', label: 'Home', icon: 'home-outline' };
  const campaigns = { key: 'campaigns', label: 'Campaigns', icon: 'heart-outline' };
  const messages = { key: 'messages', label: 'Messages', icon: 'message-text-outline' };
  const profile = { key: 'profile', label: 'Profile', icon: 'account-outline' };
  const settings = { key: 'settings', label: 'Settings', icon: 'cog-outline' };

  if (!user) {
    return [home, campaigns, { key: 'zakat', label: 'Zakat', icon: 'calculator' }, settings];
  }
  if (user.role === 'MOSQUE_ADMIN') {
    // For a mosque account the Zakat button opens the requests it has received
    const zakatRequests = { key: 'zakat', label: 'Zakat', icon: 'hand-coin-outline' };
    return [home, { ...campaigns, key: 'myCampaigns' }, zakatRequests, messages, profile, settings];
  }
  if (user.role === 'DONOR') {
    const schedule = { key: 'reminders', label: 'Schedule', icon: 'calendar-clock-outline' };
    return [home, campaigns, schedule, messages, profile, settings];
  }
  return [home, profile, settings];
}

// Pages that belong under a button of the panel light up that button
function tabForPage(page) {
  if (page === 'changePassword' || page === 'about' || page === 'schedules') return 'settings';
  if (page === 'chat') return 'messages';
  if (page === 'mosquePage') return 'campaigns';
  if (page === 'zakatRequests') return 'zakat';
  if (page === 'members' || page === 'committee' || page === 'report' || page === 'events') return 'start';
  return page;
}

// Pages where the bottom panel would only get in the way
const NO_PANEL = ['splash', 'welcome', 'login', 'signup', 'mosque', 'chat'];

function AppContent() {
  const [page, setPage] = useState('splash');
  const [session, setSession] = useState(null);
  const [mode, setMode] = useState('dark');
  const [tourSeen, setTourSeen] = useState(true);
  const [tour, setTour] = useState(false);
  const [receiptId, setReceiptId] = useState(null);
  const [chat, setChat] = useState(null); // { id, name } of the open conversation
  const [mosquePage, setMosquePage] = useState(null); // { id, name } of the mosque being viewed
  const [unread, setUnread] = useState(0);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  // The pages you passed through, so Back returns to the page you just left
  const [trail, setTrail] = useState([]);
  // A screen with steps of its own (a form inside a page) registers a function here. Back
  // calls it first; it returns true when it stepped back inside the screen.
  const innerBack = useRef(null);
  const registerBack = (handler) => { innerBack.current = handler; };

  // Opens a page and remembers where you came from. Opening a page that is already in the
  // trail (Home, say) drops everything after it, so the trail never loops or grows forever.
  function go(next) {
    if (next === page) return;
    setTrail((visited) => {
      const at = visited.lastIndexOf(next);
      return (at >= 0 ? visited.slice(0, at) : [...visited, page]).slice(-30);
    });
    setPage(next);
  }

  // After logging in or out the old trail is no longer valid, so start from Home again
  function restart() {
    setTrail(['welcome']);
    setPage('start');
  }

  // Spots the tour can point at: the home page buttons, the bottom bar, each of its buttons
  // and the Back button
  const spotRefs = useRef({
    zakat: { current: null }, newCampaign: { current: null }, payouts: { current: null },
    myDonations: { current: null }, login: { current: null }, signUp: { current: null },
    mosque: { current: null }, report: { current: null }, events: { current: null },
    members: { current: null }, committee: { current: null }, reminders: { current: null },
  }).current;
  const backRef = useRef(null);
  const panelRef = useRef(null);
  const tabRefs = useRef({}).current;
  function tabRef(key) {
    if (!tabRefs[key]) tabRefs[key] = { current: null };
    return tabRefs[key];
  }

  function applyMode(next) {
    applyTheme(next);
    setMode(next);
  }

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

  // Bring back the settings a visitor chose before logging in
  useEffect(() => {
    loadSettings(null).then((saved) => {
      if (saved) applyMode(saved.mode);
    });
  }, []);

  // Schedules this account's reminders after login, and removes them after logout
  useEffect(() => {
    applyReminders(session?.user).catch(() => {});
  }, [session?.token]);

  // Tapping a reminder opens the Reminders page, where the donor taps Pay now
  useEffect(() => onReminderTap(() => {
    if (session) setPage('schedules');
  }), [session]);

  // The bottom panel gives way to the keyboard
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // Counts the messages that have not been read yet, for the badge on the Messages button
  useEffect(() => {
    if (!session?.token) {
      setUnread(0);
      return undefined;
    }
    let stopped = false;
    async function check() {
      try {
        const response = await fetch(`${API_URL}/api/messages/unread`, {
          headers: { Authorization: `Bearer ${session.token}` },
        });
        if (response.ok && !stopped) setUnread((await response.json()).count);
      } catch {
        // no answer right now: the badge keeps its last number
      }
    }
    check();
    const timer = setInterval(check, 20000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [session?.token, page]);

  // One place that decides where Back goes; the phone's Back button and the on-screen
  // Back button both use it. Back returns to the page you came from; with no trail it
  // falls back to Home (and from Home to the welcome page).
  function goBack() {
    if (tour) {
      finishTour();
      return true;
    }
    if (page === 'splash' || page === 'welcome') return false; // let the phone leave the app
    if (innerBack.current && innerBack.current()) return true;
    const previous = trail[trail.length - 1];
    if (previous && previous !== 'splash') {
      setTrail(trail.slice(0, -1));
      setPage(previous);
    } else {
      setPage(page === 'start' ? 'welcome' : 'start');
    }
    return true;
  }

  // Makes the phone's Back button move between screens instead of closing the app
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', goBack);
    return () => subscription.remove();
  }, [page, tour, session, trail]);

  async function finishTour() {
    setTour(false);
    setTourSeen(true);
    try {
      await SecureStore.setItemAsync(guideKey(session), 'yes');
    } catch {
      // storage is not available (for example in a browser): the tour may show again
    }
  }

  // After logging in, bring back this account's settings and show the tour if it has not
  // been seen yet
  async function handleLogin(data) {
    setSession(data);
    restart();

    // A new account keeps what the phone is showing and saves it as its own starting point
    const saved = await loadSettings(data);
    if (saved) applyMode(saved.mode);
    else await saveSettings(data, { mode });

    let seen = false;
    try {
      seen = (await SecureStore.getItemAsync(guideKey(data))) === 'yes';
    } catch {
      seen = false;
    }
    if (!seen) setTour(true);
  }

  // Logging out goes back to the visitor's settings; the account's own are kept for next time
  async function handleLogout() {
    setSession(null);
    restart();
    const saved = await loadSettings(null);
    applyMode(saved ? saved.mode : 'dark');
  }

  // Keeps the welcome message and profile details in step when the person edits them
  function handleProfileChanged(changes) {
    setSession((current) => (
      current ? { ...current, user: { ...current.user, ...changes } } : current
    ));
  }

  function toggleMode() {
    const next = mode === 'dark' ? 'light' : 'dark';
    applyMode(next);
    saveSettings(session, { mode: next });
  }

  function openChat(id, name) {
    setChat({ id, name });
    go('chat');
  }

  // The public page of a mosque ('mosque' is the registration page, so this one is mosquePage)
  function openMosque(id, name) {
    setMosquePage({ id, name });
    go('mosquePage');
  }

  function renderPage() {
    if (page === 'splash') return <SplashScreen onFinish={() => setPage('welcome')} />;
    if (page === 'campaigns') {
      return (
        <CampaignsScreen
          token={session?.token}
          user={session?.user}
          onLogin={() => go('login')}
          onOpenChat={openChat}
          onOpenMosque={openMosque}
        />
      );
    }
    if (page === 'zakat') {
      // A mosque account sees the Zakat requests sent to it; everyone else gets the calculator
      if (session?.user?.role === 'MOSQUE_ADMIN') {
        return (
          <ZakatRequestsScreen
            token={session?.token}
            user={session?.user}
            onBack={goBack}
            registerBack={registerBack}
          />
        );
      }
      return (
        <ZakatScreen
          token={session?.token}
          user={session?.user}
          onBack={goBack}
          onLogin={() => go('login')}
          onOpenRequests={() => go('zakatRequests')}
          registerBack={registerBack}
        />
      );
    }
    if (page === 'zakatRequests') {
      return (
        <ZakatRequestsScreen
          token={session?.token}
          user={session?.user}
          onBack={goBack}
          registerBack={registerBack}
        />
      );
    }
    if (page === 'report') {
      return <ReportScreen token={session?.token} onBack={goBack} />;
    }
    if (page === 'events') return <EventsScreen token={session?.token} />;
    if (page === 'schedules') {
      return (
        <MySchedulesScreen token={session?.token} user={session?.user} onOpenChat={openChat} />
      );
    }
    if (page === 'reminders') {
      return <RemindersScreen token={session?.token} user={session?.user} onOpenChat={openChat} />;
    }
    if (page === 'members') {
      return <MembersScreen token={session?.token} onBack={goBack} registerBack={registerBack} />;
    }
    if (page === 'committee') {
      return <CommitteeScreen token={session?.token} onBack={goBack} registerBack={registerBack} />;
    }
    if (page === 'newCampaign') return <NewCampaignScreen token={session?.token} onBack={goBack} />;
    if (page === 'myCampaigns') {
      return (
        <MosqueCampaignsScreen
          token={session?.token}
          onBack={goBack}
          registerBack={registerBack}
        />
      );
    }
    if (page === 'payouts') {
      return <PayoutScreen token={session?.token} onBack={goBack} />;
    }
    if (page === 'messages') {
      return (
        <MessagesScreen
          token={session?.token}
          user={session?.user}
          onOpenChat={openChat}
          registerBack={registerBack}
        />
      );
    }
    if (page === 'mosquePage') {
      return (
        <MosqueScreen
          token={session?.token}
          user={session?.user}
          id={mosquePage?.id}
          name={mosquePage?.name}
          onLogin={() => go('login')}
          onOpenChat={openChat}
        />
      );
    }
    if (page === 'chat') {
      return <ChatScreen token={session?.token} id={chat?.id} name={chat?.name} />;
    }
    if (page === 'myDonations') {
      return (
        <DonationHistoryScreen
          token={session?.token}
          onBack={goBack}
          onOpenReceipt={(id) => {
            setReceiptId(id);
            go('receipt');
          }}
        />
      );
    }
    if (page === 'receipt') {
      return (
        <ReceiptScreen
          token={session?.token}
          id={receiptId}
          onBack={goBack}
        />
      );
    }
    if (page === 'profile') {
      return (
        <ProfileScreen
          token={session?.token}
          onProfileChanged={handleProfileChanged}
          onBack={goBack}
        />
      );
    }
    if (page === 'changePassword') {
      return <ChangePasswordScreen token={session?.token} onBack={goBack} />;
    }
    if (page === 'about') return <AboutScreen onBack={goBack} />;
    if (page === 'settings') {
      return (
        <SettingsScreen
          user={session?.user}
          onLogout={handleLogout}
          mode={mode}
          onToggleMode={toggleMode}
          onChangePassword={() => go('changePassword')}
          onGuide={() => {
            go('start');
            setTour(true);
          }}
          onAbout={() => go('about')}
          onSchedules={() => go('schedules')}
        />
      );
    }
    if (page === 'signup') return <SignUpScreen onBack={goBack} />;
    if (page === 'mosque') return <MosqueRegisterScreen onBack={goBack} />;
    if (page === 'login') {
      return (
        <LoginScreen
          onBack={goBack}
          onLogin={handleLogin}
          registerBack={registerBack}
        />
      );
    }
    if (page === 'start') {
      return (
        <StartScreen
          user={session?.user}
          spotRefs={spotRefs}
          onZakat={() => go('zakat')}
          onNewCampaign={() => go('newCampaign')}
          onPayouts={() => go('payouts')}
          onMyDonations={() => go('myDonations')}
          onMembers={() => go('members')}
          onCommittee={() => go('committee')}
          onReport={() => go('report')}
          onEvents={() => go('events')}
          onReminders={() => go('reminders')}
          onSignUp={() => go('signup')}
          onLogin={() => go('login')}
          onRegisterMosque={() => go('mosque')}
        />
      );
    }
    return (
      <WelcomeScreen
        onStart={() => {
          go('start');
          if (!tourSeen) setTour(true);
        }}
      />
    );
  }

  // The splash, welcome and start screens already have their own pictures
  const hasOwnBackground = page === 'splash' || page === 'welcome' || page === 'start';
  // Back sits at the top left of every page except the first two, so a long page never
  // needs scrolling to go back
  const showBack = page !== 'splash' && page !== 'welcome';
  const showPanel = !NO_PANEL.includes(page) && !keyboardOpen;
  const tabs = tabsFor(session?.user);
  const wanted = tabForPage(page);
  const current = tabs.some((tab) => tab.key === wanted) ? wanted : 'start';
  const tourSteps = tour && page === 'start'
    ? buildTourSteps({ user: session?.user, spots: spotRefs, tabs, tabRef, backRef, panelRef })
    : [];

  return (
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      {/* A tap on an empty part of any page puts the keyboard away */}
      <Pressable style={styles.fill} onPress={Keyboard.dismiss} accessible={false}>
        {hasOwnBackground ? renderPage() : (
          <ImageBackground source={require('./assets/background.png')} style={styles.fill}
            resizeMode="cover">
            <View style={[styles.fill, { backgroundColor: colors.overlay }]}>{renderPage()}</View>
          </ImageBackground>
        )}
        {showBack ? (
          <Pressable ref={backRef} collapsable={false} accessibilityLabel="Back"
            pointerEvents={tour ? 'none' : 'auto'}
            style={[styles.back, { backgroundColor: colors.card, borderColor: colors.goldDark }]}
            onPress={goBack}>
            <MaterialCommunityIcons name="arrow-left" size={22} color={colors.gold} />
          </Pressable>
        ) : null}
      </Pressable>
      {showPanel ? (
        <View ref={panelRef} collapsable={false} pointerEvents={tour ? 'none' : 'auto'}
          style={[styles.panel, { backgroundColor: colors.card, borderTopColor: colors.goldDark }]}>
          {tabs.map((tab) => {
            const on = tab.key === current;
            const tint = on ? colors.gold : colors.placeholder;
            return (
              <Pressable key={tab.key} ref={tabRef(tab.key)} collapsable={false}
                accessibilityLabel={tab.label} accessibilityState={{ selected: on }}
                style={styles.tab} onPress={() => go(tab.key)}>
                {/* Gold bar on the top edge of the panel above the page you are on */}
                <View style={[styles.indicator, on && { backgroundColor: colors.gold }]} />
                <View style={styles.iconWrap}>
                  {/* Soft gold pill behind the icon of the page you are on */}
                  {on ? (
                    <View style={[styles.pill, { backgroundColor: colors.gold }]} />
                  ) : null}
                  <MaterialCommunityIcons name={tab.icon} size={24} color={tint} />
                  {tab.key === 'messages' && unread > 0 ? (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={[styles.tabLabel, { color: tint },
                  on && styles.tabLabelOn]}>{tab.label}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {tourSteps.length > 0 ? <SpotlightTour steps={tourSteps} onDone={finishTour} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  back: {
    position: 'absolute', top: 36, left: 16, width: 40, height: 40, borderRadius: 20,
    borderWidth: 1, alignItems: 'center', justifyContent: 'center',
  },
  panel: {
    flexDirection: 'row', borderTopWidth: 1, paddingTop: 8, paddingBottom: 14,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  indicator: {
    position: 'absolute', top: -9, width: 32, height: 3, borderRadius: 2,
    backgroundColor: 'transparent',
  },
  iconWrap: {
    width: 52, height: 30, alignItems: 'center', justifyContent: 'center',
  },
  pill: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 15, opacity: 0.2,
  },
  tabLabel: { fontSize: 11, marginTop: 2 },
  tabLabelOn: { fontWeight: 'bold' },
  badge: {
    position: 'absolute', top: -2, right: 2, minWidth: 16, height: 16, borderRadius: 8,
    paddingHorizontal: 3, backgroundColor: '#C0392B', alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: 'bold' },
});

export default function App() {
  return (
    <>
      <AppContent />
      <ConfirmHost />
    </>
  );
}