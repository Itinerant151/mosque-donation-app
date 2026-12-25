import { useEffect, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { API_URL } from './config';
import GoldButton from './GoldButton';
import { Status } from './Loading';
import PasswordInput from './PasswordInput';
import { colors, shared } from './theme';
import { checkEmail, checkPassword } from './validation';

// A mosque has two logins: the Imam who registered it and one committee member. Both can do
// the same things; only the Imam can add or remove the committee member.
export default function CommitteeScreen({ token, onBack, registerBack }) {
  const [overview, setOverview] = useState(null);
  const [message, setMessage] = useState('Loading...');
  const [notice, setNotice] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  const styles = makeStyles();

  const headers = { Authorization: `Bearer ${token}` };
  const jsonHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  function load() {
    fetch(`${API_URL}/api/committee`, { headers })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data) => {
        setOverview(data);
        setMessage('');
      })
      .catch(() => setMessage('Could not load the committee.'));
  }

  useEffect(() => {
    load();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') load();
    });
    return () => subscription.remove();
  }, []);

  // Back closes the removal question first
  useEffect(() => {
    if (!registerBack) return undefined;
    registerBack(() => {
      if (confirmRemove) {
        setConfirmRemove(false);
        return true;
      }
      return false;
    });
    return () => registerBack(null);
  }, [confirmRemove]);

  async function add() {
    if (busy) return;
    if (!name.trim() || !email.trim() || !password) {
      setNotice('Enter their name, email and a first password.');
      return;
    }
    const problem = checkEmail(email) || checkPassword(password);
    if (problem) {
      setNotice(problem);
      return;
    }
    setBusy(true);
    setNotice('Please wait...');
    try {
      const response = await fetch(`${API_URL}/api/committee`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ name, email, password }),
      });
      if (response.status === 409) {
        setNotice('That email is already used by another account, or you already have a committee member.');
      } else if (response.status === 403) {
        setNotice('Only the Imam who registered the mosque can add a committee member.');
      } else if (!response.ok) {
        setNotice('Check the details: a valid email and a strong enough password.');
      } else {
        setName('');
        setEmail('');
        setPassword('');
        setNotice('Added. Give them the email and password, and ask them to change the password after they log in.');
        load();
      }
    } catch {
      setNotice('Cannot reach the server.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id) {
    if (busy) return;
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch(`${API_URL}/api/committee/${id}`, {
        method: 'DELETE',
        headers,
      });
      if (!response.ok) {
        setNotice('Could not remove the committee member.');
      } else {
        setConfirmRemove(false);
        setNotice('Removed. That account can no longer act for the mosque.');
        load();
      }
    } catch {
      setNotice('Cannot reach the server.');
    } finally {
      setBusy(false);
    }
  }

  const member = overview?.members?.[0];

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={shared.heading}>Committee</Text>
      {notice ? <Text style={[shared.message, styles.strong]}>{notice}</Text> : null}
      <Status text={message} />

      {overview ? (
        <>
          <Text style={styles.text}>
            Your mosque has two logins with the same rights. Every approval and
            record is saved under the name of the person who made it.
          </Text>

          <Text style={styles.section}>LOGINS</Text>
          <View style={styles.card}>
            <Text style={styles.title}>{overview.imam}</Text>
            <Text style={styles.small}>Imam, registered the mosque</Text>
          </View>
          {member ? (
            <View style={styles.card}>
              <Text style={styles.title}>{member.name}</Text>
              <Text style={styles.small}>Committee member{member.email ? ` · ${member.email}` : ''}</Text>
              {overview.canManage ? (
                confirmRemove ? (
                  <View>
                    <Text style={styles.text}>
                      Remove {member.name}? Their account will no longer act for the mosque, but
                      what they did stays on record.
                    </Text>
                    <GoldButton label="Yes, remove" onPress={() => remove(member.id)} />
                    <Pressable onPress={() => setConfirmRemove(false)}>
                      <Text style={shared.message}>Cancel</Text>
                    </Pressable>
                  </View>
                ) : (
                  <Pressable onPress={() => setConfirmRemove(true)}>
                    <Text style={styles.link}>Remove committee member</Text>
                  </Pressable>
                )
              ) : null}
            </View>
          ) : null}

          {overview.canManage && !member ? (
            <>
              <Text style={styles.section}>ADD A COMMITTEE MEMBER</Text>
              <TextInput style={shared.input} placeholder="Full name"
                placeholderTextColor={colors.placeholder} value={name}
                onChangeText={setName} maxLength={100} />
              <TextInput style={shared.input} placeholder="Email"
                placeholderTextColor={colors.placeholder} value={email}
                onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
              <PasswordInput placeholder="First password" value={password}
                onChangeText={setPassword} />
              <GoldButton label="Add committee member" onPress={add} />
              <Text style={styles.small}>
                They log in with this email and password. Ask them to change the password
                after their first login.
              </Text>
            </>
          ) : null}

          {!overview.canManage ? (
            <Text style={styles.small}>
              Only the Imam who registered the mosque can add or remove the committee member.
            </Text>
          ) : null}
        </>
      ) : null}

      <Pressable onPress={onBack}>
        <Text style={shared.message}>Back</Text>
      </Pressable>
    </ScrollView>
  );
}

const makeStyles = () => StyleSheet.create({
  content: { padding: 24, paddingTop: 90, paddingBottom: 60 },
  section: {
    color: colors.gold, fontWeight: 'bold', letterSpacing: 1.5, marginTop: 16, marginBottom: 10,
  },
  card: {
    borderWidth: 1, borderColor: colors.goldDark, borderRadius: 12,
    padding: 16, marginBottom: 12, backgroundColor: colors.card,
  },
  title: { fontFamily: 'serif', fontSize: 18, color: colors.gold, marginBottom: 2 },
  text: { color: colors.cream, lineHeight: 22, marginBottom: 8 },
  small: { color: colors.placeholder, fontSize: 13, marginTop: 4, marginBottom: 4 },
  strong: { color: colors.gold, fontWeight: 'bold' },
  link: { color: colors.gold, textDecorationLine: 'underline', marginTop: 8 },
});