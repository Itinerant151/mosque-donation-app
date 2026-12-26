import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { API_URL } from './config';
import confirm from './confirm';
import { Status } from './Loading';
import { colors, shared } from './theme';

// Today shows the time; earlier days show the date and time
function formatWhen(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return date.toDateString() === new Date().toDateString()
    ? time
    : `${date.toLocaleDateString()} ${time}`;
}

// The small mark under your own messages: sending, sent, delivered or read
function StatusMark({ status, styles }) {
  let icon = 'check';
  let label = 'Sent';
  let color = '#4A3A10';
  if (status === 'SENDING') {
    icon = 'clock-outline';
    label = 'Sending...';
  } else if (status === 'DELIVERED') {
    icon = 'check-all';
    label = 'Delivered';
  } else if (status === 'READ') {
    icon = 'check-all';
    label = 'Read';
    color = '#0B6E4F';
  }
  return (
    <View style={styles.mark}>
      <MaterialCommunityIcons name={icon} size={14} color={color} />
      <Text style={[styles.markText, { color }]}>{label}</Text>
    </View>
  );
}

export default function ChatScreen({ token, id, name }) {
  const [thread, setThread] = useState(null);
  const [text, setText] = useState('');
  const [pending, setPending] = useState(null); // the message being sent right now
  const [status, setStatus] = useState('Loading...');
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState(null); // the message showing Edit and Delete
  const [editing, setEditing] = useState(null); // the message being edited
  const scroller = useRef(null);
  const loaded = useRef(false);
  const styles = makeStyles();
  const headers = { Authorization: `Bearer ${token}` };

  // Opening a conversation also marks its messages as read
  async function load() {
    try {
      const response = await fetch(`${API_URL}/api/messages/conversations/${id}`, { headers });
      if (!response.ok) throw new Error();
      setThread(await response.json());
      loaded.current = true;
      setStatus('');
    } catch {
      // a failed refresh keeps the messages that are already on screen
      if (!loaded.current) setStatus('Could not load this conversation.');
    }
  }

  // New replies and new ticks show up without leaving the screen
  useEffect(() => {
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, []);

  async function change(messageId, method, body) {
    setBusy(true);
    setStatus('');
    try {
      const response = await fetch(
        `${API_URL}/api/messages/conversations/${id}/messages/${messageId}`, {
          method,
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: body ? JSON.stringify({ body }) : undefined,
        });
      if (response.status === 409) {
        setStatus('Messages can only be changed within 15 minutes.');
      } else if (!response.ok) {
        setStatus('Could not change your message.');
        return;
      }
      setEditing(null);
      setText('');
      await load();
    } catch {
      setStatus('Cannot reach the server.');
    } finally {
      setBusy(false);
    }
  }

  async function send() {
    const body = text.trim();
    if (!body || busy) return;
    if (editing) {
      await change(editing, 'PUT', body);
      return;
    }
    setBusy(true);
    setStatus('');
    setPending(body);
    setText('');
    try {
      const response = await fetch(`${API_URL}/api/messages/conversations/${id}/messages`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ body }),
      });
      if (!response.ok) {
        setText(body); // keep what the person wrote so it can be sent again
        setStatus('Could not send your message.');
        return;
      }
      await load();
    } catch {
      setText(body);
      setStatus('Cannot reach the server.');
    } finally {
      setPending(null);
      setBusy(false);
    }
  }

  const messages = thread?.messages || [];
  const title = thread?.name || name || 'Messages';

  return (
    <KeyboardAvoidingView style={styles.fill} behavior="padding">
      <View style={[shared.screen, styles.top]}>
        <Text style={[shared.heading, styles.title]} numberOfLines={1}>{title}</Text>
        <ScrollView ref={scroller} style={styles.fill} keyboardShouldPersistTaps="handled"
          onLayout={() => scroller.current?.scrollToEnd({ animated: false })}
          onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: false })}>
          {thread && messages.length === 0 && !pending ? (
            <Text style={shared.message}>Write the first message below.</Text>
          ) : null}
          {messages.map((m) => (
            <Pressable key={m.id} style={[styles.bubble, m.mine ? styles.mine : styles.theirs]}
              onPress={() => setSelected(m.canChange && selected !== m.id ? m.id : null)}>
              <Text style={[m.mine ? styles.mineText : styles.theirsText,
                m.deleted && styles.removed]}>
                {m.deleted ? 'This message was deleted' : m.body}
              </Text>
              <View style={styles.meta}>
                <Text style={m.mine ? styles.mineTime : styles.theirsTime}>{formatWhen(m.date)}{m.edited && !m.deleted ? ' · edited' : ''}
                </Text>
                {m.mine && !m.deleted ? <StatusMark status={m.status} styles={styles} /> : null}
              </View>
              {selected === m.id && m.canChange ? (
                <View style={styles.meta}>
                  <Pressable onPress={() => { setEditing(m.id); setText(m.body); setSelected(null); }}>
                    <Text style={styles.action}>Edit</Text>
                  </Pressable>
                  <Pressable onPress={() => {
                    setSelected(null);
                    confirm('Delete message', 'Delete this message for both of you?',
                      () => change(m.id, 'DELETE'));
                  }}>
                    <Text style={styles.action}>Delete</Text>
                  </Pressable>
                </View>
              ) : null}
            </Pressable>
          ))}
          {pending ? (
            <View style={[styles.bubble, styles.mine]}>
              <Text style={styles.mineText}>{pending}</Text>
              <View style={styles.meta}>
                <StatusMark status="SENDING" styles={styles} />
              </View>
            </View>
          ) : null}
        </ScrollView>
        <Status text={status} />
        {editing ? (
          <Pressable onPress={() => { setEditing(null); setText(''); }}>
            <Text style={shared.message}>Editing your message. Tap here to stop.</Text>
          </Pressable>
        ) : null}
        <View style={styles.composer}>
          <TextInput style={styles.input} value={text} onChangeText={setText}
            placeholder="Write a message" placeholderTextColor={colors.placeholder}
            multiline maxLength={1000} />
          <Pressable accessibilityLabel="Send" style={styles.send} onPress={send}>
            <MaterialCommunityIcons name="send" size={22} color="#111111" />
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const makeStyles = () => StyleSheet.create({
  fill: { flex: 1 },
  top: { justifyContent: 'flex-start', paddingTop: 90, paddingBottom: 16 },
  // The bottom margin keeps the first message clear of the Back button
  title: { marginBottom: 52 },
  bubble: {
    maxWidth: '80%', padding: 10, borderRadius: 14, marginBottom: 8,
  },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.gold },
  theirs: {
    alignSelf: 'flex-start', backgroundColor: colors.card,
    borderWidth: 1, borderColor: colors.goldDark,
  },
  removed: { fontStyle: 'italic', opacity: 0.7 },
  action: { color: '#111111', fontWeight: 'bold', marginLeft: 16, padding: 4 },
  mineText: { color: '#111111', fontSize: 16 },
  theirsText: { color: colors.cream, fontSize: 16 },
  meta: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginTop: 4,
  },
  mineTime: { color: '#4A3A10', fontSize: 11 },
  theirsTime: { color: colors.placeholder, fontSize: 11 },
  mark: { flexDirection: 'row', alignItems: 'center', marginLeft: 8 },
  markText: { fontSize: 11, marginLeft: 3 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 8 },
  input: {
    flex: 1, maxHeight: 120, borderWidth: 1, borderColor: colors.goldDark, borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 10, color: colors.cream,
    backgroundColor: colors.card, fontSize: 16,
  },
  send: {
    width: 44, height: 44, borderRadius: 22, marginLeft: 8, backgroundColor: colors.gold,
    alignItems: 'center', justifyContent: 'center',
  },
});