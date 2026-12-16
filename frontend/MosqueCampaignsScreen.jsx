import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { API_URL } from './config';
import GoldButton from './GoldButton';
import { colors, shared } from './theme';

const LABELS = {
  ACTIVE: 'Active',
  COMPLETED: 'Target reached',
  CLOSED: 'Closed by the mosque',
};
const money = (n) => `₦${Number(n).toLocaleString()}`;

export default function MosqueCampaignsScreen({ token, onBack }) {
  const [items, setItems] = useState([]);
  const [message, setMessage] = useState('Loading...');
  const [confirmId, setConfirmId] = useState(null);
  const [received, setReceived] = useState([]);
  const [receivedMessage, setReceivedMessage] = useState('');
  const styles = makeStyles();

  function load() {
    fetch(`${API_URL}/api/campaigns/mine`, { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data) => {
        setItems(data);
        setMessage(data.length ? '' : 'No campaigns yet.');
      })
      .catch(() => setMessage('Could not load your campaigns.'));
  }

  // Gifts made to this mosque's campaigns; anonymous donors arrive as "Anonymous"
  function loadReceived() {
    fetch(`${API_URL}/api/donations/received`, { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data) => {
        setReceived(data);
        setReceivedMessage('');
      })
      .catch(() => setReceivedMessage('Could not load the donations received.'));
  }

  useEffect(() => {
    load();
    loadReceived();
  }, []);

  async function closeCampaign(id) {
    try {
      const response = await fetch(`${API_URL}/api/campaigns/${id}/close`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        setMessage('Could not close the campaign.');
        return;
      }
      setConfirmId(null);
      load();
    } catch {
      setMessage('Cannot reach the server.');
    }
  }

  function renderCard(item) {
    const percent = Math.min(100, (item.raised / item.targetAmount) * 100);
    return (
      <View key={item.id} style={styles.card}>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.status}>{LABELS[item.status]}</Text>
        <View style={styles.track}>
          <View style={[styles.bar, { width: `${percent}%` }]} />
        </View>
        <Text style={styles.text}>{money(item.raised)} raised of {money(item.targetAmount)}</Text>

        {item.status === 'ACTIVE' ? (
          confirmId === item.id ? (
            <View style={styles.confirm}>
              <Text style={styles.text}>
                Close this campaign? Donors will no longer see it. This cannot be undone.
              </Text>
              <GoldButton label="Yes, close it" onPress={() => closeCampaign(item.id)} />
              <Pressable onPress={() => setConfirmId(null)}>
                <Text style={shared.message}>Cancel</Text>
              </Pressable>
            </View>
          ) : (
            <GoldButton label="Close campaign" onPress={() => setConfirmId(item.id)} />
          )
        ) : null}
      </View>
    );
  }

  const active = items.filter((item) => item.status === 'ACTIVE');
  const finished = items.filter((item) => item.status !== 'ACTIVE');
  const receivedTotal = received.reduce((sum, gift) => sum + Number(gift.amount), 0);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={shared.heading}>My campaigns</Text>
      {message ? <Text style={shared.message}>{message}</Text> : null}

      {active.length ? <Text style={styles.section}>ACTIVE</Text> : null}
      {active.map(renderCard)}

      {finished.length ? <Text style={styles.section}>HISTORY</Text> : null}
      {finished.map(renderCard)}

      <Text style={styles.section}>DONATIONS RECEIVED</Text>
      {receivedMessage ? <Text style={shared.message}>{receivedMessage}</Text> : null}
      {!receivedMessage && received.length === 0 ? (
        <Text style={styles.empty}>No donations received yet.</Text>
      ) : null}
      {received.length ? (
        <Text style={styles.receivedTotal}>
          {received.length} {received.length === 1 ? 'donation' : 'donations'} · {money(receivedTotal)}
        </Text>
      ) : null}
      {received.map((gift) => (
        <View key={gift.id} style={styles.card}>
          <Text style={styles.amount}>{money(gift.amount)}</Text>
          <Text style={styles.text}>From {gift.donor}</Text>
          <Text style={styles.status}>{gift.campaign}</Text>
          <Text style={styles.status}>{new Date(gift.date).toLocaleDateString()}</Text>
        </View>
      ))}

      <Pressable onPress={onBack}>
        <Text style={shared.message}>Back</Text>
      </Pressable>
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
  title: { fontFamily: 'serif', fontSize: 20, color: colors.gold, marginBottom: 2 },
  amount: { fontFamily: 'serif', fontSize: 22, color: colors.gold, marginBottom: 4 },
  status: { color: colors.placeholder, marginBottom: 4 },
  text: { color: colors.cream, lineHeight: 22 },
  empty: { color: colors.placeholder, marginBottom: 12 },
  receivedTotal: { color: colors.cream, marginBottom: 12 },
  track: {
    height: 10, borderRadius: 5, borderWidth: 1, borderColor: colors.goldDark,
    overflow: 'hidden', marginTop: 10, marginBottom: 6,
  },
  bar: { height: '100%', backgroundColor: colors.gold },
  confirm: { marginTop: 12 },
});