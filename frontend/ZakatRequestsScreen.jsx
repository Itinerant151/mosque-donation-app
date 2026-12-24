import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import {
  AppState, Modal, Platform, Pressable, ScrollView, StyleSheet, Text,
  TextInput, View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { API_URL } from './config';
import confirm from './confirm';
import GoldButton from './GoldButton';
import Loading, { Status } from './Loading';
import { colors, shared } from './theme';

const money = (n) => `₦${Number(n).toLocaleString()}`;

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString();
}

const DONOR_LABELS = {
  PENDING: 'Waiting for the mosque',
  APPROVED: 'Approved: ready to pay',
  DECLINED: 'Declined',
  CANCELLED: 'Cancelled',
  PAID: 'Paid',
};
const MOSQUE_LABELS = {
  PENDING: 'Waiting for you',
  APPROVED: 'Approved: waiting for the donor to pay',
  DECLINED: 'Declined',
  CANCELLED: 'Cancelled by the donor',
  PAID: 'Paid',
};

// Mosque accounts answer the requests they receive; donors follow their own and pay the
// approved ones
export default function ZakatRequestsScreen({ token, user, onBack, registerBack }) {
  if (user?.role === 'MOSQUE_ADMIN') {
    return <MosqueRequests token={token} onBack={onBack} registerBack={registerBack} />;
  }
  return <DonorRequests token={token} onBack={onBack} />;
}

function MosqueRequests({ token, onBack, registerBack }) {
  const [items, setItems] = useState([]);
  const [message, setMessage] = useState('Loading...');
  const [notice, setNotice] = useState('');
  const [declineId, setDeclineId] = useState(null);
  const [reason, setReason] = useState('');
  const [formMessage, setFormMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const styles = makeStyles();

  const headers = { Authorization: `Bearer ${token}` };
  const jsonHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  function load() {
    fetch(`${API_URL}/api/zakat/requests/incoming`, { headers })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data) => {
        setItems(data);
        setMessage(data.length ? '' : 'No Zakat requests yet.');
      })
      .catch(() => setMessage('Could not load the Zakat requests.'));
  }

  useEffect(() => {
    load();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') load();
    });
    return () => subscription.remove();
  }, []);

  // Back closes an open form first, and only then leaves the page
  useEffect(() => {
    if (!registerBack) return undefined;
    registerBack(() => {
      if (declineId !== null) {
        setDeclineId(null);
        return true;
      }
      return false;
    });
    return () => registerBack(null);
  }, [declineId]);

  async function approve(id) {
    if (busy) return;
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch(`${API_URL}/api/zakat/requests/${id}/approve`, {
        method: 'POST',
        headers,
      });
      if (response.status === 409) {
        setNotice('This request has already been answered or withdrawn.');
      } else if (!response.ok) {
        setNotice('Could not approve the request.');
      } else {
        setNotice('Approved. The donor can now pay.');
      }
      load();
    } catch {
      setNotice('Cannot reach the server.');
    } finally {
      setBusy(false);
    }
  }

  async function decline(id) {
    if (busy) return;
    if (!reason.trim()) {
      setFormMessage('Please give a reason.');
      return;
    }
    setBusy(true);
    setFormMessage('Please wait...');
    try {
      const response = await fetch(`${API_URL}/api/zakat/requests/${id}/decline`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ reason }),
      });
      if (response.status === 409) {
        setFormMessage('This request has already been answered or withdrawn.');
        load();
        return;
      }
      if (!response.ok) {
        setFormMessage('Could not decline the request.');
        return;
      }
      setDeclineId(null);
      setNotice('Declined.');
      load();
    } catch {
      setFormMessage('Cannot reach the server.');
    } finally {
      setBusy(false);
    }
  }

  function renderCard(item) {
    return (
      <View key={item.id} style={styles.card}>
        <Text style={styles.amount}>{money(item.amount)}</Text>
        <Text style={styles.text}>From {item.donor}</Text>
        <Text style={styles.status}>{MOSQUE_LABELS[item.status]}</Text>
        <Text style={styles.small}>
          Calculator: wealth {money(item.wealth)} · nisab {money(item.nisab)} · Zakat due{' '}
          {money(item.zakatDue)}
        </Text>
        <Text style={styles.small}>Sent {formatDate(item.date)}</Text>

        {item.status === 'DECLINED' ? (
          <Text style={styles.voidText}>
            Declined{item.decidedBy ? ` by ${item.decidedBy}` : ''}: {item.declineReason}
          </Text>
        ) : null}
        {(item.status === 'APPROVED' || item.status === 'PAID') && item.decidedBy ? (
          <Text style={styles.small}>Approved by {item.decidedBy}</Text>
        ) : null}

        {item.status === 'PENDING' ? (
          declineId === item.id ? (
            <View style={styles.form}>
              <Text style={styles.text}>
                Decline this request? The donor will see your reason.
              </Text>
              <TextInput style={shared.input} placeholder="Reason (required)"
                placeholderTextColor={colors.placeholder} value={reason}
                onChangeText={setReason} maxLength={255} />
              <GoldButton label="Decline request" onPress={() => decline(item.id)} />
              {formMessage ? <Text style={[shared.message, styles.strong]}>{formMessage}</Text> : null}
              <Pressable onPress={() => setDeclineId(null)}>
                <Text style={shared.message}>Cancel</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <GoldButton label="Approve" onPress={() => approve(item.id)} />
              <Pressable onPress={() => { setDeclineId(item.id); setReason(''); setFormMessage(''); }}>
                <Text style={styles.link}>Decline</Text>
              </Pressable>
            </>
          )
        ) : null}
      </View>
    );
  }

  const waiting = items.filter((item) => item.status === 'PENDING');
  const answered = items.filter((item) => item.status !== 'PENDING');

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={shared.heading}>Zakat requests</Text>
      {notice ? <Text style={[shared.message, styles.strong]}>{notice}</Text> : null}
      <Status text={message} />

      {waiting.length ? <Text style={styles.section}>WAITING FOR YOU</Text> : null}
      {waiting.map(renderCard)}

      {answered.length ? <Text style={styles.section}>ANSWERED</Text> : null}
      {answered.map(renderCard)}

      <Pressable onPress={onBack}>
        <Text style={shared.message}>Back</Text>
      </Pressable>
    </ScrollView>
  );
}

