import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { AppState, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CampaignCard } from './CampaignsScreen';
import { API_URL } from './config';
import GoldButton from './GoldButton';
import { colors, shared } from './theme';

const money = (n) => `₦${Number(n).toLocaleString()}`;
const LABELS = { COMPLETED: 'Target reached', CLOSED: 'Closed by the mosque' };

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString();
}

// The public page of one approved mosque. It shows the name, city and country only; the
// street address and phone numbers are never sent to the app.
export default function MosqueScreen({ token, user, id, name, onLogin, onOpenChat }) {
  const [page, setPage] = useState(null);
  const [message, setMessage] = useState('Loading...');
  const [notice, setNotice] = useState('');
  const loaded = useRef(false);
  const styles = makeStyles();

  function load() {
    fetch(`${API_URL}/api/mosques/${id}/public`)
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data) => {
        loaded.current = true;
        setPage(data);
        setMessage('');
      })
      .catch(() => {
        // a failed refresh keeps the page that is already on screen
        if (!loaded.current) setMessage('Could not load this mosque.');
      });
  }

  useEffect(() => {
    load();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') load();
    });
    return () => subscription.remove();
  }, []);

  function paid(text) {
    setNotice(text);
    load();
  }

  async function messageMosque() {
    try {
      const response = await fetch(`${API_URL}/api/messages/conversations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ mosqueId: id }),
      });
      if (!response.ok) {
        setNotice('Could not open the conversation.');
        return;
      }
      const data = await response.json();
      onOpenChat(data.id, page?.name || name);
    } catch {
      setNotice('Cannot reach the server.');
    }
  }

  const place = page ? [page.city, page.country].filter(Boolean).join(', ') : '';

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={shared.heading}>{page?.name || name}</Text>
      {place ? <Text style={styles.place}>{place}</Text> : null}
      {page ? (
        <View style={styles.badge}>
          <MaterialCommunityIcons name="check-decagram" size={16} color={colors.gold} />
          <Text style={styles.badgeText}>Approved by SadaqahHub</Text>
        </View>
      ) : null}
      {message ? <Text style={shared.message}>{message}</Text> : null}
      {notice ? <Text style={[shared.message, styles.strong]}>{notice}</Text> : null}

      {page && token && user?.role === 'DONOR' ? (
        <GoldButton label="Message this mosque" onPress={messageMosque} />
      ) : null}

      {page ? (
        <>
          <Text style={styles.section}>ACTIVE CAMPAIGNS</Text>
          {page.active.length === 0 ? (
            <Text style={styles.empty}>No open campaigns right now.</Text>
          ) : null}
          {page.active.map((item) => (
            <CampaignCard key={item.id} item={item} token={token} user={user}
              onLogin={onLogin} onPaid={paid} onOpenChat={onOpenChat} />
          ))}

          <Text style={styles.section}>PAST CAMPAIGNS</Text>
          {page.past.length === 0 ? (
            <Text style={styles.empty}>No finished campaigns yet.</Text>
          ) : null}
          {page.past.map((item) => (
            <View key={item.id} style={styles.card}>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.small}>{LABELS[item.status]}</Text>
              <Text style={styles.text}>
                {money(item.raised)} raised of {money(item.targetAmount)}
              </Text>
            </View>
          ))}

          <Text style={styles.section}>LATEST UPDATES</Text>
          {page.updates.length === 0 ? (
            <Text style={styles.empty}>No updates yet.</Text>
          ) : null}
          {page.updates.map((u) => (
            <View key={u.id} style={styles.card}>
              <Text style={styles.small}>{u.campaign} · {formatDate(u.date)}</Text>
              <Text style={styles.text}>{u.body}</Text>
            </View>
          ))}
        </>
      ) : null}
    </ScrollView>
  );
}

const makeStyles = () => StyleSheet.create({
  content: { padding: 24, paddingTop: 90, paddingBottom: 40 },
  place: { color: colors.cream, textAlign: 'center', marginTop: -8, marginBottom: 8 },
  badge: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  badgeText: { color: colors.gold, marginLeft: 6 },
  strong: { color: colors.gold, fontWeight: 'bold' },
  section: {
    color: colors.gold, fontWeight: 'bold', letterSpacing: 1.5, marginTop: 16, marginBottom: 10,
  },
  empty: { color: colors.placeholder, marginBottom: 12 },
  card: {
    borderWidth: 1, borderColor: colors.goldDark, borderRadius: 12,
    padding: 16, marginBottom: 12, backgroundColor: colors.card,
  },
  title: { fontFamily: 'serif', fontSize: 18, color: colors.gold, marginBottom: 2 },
  small: { color: colors.placeholder, fontSize: 13, marginBottom: 4 },
  text: { color: colors.cream, lineHeight: 22 },
});