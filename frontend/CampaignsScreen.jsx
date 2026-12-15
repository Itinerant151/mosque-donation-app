import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator, AppState, FlatList, Pressable, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { API_URL } from './config';
import GoldButton from './GoldButton';
import { colors, shared } from './theme';

// Lets the payment window close itself when testing in a browser
WebBrowser.maybeCompleteAuthSession();

function CampaignCard({ item, token, onLogin, onPaid }) {
  const [amount, setAmount] = useState('');
  const [paymentUrl, setPaymentUrl] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const styles = makeStyles();

  const raised = item.raised || 0;
  const percent = Math.min(100, (raised / item.targetAmount) * 100);
  const returnUrl = Linking.createURL('donation');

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
        body: JSON.stringify({ campaignId: item.id, amount: value, returnUrl }),
      });
      if (response.status === 401) {
        setMessage('Please log in again.');
        return;
      }
      if (!response.ok) {
        setMessage('Could not start the donation.');
        return;
      }
      const data = await response.json();
      setPaymentUrl(data.paymentUrl);
      setMessage('');
    } catch {
      setMessage('Cannot reach the server.');
    } finally {
      setBusy(false);
    }
  }

  async function openPayment() {
    setWaiting(true);
    setPaymentUrl('');
    setAmount('');
    try {
      const result = await WebBrowser.openAuthSessionAsync(paymentUrl, returnUrl);
      if (result.type === 'success' && result.url.includes('status=success')) {
        setMessage('JazakAllahu Khayran. Your donation has been received.');
      } else {
        setMessage('Payment not confirmed.');
      }
      onPaid();
    } catch {
      setMessage('Could not open the payment page.');
    } finally {
      setWaiting(false);
    }
  }

  function renderAction() {
    if (!token) return <GoldButton label="Log in to donate" onPress={onLogin} />;
    if (waiting) {
      return (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.gold} />
          <Text style={shared.message}>Loading...</Text>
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
        <GoldButton label="Donate" onPress={donate} />
      </>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{item.title}</Text>
      <Text style={styles.mosque}>{item.mosqueName}, {item.city}, {item.country}</Text>
      <Text style={styles.text}>{item.description}</Text>

      <View style={styles.track}>
        <View style={[styles.bar, { width: `${percent}%` }]} />
      </View>
      <Text style={[styles.text, styles.target]}>
        ₦{raised.toLocaleString()} raised of ₦{item.targetAmount.toLocaleString()}
      </Text>

      {renderAction()}
      {message ? <Text style={[shared.message, styles.status]}>{message}</Text> : null}
    </View>
  );
}

export default function CampaignsScreen({ token, onLogin, onBack }) {
  const [campaigns, setCampaigns] = useState([]);
  const [message, setMessage] = useState('Loading...');
  const styles = makeStyles();

  function load() {
    fetch(`${API_URL}/api/campaigns`)
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data) => {
        setCampaigns(data);
        setMessage(data.length ? '' : 'No campaigns yet.');
      })
      .catch(() => setMessage('Could not load campaigns.'));
  }

  useEffect(() => {
    load();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') load();
    });
    return () => subscription.remove();
  }, []);

  return (
    <View style={[shared.screen, styles.top]}>
      <Text style={shared.heading}>Campaigns</Text>
      {message ? <Text style={shared.message}>{message}</Text> : null}
      <FlatList
        data={campaigns}
        keyExtractor={(item) => String(item.id)}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <CampaignCard item={item} token={token} onLogin={onLogin} onPaid={load} />
        )}
      />
      <Pressable onPress={onBack}>
        <Text style={shared.message}>Back</Text>
      </Pressable>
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
  text: { color: colors.cream, lineHeight: 22 },
  track: {
    height: 10, borderRadius: 5, borderWidth: 1, borderColor: colors.goldDark,
    overflow: 'hidden', marginTop: 12, marginBottom: 6,
  },
  bar: { height: '100%', backgroundColor: colors.gold },
  target: { marginBottom: 12 },
  loading: { marginTop: 8, alignItems: 'center' },
  cancel: { color: colors.gold, marginTop: 10, textDecorationLine: 'underline' },
  status: { color: colors.gold, fontWeight: 'bold' },
});