function DonorRequests({ token, onBack }) {
  const [items, setItems] = useState([]);
  const [message, setMessage] = useState('Loading...');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  // The payment: the Paystack page, the reference to check, and whether we are waiting
  const [webUrl, setWebUrl] = useState('');
  const [reference, setReference] = useState('');
  const [waiting, setWaiting] = useState(false);
  const styles = makeStyles();

  const headers = { Authorization: `Bearer ${token}` };
  const jsonHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  function load() {
    fetch(`${API_URL}/api/zakat/requests/mine`, { headers })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data) => {
        setItems(data);
        setMessage(data.length ? '' : 'You have not sent any Zakat requests yet.');
      })
      .catch(() => setMessage('Could not load your Zakat requests.'));
  }

  useEffect(() => {
    load();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') load();
    });
    return () => subscription.remove();
  }, []);

  // Asks the backend whether the payment went through
  async function checkPayment() {
    if (!reference) return;
    try {
      const response = await fetch(`${API_URL}/api/donations/${reference}/status`, { headers });
      if (!response.ok) return;
      const data = await response.json();
      if (data.status === 'SUCCESS') {
        setWaiting(false);
        setReference('');
        setNotice('JazakAllahu Khayran. Your Zakat has been received.');
        load();
      } else if (data.status === 'FAILED') {
        setWaiting(false);
        setReference('');
        setNotice('The payment failed. You can try again.');
        load();
      }
    } catch {
      // no answer right now: it is checked again shortly
    }
  }

  // While a payment is open, check it every few seconds
  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setInterval(checkPayment, 3000);
    return () => clearInterval(timer);
  }, [waiting, reference]);

  async function pay(id) {
    if (busy) return;
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch(`${API_URL}/api/zakat/requests/${id}/pay`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ returnUrl: Linking.createURL('donation') }),
      });
      if (response.status === 401) {
        setNotice('Please log in again.');
        return;
      }
      if (response.status === 423) {
        setNotice('This mosque cannot receive online payments yet. Its bank account is waiting to be confirmed.');
        return;
      }
      if (response.status === 409) {
        setNotice('This request cannot be paid right now.');
        load();
        return;
      }
      if (!response.ok) {
        setNotice('Could not start the payment.');
        return;
      }
      const data = await response.json();
      setReference(data.reference);
      setWaiting(true);
      if (Platform.OS === 'web') {
        try {
          await WebBrowser.openBrowserAsync(data.paymentUrl);
        } catch {
          setWaiting(false);
          setNotice('Could not open the payment page.');
        }
        return;
      }
      setWebUrl(data.paymentUrl);
    } catch {
      setNotice('Cannot reach the server.');
    } finally {
      setBusy(false);
    }
  }

  function closePayment() {
    setWebUrl('');
    checkPayment();
  }

  async function cancel(id) {
    if (busy) return;
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch(`${API_URL}/api/zakat/requests/${id}/cancel`, {
        method: 'POST',
        headers,
      });
      if (response.status === 409) {
        setNotice('The mosque has already answered this request.');
      } else if (!response.ok) {
        setNotice('Could not cancel the request.');
      } else {
        setNotice('Request cancelled.');
      }
      load();
    } catch {
      setNotice('Cannot reach the server.');
    } finally {
      setBusy(false);
    }
  }

  function renderCard(item) {
    return (
      <View key={item.id} style={styles.card}>
        <Text style={styles.title}>{item.mosque}</Text>
        <Text style={styles.amount}>{money(item.amount)}</Text>
        <Text style={styles.status}>{DONOR_LABELS[item.status]}</Text>
        <Text style={styles.small}>
          Zakat due on your calculation: {money(item.zakatDue)} · sent {formatDate(item.date)}
        </Text>
        {item.status === 'DECLINED' ? (
          <Text style={styles.voidText}>Reason: {item.declineReason}</Text>
        ) : null}
        {item.status === 'APPROVED' ? (
          <GoldButton label="Pay now" onPress={() => pay(item.id)} />
        ) : null}
        {item.status === 'PENDING' ? (
          <Pressable onPress={() => confirm('Cancel request',
            `Cancel your Zakat request of ${money(item.amount)} to ${item.mosque}?`,
            () => cancel(item.id))}>
            <Text style={styles.link}>Cancel this request</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={shared.heading}>My Zakat requests</Text>
      {waiting && !webUrl ? (
        <View style={styles.card}>
          <Loading label="" />
          <Text style={[shared.message, styles.strong]}>
            Waiting for your payment to be confirmed...
          </Text>
          <Pressable onPress={() => setWaiting(false)}>
            <Text style={styles.link}>Stop waiting</Text>
          </Pressable>
        </View>
      ) : null}
      {notice ? <Text style={[shared.message, styles.strong]}>{notice}</Text> : null}
      <Status text={message} />
      {items.map(renderCard)}
      <Pressable onPress={onBack}>
        <Text style={shared.message}>Back</Text>
      </Pressable>

      <Modal visible={Boolean(webUrl)} animationType="slide" onRequestClose={closePayment}>
        <View style={styles.modal}>
          <Pressable onPress={closePayment}>
            <Text style={styles.close}>Close</Text>
          </Pressable>
          {webUrl ? (
            <WebView source={{ uri: webUrl }} style={{ flex: 1 }}
              onNavigationStateChange={(state) => {
                if (state.url && state.url.includes('/api/donations/callback')) {
                  // Paystack finished: the callback page confirms it, and we check as well
                  setTimeout(checkPayment, 1000);
                }
              }} />
          ) : null}
        </View>
      </Modal>
    </ScrollView>
  );
}

const makeStyles = () => StyleSheet.create({
  content: { padding: 24, paddingTop: 90, paddingBottom: 60 },
  section: { color: colors.gold, fontWeight: 'bold', letterSpacing: 1.5, marginTop: 8, marginBottom: 10 },
  card: {
    borderWidth: 1, borderColor: colors.goldDark, borderRadius: 12,
    padding: 16, marginBottom: 12, backgroundColor: colors.card,
  },
  title: { fontFamily: 'serif', fontSize: 18, color: colors.gold, marginBottom: 2 },
  amount: { fontFamily: 'serif', fontSize: 22, color: colors.gold, marginBottom: 4 },
  status: { color: colors.cream, marginBottom: 4 },
  text: { color: colors.cream, lineHeight: 22 },
  small: { color: colors.placeholder, fontSize: 13, marginTop: 2, marginBottom: 4 },
  strong: { color: colors.gold, fontWeight: 'bold' },
  voidText: { color: '#E39A8F', marginTop: 2 },
  link: { color: colors.gold, textDecorationLine: 'underline', marginTop: 8 },
  form: { marginTop: 12 },
  modal: { flex: 1, backgroundColor: colors.background, paddingTop: 40 },
  close: { color: colors.gold, fontWeight: 'bold', padding: 16, textAlign: 'right' },
});