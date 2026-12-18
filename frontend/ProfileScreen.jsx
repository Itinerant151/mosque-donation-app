import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { API_URL } from './config';
import GoldButton from './GoldButton';
import { colors, shared } from './theme';

const ROLE_NAMES = {
  DONOR: 'Donor',
  MOSQUE_ADMIN: 'Mosque representative',
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// "+234 801 111 1111" and "+2348011111111" count as the same number
const digitsOf = (phone) => (phone || '').replace(/[^0-9]/g, '');

function Row({ label, value, styles }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value || '-'}</Text>
    </View>
  );
}

// A labelled text box for the forms
function Field({ label, styles, ...inputProps }) {
  return (
    <>
      <Text style={styles.label}>{label}</Text>
      <TextInput style={shared.input} placeholderTextColor={colors.placeholder}
        {...inputProps} />
    </>
  );
}

export default function ProfileScreen({ token, onProfileChanged }) {
  const [profile, setProfile] = useState(null);
  const [message, setMessage] = useState('Loading...');
  const [editingName, setEditingName] = useState(false);
  const [editingEmail, setEditingEmail] = useState(false);
  const [editingMosque, setEditingMosque] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [status, setStatus] = useState('');
  // Which card the status message appears in, so it shows next to the form being used
  const [statusOnMosque, setStatusOnMosque] = useState(false);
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

  function startEditingName() {
    setEditingEmail(false);
    setEditingMosque(false);
    setStatusOnMosque(false);
    setName(profile.name);
    setStatus('');
    setEditingName(true);
  }

  function startEditingEmail() {
    setEditingName(false);
    setEditingMosque(false);
    setStatusOnMosque(false);
    setEmail('');
    setPassword('');
    setStatus('');
    setEditingEmail(true);
  }

  function startEditingMosque() {
    setEditingName(false);
    setEditingEmail(false);
    setStatusOnMosque(true);
    setAddress(profile.mosque.address || '');
    setCity(profile.mosque.city || '');
    setCountry(profile.mosque.country || '');
    setContactName(profile.mosque.secondContactName || '');
    setContactPhone(profile.mosque.secondContactPhone || '');
    setStatus('');
    setEditingMosque(true);
  }

  // Sends one change to the backend and returns the updated profile, or null after
  // showing why it failed. errors maps a status code to the message to show.
  async function send(path, body, errors) {
    setBusy(true);
    setStatus('Please wait...');
    try {
      const response = await fetch(`${API_URL}/api/profile/${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });
      if (response.status === 401) {
        setStatus('Please log in again.');
        return null;
      }
      if (!response.ok) {
        setStatus(errors[response.status] || 'Could not save your change.');
        return null;
      }
      return await response.json();
    } catch {
      setStatus('Cannot reach the server.');
      return null;
    } finally {
      setBusy(false);
    }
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
    const data = await send('name', { name: value }, {
      400: 'Enter a name of up to 100 characters.',
    });
    if (!data) return;
    setProfile(data);
    onProfileChanged({ name: data.name });
    setEditingName(false);
    setStatus('Name updated.');
  }

  async function saveEmail() {
    if (busy) return;
    const value = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(value)) {
      setStatus('Enter a valid email address.');
      return;
    }
    if (value === profile.email) {
      setStatus('That is already your email.');
      return;
    }
    if (!password) {
      setStatus('Enter your password to confirm.');
      return;
    }
    const data = await send('email', { email: value, password }, {
      400: 'Enter a valid email address.',
      403: 'Wrong password.',
      409: 'That email is already in use.',
    });
    if (!data) return;
    setProfile(data);
    onProfileChanged({ email: data.email });
    setPassword('');
    setEditingEmail(false);
    setStatus('Email updated. Use it the next time you log in.');
  }

  async function saveMosque() {
    if (busy) return;
    const values = {
      address: address.trim(),
      city: city.trim(),
      country: country.trim(),
      secondContactName: contactName.trim(),
      secondContactPhone: contactPhone.trim(),
    };
    if (Object.values(values).some((v) => !v)) {
      setStatus('Fill in every field.');
      return;
    }
    if (digitsOf(values.secondContactPhone) === digitsOf(profile.mosque.phone)) {
      setStatus('The second contact needs a different phone number from the mosque phone.');
      return;
    }
    // The main phone is sent unchanged; the server ignores it and keeps the stored one
    const data = await send('mosque', { ...values, phone: profile.mosque.phone }, {
      400: 'Check the details: fill in every field, and use a different second contact number.',
      403: 'Only the mosque representative can change these details.',
      404: 'No approved mosque was found for your account.',
    });
    if (!data) return;
    setProfile(data);
    setEditingMosque(false);
    setStatus('Mosque details updated.');
  }

  const statusText = status ? (
    <Text style={[shared.message, styles.status]}>{status}</Text>
  ) : null;

  return (
    <View style={[shared.screen, styles.top]}>
      <Text style={shared.heading}>My profile</Text>
      {message ? <Text style={shared.message}>{message}</Text> : null}
      {profile ? (
        <ScrollView keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            {editingName ? (
              <>
                <Field styles={styles} label="Name" value={name} onChangeText={setName}
                  placeholder="Your name" maxLength={100} />
                <GoldButton label="Save name" onPress={saveName} />
                <Pressable onPress={() => { setEditingName(false); setStatus(''); }}>
                  <Text style={styles.link}>Cancel</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Row styles={styles} label="Name" value={profile.name} />
                <Pressable onPress={startEditingName}>
                  <Text style={styles.link}>Edit name</Text>
                </Pressable>
              </>
            )}

            {editingEmail ? (
              <>
                <Field styles={styles} label="New email" value={email} onChangeText={setEmail}
                  placeholder="New email address" autoCapitalize="none" autoCorrect={false}
                  keyboardType="email-address" maxLength={150} />
                <Field styles={styles} label="Your password" value={password}
                  onChangeText={setPassword} placeholder="Password" secureTextEntry
                  autoCapitalize="none" />
                <GoldButton label="Save email" onPress={saveEmail} />
                <Pressable onPress={() => { setEditingEmail(false); setStatus(''); }}>
                  <Text style={styles.link}>Cancel</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Row styles={styles} label="Email" value={profile.email} />
                <Pressable onPress={startEditingEmail}>
                  <Text style={styles.link}>Change email</Text>
                </Pressable>
              </>
            )}

            {!statusOnMosque ? statusText : null}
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
              <Row styles={styles} label="Contact phone" value={profile.mosque.phone} />
              <Row styles={styles} label="Status"
                value={profile.mosque.status === 'APPROVED' ? 'Approved' : profile.mosque.status} />

              {editingMosque ? (
                <>
                  <Field styles={styles} label="Address" value={address}
                    onChangeText={setAddress} placeholder="Street address" maxLength={200} />
                  <Field styles={styles} label="City" value={city} onChangeText={setCity}
                    placeholder="City" maxLength={100} />
                  <Field styles={styles} label="Country" value={country}
                    onChangeText={setCountry} placeholder="Country" maxLength={100} />
                  <Field styles={styles} label="Second contact" value={contactName}
                    onChangeText={setContactName} placeholder="Second contact name"
                    maxLength={100} />
                  <Field styles={styles} label="Second contact phone" value={contactPhone}
                    onChangeText={setContactPhone} placeholder="Second contact phone"
                    keyboardType="phone-pad" maxLength={20} />
                  {statusText}
                  <GoldButton label="Save mosque details" onPress={saveMosque} />
                  <Pressable onPress={() => { setEditingMosque(false); setStatus(''); }}>
                    <Text style={styles.link}>Cancel</Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <Row styles={styles} label="Address" value={profile.mosque.address} />
                  <Row styles={styles} label="City" value={profile.mosque.city} />
                  <Row styles={styles} label="Country" value={profile.mosque.country} />
                  <Row styles={styles} label="Second contact"
                    value={profile.mosque.secondContactName} />
                  <Row styles={styles} label="Second contact phone"
                    value={profile.mosque.secondContactPhone} />
                  <Pressable onPress={startEditingMosque}>
                    <Text style={styles.link}>Edit mosque details</Text>
                  </Pressable>
                  {statusOnMosque ? statusText : null}
                  <Text style={styles.note}>
                    The mosque name and main phone were checked when your mosque was approved,
                    so they cannot be changed here. To correct them, contact SadaqahHub support.
                  </Text>
                </>
              )}
            </View>
          ) : null}
        </ScrollView>
      ) : null}
    </View>
  );
}

const makeStyles = () => StyleSheet.create({
  top: { justifyContent: 'flex-start', paddingTop: 90, paddingBottom: 20 },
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
  note: { color: colors.placeholder, fontSize: 13, lineHeight: 19 },
});