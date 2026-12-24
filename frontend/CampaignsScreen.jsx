import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator, AppState, FlatList, Modal, Platform, Pressable, ScrollView, StyleSheet,
  Switch, Text, TextInput, View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { API_URL } from './config';
import GoldButton from './GoldButton';
import Loading, { Status } from './Loading';
import { colors, shared } from './theme';

// Updates show the date only
function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString();
}

export function CampaignCard({ item, token, user, onLogin, onPaid, onOpenChat, onOpenMosque,
  initialAmount }) {
  const [amount, setAmount] = useState(initialAmount || '');
  const [anonymous, setAnonymous] = useState(false);
  const [paymentUrl, setPaymentUrl] = useState('');
  const [webUrl, setWebUrl] = useState(''); // the payment page shown inside the app
  const [reference, setReference] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [updates, setUpdates] = useState(null); // null until they have been loaded once
  const [showUpdates, setShowUpdates] = useState(false);
  const [updatesBusy, setUpdatesBusy] = useState(false);
  const styles = makeStyles();

  const raised = item.raised || 0;
  const percent = Math.min(100, (raised / item.targetAmount) * 100);
  const returnUrl = Linking.createURL('donation');

  // Asks our server whether the payment has gone through
  async function checkPayment() {
    if (!reference) return;
    try {
      const response = await fetch(`${API_URL}/api/donations/${reference}/status`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) return;
      const { status } = await response.json();
      if (status === 'SUCCESS') {
        setWaiting(false);
        setReference('');
        // The screen shows the thank-you, because this card may disappear if the target is reached
        onPaid('JazakAllahu Khayran. Your donation has been received.');
      } else if (status === 'FAILED') {
        setWaiting(false);
        setReference('');
        setMessage('The payment failed. Please try again.');
      }
    } catch {
      // no connection right now: try again at the next check
    }
  }

  // While a payment is pending, check every few seconds and when the app comes back
  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setInterval(checkPayment, 3000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') checkPayment();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [waiting, reference]);

  async function donate() {
    if (busy) return;
    const value = Number(amount.replace(/,/g, ''));
    if (!value || value < 100) {
      setMessage('Enter an amount of at least ₦100.');
      return;
    }
    setBusy(true);
    setMessage('Please wait...');
    try {
      const response = await fetch(`${API_URL}/api/donations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ campaignId: item.id, amount: value, returnUrl, anonymous }),
      });
      if (response.status === 401) {
        setMessage('Please log in again.');
        return;
      }
      if (response.status === 403) {
        setMessage('Only donor accounts can donate.');
        return;
      }
      if (response.status === 423) {
        setMessage('This mosque cannot receive online donations yet. Its bank account is waiting to be confirmed.');
        return;
      }
      if (response.status === 409) {
        setMessage('This campaign has just reached its target.');
        return;
      }
      if (!response.ok) {
        setMessage('Could not start the donation.');
        return;
      }
      const data = await response.json();
      setPaymentUrl(data.paymentUrl);
      setReference(data.reference);
      setMessage('');
    } catch {
      setMessage('Cannot reach the server.');
    } finally {
      setBusy(false);
    }
  }

  async function openPayment() {
    setWaiting(true);
    setMessage('');
    const url = paymentUrl;
    setPaymentUrl('');
    setAmount('');
    if (Platform.OS === 'web') {
      // A browser has no in-app window, so open a new tab
      try {
        await WebBrowser.openBrowserAsync(url);
      } catch {
        setWaiting(false);
        setMessage('Could not open the payment page.');
      }
      return;
    }
    setWebUrl(url);
  }

  // The donor finished or closed the payment window
  function closePayment() {
    setWebUrl('');
    checkPayment();
  }

  // Opens (or starts) the donor's conversation with this campaign's mosque
  async function messageMosque() {
    if (busy) return;
    setBusy(true);
    setMessage('Please wait...');
    try {
      const response = await fetch(`${API_URL}/api/messages/conversations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ campaignId: item.id }),
      });
      if (response.status === 401) {
        setMessage('Please log in again.');
        return;
      }
      if (!response.ok) {
        setMessage('Could not open the conversation.');
        return;
      }
      const data = await response.json();
      setMessage('');
      onOpenChat(data.id, item.mosqueName);
    } catch {
      setMessage('Cannot reach the server.');
    } finally {
      setBusy(false);
    }
  }

  // Shows or hides the mosque's progress notes; they load the first time they are opened
  async function toggleUpdates() {
    if (showUpdates) {
      setShowUpdates(false);
      return;
    }
    setShowUpdates(true);
    if (updates !== null || updatesBusy) return;
    setUpdatesBusy(true);
    try {
      const response = await fetch(`${API_URL}/api/campaigns/${item.id}/updates`);
      if (!response.ok) throw new Error();
      setUpdates(await response.json());
    } catch {
      setShowUpdates(false);
      setMessage('Could not load the updates.');
    } finally {
      setUpdatesBusy(false);
    }
  }

  const isCallback = (url) => url.includes('/api/donations/callback');

  function renderAction() {
    if (!token) return <GoldButton label="Log in to donate" onPress={onLogin} />;
    // Mosques receive donations; they do not give them
    if (user && user.role !== 'DONOR') {
      return <Text style={styles.hint}>Only donor accounts can donate.</Text>;
    }
    if (waiting) {
      return (
        <View style={styles.loading}>
          <Loading label="Please wait..." />
          <Text style={styles.hint}>Waiting for your payment to be confirmed.</Text>
          <Pressable onPress={() => setWaiting(false)}>
            <Text style={styles.cancel}>Go back</Text>
          </Pressable>
        </View>
      );
    }
    if (paymentUrl) return <GoldButton label="Continue to Paystack" onPress={openPayment} />;
    return (
      <>
        <TextInput style={shared.input} placeholder="Amount (₦)"
          placeholderTextColor={colors.placeholder} value={amount}
          onChangeText={setAmount} keyboardType="numeric" />
        <View style={styles.anonRow}>
          <Text style={styles.text}>Give anonymously</Text>
          <Switch value={anonymous} onValueChange={setAnonymous}
            trackColor={{ false: colors.goldDark, true: colors.gold }}
            thumbColor={colors.cream} />
        </View>
        {anonymous ? (
          <Text style={styles.hint}>The mosque will see "Anonymous" instead of your name.</Text>
        ) : null}
        <GoldButton label="Donate" onPress={donate} />
      </>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{item.title}</Text>
      {onOpenMosque && item.mosqueId ? (
        <Pressable onPress={() => onOpenMosque(item.mosqueId, item.mosqueName)}>
          <Text style={[styles.mosque, styles.mosqueLink]}>
            {item.mosqueName}, {item.city}, {item.country}
          </Text>
        </Pressable>
      ) : (
        <Text style={styles.mosque}>{item.mosqueName}, {item.city}, {item.country}</Text>
      )}
      <Text style={styles.text}>{item.description}</Text>

      <View style={styles.track}>
        <View style={[styles.bar, { width: `${percent}%` }]} />
      </View>
      <Text style={[styles.text, styles.target]}>
        ₦{raised.toLocaleString()} raised of ₦{item.targetAmount.toLocaleString()}
      </Text>
      {Number(item.offline) > 0 ? (
        <Text style={styles.offlineNote}>
          ₦{Number(item.offline).toLocaleString()} of this was recorded by the mosque
        </Text>
      ) : null}

      {renderAction()}
      {token && user?.role === 'DONOR' ? (
        <Pressable onPress={messageMosque}>
          <Text style={styles.link}>Message this mosque</Text>
        </Pressable>
      ) : null}
      {message ? <Text style={[shared.message, styles.status]}>{message}</Text> : null}

      <Pressable onPress={toggleUpdates}>
        <Text style={styles.link}>{showUpdates ? 'Hide updates' : 'Updates from the mosque'}</Text>
      </Pressable>
      {showUpdates && updatesBusy ? (
        <ActivityIndicator style={styles.updatesLoading} color={colors.gold} />
      ) : null}
      {showUpdates && !updatesBusy && updates && updates.length === 0 ? (
        <Text style={styles.hint}>No updates yet.</Text>
      ) : null}
      {showUpdates && !updatesBusy && updates ? updates.map((u) => (
        <View key={u.id} style={styles.update}>
          <Text style={styles.updateDate}>{formatDate(u.date)}</Text>
          <Text style={styles.text}>{u.body}</Text>
        </View>
      )) : null}

      <Modal visible={webUrl !== ''} animationType="slide" onRequestClose={closePayment}>
        <View style={styles.payment}>
          <View style={styles.paymentBar}>
            <Text style={styles.paymentTitle}>Pay with Paystack</Text>
            <Pressable onPress={closePayment} hitSlop={12}>
              <Text style={styles.close}>Close</Text>
            </Pressable>
          </View>
          {webUrl ? (
            <WebView
              source={{ uri: webUrl }}
              style={styles.webview}
              setSupportMultipleWindows={false}
              onShouldStartLoadWithRequest={(request) => {
                if (isCallback(request.url)) {
                  closePayment();
                  return false;
                }
                return true;
              }}
              onNavigationStateChange={(state) => {
                if (isCallback(state.url)) closePayment();
              }}
            />
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

export default function CampaignsScreen({ token, user, onLogin, onOpenChat, onOpenMosque }) {
  const [campaigns, setCampaigns] = useState([]);
  const [message, setMessage] = useState('Loading...');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [country, setCountry] = useState('');
  const styles = makeStyles();

  function load() {
    fetch(`${API_URL}/api/campaigns`)
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data) => {
        setCampaigns(data);
        setMessage(data.length ? '' : 'No open campaigns right now.');
      })
      .catch(() => setMessage('Could not load campaigns.'));
  }

  function paid(text) {
    setNotice(text);
    load();
  }

  useEffect(() => {
    load();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') load();
    });
    return () => subscription.remove();
  }, []);

  // The countries that have open campaigns, for the filter chips
  const countries = [...new Set(campaigns.map((c) => c.country).filter(Boolean))].sort();
  // If the chosen country has no campaigns any more (for example one just completed), ignore it
  const activeCountry = countries.includes(country) ? country : '';
  const search = query.trim().toLowerCase();
  const shown = campaigns.filter((c) => {
    if (activeCountry && c.country !== activeCountry) return false;
    const text = `${c.title} ${c.description} ${c.mosqueName} ${c.city} ${c.country}`.toLowerCase();
    return text.includes(search);
  });
  const noMatches = campaigns.length > 0 && shown.length === 0;

  return (
    <View style={[shared.screen, styles.top]}>
      <Text style={shared.heading}>Campaigns</Text>
      {notice ? <Text style={[shared.message, styles.status]}>{notice}</Text> : null}
      <Status text={message} />

      {campaigns.length > 0 ? (
        <>
          <TextInput style={shared.input} placeholder="Search by mosque, city or country"
            placeholderTextColor={colors.placeholder} value={query}
            onChangeText={setQuery} autoCapitalize="none" />
          {countries.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}
              style={styles.chips} keyboardShouldPersistTaps="handled">
              {['', ...countries].map((name) => {
                const on = name === activeCountry;
                return (
                  <Pressable key={name || 'all'} onPress={() => setCountry(name)}
                    style={[styles.chip, on && styles.chipOn]}>
                    <Text style={on ? styles.chipTextOn : styles.chipText}>{name || 'All'}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
        </>
      ) : null}
      {noMatches ? <Text style={shared.message}>No campaigns match your search.</Text> : null}

      <FlatList
        data={shown}
        keyExtractor={(item) => String(item.id)}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <CampaignCard item={item} token={token} user={user} onLogin={onLogin} onPaid={paid}
            onOpenChat={onOpenChat} onOpenMosque={onOpenMosque} />
        )}
      />
    </View>
  );
}

const makeStyles = () => StyleSheet.create({
  top: { justifyContent: 'flex-start', paddingTop: 90, paddingBottom: 40 },
  card: {
    borderWidth: 1, borderColor: colors.goldDark, borderRadius: 12,
    padding: 16, marginBottom: 12, backgroundColor: colors.card,
  },
  title: { fontFamily: 'serif', fontSize: 20, color: colors.gold, marginBottom: 4 },
  mosque: { color: colors.placeholder, marginBottom: 8 },
  mosqueLink: { color: colors.gold, textDecorationLine: 'underline' },
  text: { color: colors.cream, lineHeight: 22 },
  track: {
    height: 10, borderRadius: 5, borderWidth: 1, borderColor: colors.goldDark,
    overflow: 'hidden', marginTop: 12, marginBottom: 6,
  },
  bar: { height: '100%', backgroundColor: colors.gold },
  target: { marginBottom: 12 },
  offlineNote: { color: colors.placeholder, fontSize: 13, marginTop: -8, marginBottom: 12 },
  anonRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: 8,
  },
  loading: { marginTop: 8, alignItems: 'center' },
  hint: { color: colors.placeholder, textAlign: 'center', marginTop: 4, marginBottom: 6 },
  cancel: { color: colors.gold, marginTop: 10, textDecorationLine: 'underline' },
  link: { color: colors.gold, textDecorationLine: 'underline', textAlign: 'center', marginTop: 12 },
  status: { color: colors.gold, fontWeight: 'bold' },
  update: {
    borderTopWidth: 1, borderTopColor: colors.goldDark, marginTop: 10, paddingTop: 8,
  },
  updateDate: { color: colors.placeholder, fontSize: 12, marginBottom: 2 },
  updatesLoading: { marginTop: 10 },
  chips: { flexGrow: 0, marginBottom: 12 },
  chip: {
    borderWidth: 1, borderColor: colors.goldDark, borderRadius: 16,
    paddingHorizontal: 14, paddingVertical: 6, marginRight: 8,
  },
  chipOn: { backgroundColor: colors.gold },
  chipText: { color: colors.cream },
  chipTextOn: { color: '#111', fontWeight: 'bold' },
  payment: { flex: 1, backgroundColor: colors.background },
  paymentBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingTop: 44, paddingBottom: 14,
    borderBottomWidth: 1, borderBottomColor: colors.goldDark,
  },
  paymentTitle: { fontFamily: 'serif', fontSize: 18, color: colors.gold },
  close: { color: colors.cream, fontSize: 16 },
  webview: { flex: 1 },
});