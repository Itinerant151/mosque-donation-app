import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { API_URL } from './config';
import GoldButton from './GoldButton';
import { colors, shared } from './theme';

const ROLE_NAMES = {
  DONOR: 'Donor',
  MOSQUE_ADMIN: 'Mosque representative',
};

function Row({ label, value, styles }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value || '-'}</Text>
    </View>
  );
}

export default function ProfileScreen({ token, onBack, onNameChanged }) {
  const [profile, setProfile] = useState(null);
  const [message, setMessage] = useState('Loading...');
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const styles = makeStyles();

  useEffect(() => {
    fetch(`${API_URL}/api/profile`, { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data) => {
        setProfile(data);
        setMessage('');
      })
      .catch(() => setMessage('Could not load your profile.'));
  }, []);

  function startEditing() {
    setName(profile.name);
    setStatus('');
    setEditing(true);
  }

  async function saveName() {
    if (busy) return;
    const value = name.trim();
    if (!value) {
      setStatus('Enter your name.');
      return;
    }
    if (value.length > 100) {
      setStatus('That name is too long.');
      return;
    }
    setBusy(true);
    setStatus('Please wait...');
    try {
      const response = await fetch(`${API_URL}/api/profile/name`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: value }),
      });
      if (response.status === 401) {
        setStatus('Please log in again.');
        return;
      }
      if (!response.ok) {
        setStatus('Could not save your name.');
        return;
      }
      const data = await response.json();
      setProfile(data);
      onNameChanged(data.name);
      setEditing(false);
      setStatus('Name updated.');
    } catch {
      setStatus('Cannot reach the server.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={[shared.screen, styles.top]}>
      <Text style={shared.heading}>My profile</Text>
      {message ? <Text style={shared.message}>{message}</Text> : null}
      {profile ? (
        <ScrollView keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            {editing ? (
              <>
                <Text style={styles.label}>Name</Text>
                <TextInput style={shared.input} value={name} onChangeText={setName}
                  placeholder="Your name" placeholderTextColor={colors.placeholder}
                  maxLength={100} />
                <GoldButton label="Save" onPress={saveName} />
                <Pressable onPress={() => { setEditing(false); setStatus(''); }}>
                  <Text style={styles.link}>Cancel</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Row styles={styles} label="Name" value={profile.name} />
                <Pressable onPress={startEditing}>
                  <Text style={styles.link}>Edit name</Text>
                </Pressable>
              </>
            )}
            {status ? <Text style={[shared.message, styles.status]}>{status}</Text> : null}
            <Row styles={styles} label="Email" value={profile.email} />
            <Row styles={styles} label="Account type"
              value={ROLE_NAMES[profile.role] || profile.role} />
          </View>

          {profile.role === 'DONOR' ? (
            <View style={styles.card}>
              <Text style={styles.section}>Your giving</Text>
              <Row styles={styles} label="Total given"
                value={`₦${Number(profile.totalGiven || 0).toLocaleString()}`} />
              <Row styles={styles} label="Donations made" value={String(profile.donationCount)} />
            </View>
          ) : null}

          {profile.mosque ? (
            <View style={styles.card}>
              <Text style={styles.section}>Your mosque</Text>
              <Row styles={styles} label="Name" value={profile.mosque.name} />
              <Row styles={styles} label="Address" value={profile.mosque.address} />
              <Row styles={styles} label="City" value={profile.mosque.city} />
              <Row styles={styles} label="Country" value={profile.mosque.country} />
              <Row styles={styles} label="Contact phone" value={profile.mosque.phone} />
              <Row styles={styles} label="Status"
                value={profile.mosque.status === 'APPROVED' ? 'Approved' : profile.mosque.status} />
            </View>
          ) : null}
        </ScrollView>
      ) : null}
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
  section: { fontFamily: 'serif', fontSize: 18, color: colors.gold, marginBottom: 8 },
  row: { marginBottom: 10 },
  label: { color: colors.placeholder, fontSize: 13, marginBottom: 2 },
  value: { color: colors.cream, fontSize: 16 },
  link: { color: colors.gold, textDecorationLine: 'underline', marginBottom: 12, marginTop: 4 },
  status: { color: colors.gold, fontWeight: 'bold', marginBottom: 8 },
});