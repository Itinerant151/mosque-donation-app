import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CampaignCard } from './CampaignsScreen';
import { API_URL } from './config';
import confirm from './confirm';
import GoldButton from './GoldButton';
import { Status } from './Loading';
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
  const [events, setEvents] = useState([]);
  const [membership, setMembership] = useState(null);
  const loaded = useRef(false);
  const styles = makeStyles();

  function load() {
    fetch(`${API_URL}/api/mosques/${id}/events`)
      .then((response) => (response.ok ? response.json() : []))
      .then(setEvents)
      .catch(() => {});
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

  const isDonor = Boolean(token) && user?.role === 'DONOR';

  // Whether this donor has already joined this mosque
  function loadMembership() {
    if (!isDonor) return;
    fetch(`${API_URL}/api/members/mine`, { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => (response.ok ? response.json() : []))
      .then((list) => setMembership(list.find((m) => String(m.mosqueId) === String(id)) || null))
      .catch(() => {});
  }

  async function join() {
    try {
      const response = await fetch(`${API_URL}/api/members`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ mosqueId: id }),
      });
      if (response.status === 201 || response.status === 409) {
        setNotice('You are now a member of this mosque.');
        loadMembership();
      } else {
        setNotice('Could not join this mosque.');
      }
    } catch {
      setNotice('Cannot reach the server.');
    }
  }

  async function leave() {
    if (!membership) return;
    try {
      const response = await fetch(`${API_URL}/api/members/${membership.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        setNotice('You have left this mosque.');
        setMembership(null);
      } else {
        setNotice('Could not leave this mosque.');
      }
    } catch {
      setNotice('Cannot reach the server.');
    }
  }

  useEffect(() => {
    load();
    loadMembership();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        load();
        loadMembership();
      }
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
      <Status text={message} />
      {notice ? <Text style={[shared.message, styles.strong]}>{notice}</Text> : null}

      {page && token && user?.role === 'DONOR' ? (
        <GoldButton label="Message this mosque" onPress={messageMosque} />
      ) : null}

      {page && isDonor ? (
        membership ? (
          <>
            <Text style={[shared.message, styles.strong]}>
              You are a member of this mosque
              {membership.department ? ` (${membership.department})` : ''}.
            </Text>
            <Pressable onPress={() => confirm('Leave mosque',
              'Do you want to leave this mosque?', leave)}>
              <Text style={styles.link}>Leave this mosque</Text>
            </Pressable>
          </>
        ) : (
          <GoldButton label="Join this mosque" onPress={join} />
        )
      ) : null}

      {page ? (
        <>
          <Text style={styles.section}>UPCOMING EVENTS</Text>
          {events.length === 0 ? <Text style={styles.empty}>No upcoming events.</Text> : null}
          {events.map((e) => (
            <View key={e.id} style={styles.card}>
              <Text style={styles.title}>{e.title}{e.cancelled ? ' (cancelled)' : ''}</Text>
              <Text style={styles.small}>
                {e.type} · {new Date(e.startsAt).toLocaleString()}{e.weekly ? ' · weekly' : ''}
              </Text>
              {e.venue ? <Text style={styles.text}>{e.venue}</Text> : null}
              {e.notes ? <Text style={styles.text}>{e.notes}</Text> : null}
            </View>
          ))}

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
  link: {
    color: colors.gold, textDecorationLine: 'underline', textAlign: 'center', marginBottom: 12,
  },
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