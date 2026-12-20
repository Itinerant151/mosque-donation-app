import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { API_URL } from './config';
import GoldButton from './GoldButton';
import { colors, shared } from './theme';

// Today shows the time; earlier days show the date
function formatWhen(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const today = new Date();
  return date.toDateString() === today.toDateString()
    ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString();
}

export default function MessagesScreen({ token, user, onOpenChat, registerBack }) {
  const [items, setItems] = useState([]);
  const [message, setMessage] = useState('Loading...');
  const [picking, setPicking] = useState(false);
  const [mosques, setMosques] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const loaded = useRef(false);
  const styles = makeStyles();
  const isDonor = user?.role === 'DONOR';
  const headers = { Authorization: `Bearer ${token}` };

  async function load() {
    try {
      const response = await fetch(`${API_URL}/api/messages/conversations`, { headers });
      if (!response.ok) throw new Error();
      const data = await response.json();
      loaded.current = true;
      setItems(data);
      setMessage(data.length === 0
        ? (isDonor
          ? 'No messages yet. Start one with a mosque.'
          : 'No messages yet. Messages from donors will appear here.')
        : '');
    } catch {
      // a failed refresh keeps the list that is already on screen
      if (!loaded.current) setMessage('Could not load your messages.');
    }
  }

  // The list refreshes by itself so new replies show up
  useEffect(() => {
    load();
    const timer = setInterval(load, 15000);
    return () => clearInterval(timer);
  }, []);

  // Back leaves the mosque list and returns to your conversations
  useEffect(() => {
    if (!registerBack) return undefined;
    registerBack(() => {
      if (picking) {
        setPicking(false);
        setStatus('');
        return true;
      }
      return false;
    });
    return () => registerBack(null);
  }, [picking]);

  async function startPicking() {
    setPicking(true);
    setSearch('');
    setStatus('Loading mosques...');
    try {
      const response = await fetch(`${API_URL}/api/messages/mosques`, { headers });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setMosques(data);
      setStatus(data.length === 0 ? 'No mosques are available yet.' : '');
    } catch {
      setStatus('Could not load the mosques.');
    }
  }

  async function chooseMosque(mosque) {
    setStatus('Please wait...');
    try {
      const response = await fetch(`${API_URL}/api/messages/conversations`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ mosqueId: mosque.id }),
      });
      if (!response.ok) {
        setStatus('Could not open this conversation.');
        return;
      }
      const data = await response.json();
      setPicking(false);
      setStatus('');
      onOpenChat(data.id, mosque.name);
    } catch {
      setStatus('Cannot reach the server.');
    }
  }

  const filtered = mosques.filter((m) => {
    const text = `${m.name} ${m.city || ''} ${m.country || ''}`.toLowerCase();
    return text.includes(search.trim().toLowerCase());
  });

  if (picking) {
    return (
      <View style={[shared.screen, styles.top]}>
        <Text style={shared.heading}>Choose a mosque</Text>
        <TextInput style={shared.input} value={search} onChangeText={setSearch}
          placeholder="Search by name or city" placeholderTextColor={colors.placeholder} />
        {status ? <Text style={shared.message}>{status}</Text> : null}
        <ScrollView keyboardShouldPersistTaps="handled">
          {filtered.map((mosque) => (
            <Pressable key={mosque.id} style={styles.row} onPress={() => chooseMosque(mosque)}>
              <Text style={styles.name}>{mosque.name}</Text>
              <Text style={styles.preview}>
                {[mosque.city, mosque.country].filter(Boolean).join(', ')}
              </Text>
            </Pressable>
          ))}
          <Pressable onPress={() => setPicking(false)}>
            <Text style={styles.link}>Cancel</Text>
          </Pressable>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[shared.screen, styles.top]}>
      <Text style={shared.heading}>Messages</Text>
      {isDonor ? <GoldButton label="New message" onPress={startPicking} /> : null}
      {status ? <Text style={shared.message}>{status}</Text> : null}
      {message ? <Text style={shared.message}>{message}</Text> : null}
      <ScrollView>
        {items.map((item) => (
          <Pressable key={item.id} style={styles.row} onPress={() => onOpenChat(item.id, item.name)}>
            <View style={styles.line}>
              <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
              <Text style={styles.when}>{formatWhen(item.lastMessageAt)}</Text>
            </View>
            <View style={styles.line}>
              {item.lastMine ? (
                <MaterialCommunityIcons
                  name={item.lastStatus === 'SENT' ? 'check' : 'check-all'}
                  size={16}
                  color={item.lastStatus === 'READ' ? '#4FC3A1' : colors.placeholder}
                  style={styles.tick} />
              ) : null}
              <Text style={[styles.preview, styles.grow]} numberOfLines={1}>
                {item.lastMessage}
              </Text>
              {item.unread > 0 ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{item.unread > 9 ? '9+' : item.unread}</Text>
                </View>
              ) : null}
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const makeStyles = () => StyleSheet.create({
  top: { justifyContent: 'flex-start', paddingTop: 90, paddingBottom: 20 },
  row: {
    padding: 14, marginBottom: 10, borderWidth: 1, borderColor: colors.goldDark,
    borderRadius: 12, backgroundColor: colors.card,
  },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  grow: { flex: 1, marginRight: 8 },
  name: { color: colors.cream, fontSize: 16, fontWeight: 'bold', flexShrink: 1 },
  when: { color: colors.placeholder, fontSize: 12, marginLeft: 8 },
  preview: { color: colors.placeholder, fontSize: 14, marginTop: 4 },
  tick: { marginTop: 4, marginRight: 4 },
  link: { color: colors.gold, textDecorationLine: 'underline', textAlign: 'center', marginTop: 8 },
  badge: {
    minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5,
    backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center',
  },
  badgeText: { color: '#111111', fontSize: 11, fontWeight: 'bold' },
});