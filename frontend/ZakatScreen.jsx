import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { API_URL } from './config';
import GoldButton from './GoldButton';
import { colors, shared } from './theme';

const NISAB_GRAMS = 85; // gold
const FIELDS = [
  ['goldPrice', 'Price of 1g of gold today (₦)'],
  ['cash', 'Cash and bank savings (₦)'],
  ['gold', 'Value of your gold and silver (₦)'],
  ['goods', 'Value of goods for sale (₦)'],
  ['owed', 'Money owed to you that you expect back (₦)'],
  ['debts', 'Debts you must pay now (₦)'],
];

const money = (n) => `₦${Math.round(n).toLocaleString()}`;
const round2 = (n) => Math.round(n * 100) / 100;

export default function ZakatScreen({
  token, user, onBack, onLogin, onOpenRequests, registerBack,
}) {
  const [form, setForm] = useState({});
  const [result, setResult] = useState('');
  // The summary of the last calculation that came out above the nisab
  const [calc, setCalc] = useState(null);

  // The form for sending the Zakat to a mosque
  const [giving, setGiving] = useState(false);
  const [mosques, setMosques] = useState([]);
  const [mosquesMessage, setMosquesMessage] = useState('');
  const [search, setSearch] = useState('');
  const [mosqueId, setMosqueId] = useState(null);
  const [amount, setAmount] = useState('');
  const [sendMessage, setSendMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const styles = makeStyles();

  const isDonor = Boolean(token) && user?.role === 'DONOR';

  // Back closes the mosque form first, and only then leaves the page
  useEffect(() => {
    if (!registerBack) return undefined;
    registerBack(() => {
      if (giving) {
        setGiving(false);
        return true;
      }
      return false;
    });
    return () => registerBack(null);
  }, [giving]);

  function calculate() {
    const value = (key) => Number((form[key] || '0').replace(/,/g, ''));
    setCalc(null);
    setGiving(false);
    setSent(false);
    if (FIELDS.some(([key]) => !(value(key) >= 0)) || value('goldPrice') === 0) {
      setResult('Enter numbers only, including the gold price.');
      return;
    }
    const nisab = value('goldPrice') * NISAB_GRAMS;
    const wealth = value('cash') + value('gold') + value('goods') + value('owed') - value('debts');
    if (wealth < nisab) {
      setResult(`Your wealth is below the nisab of ${money(nisab)}, so no Zakat is due.`);
      return;
    }
    setResult(`Zakat due: ${money(wealth * 0.025)}\n(2.5% of ${money(wealth)}, nisab ${money(nisab)})`);
    setCalc({
      wealth: round2(wealth),
      nisab: round2(nisab),
      due: round2(wealth * 0.025),
    });
  }

  async function loadMosques() {
    setMosquesMessage('Loading mosques...');
    try {
      const response = await fetch(`${API_URL}/api/zakat/mosques`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setMosques(data);
      setMosquesMessage(data.length ? '' : 'No approved mosques yet.');
    } catch {
      setMosquesMessage('Could not load the mosques.');
    }
  }

  function startGiving() {
    setGiving(true);
    setSent(false);
    setSendMessage('');
    setMosqueId(null);
    setSearch('');
    setAmount(String(calc.due));
    loadMosques();
  }

  async function send() {
    if (busy) return;
    const value = Number(amount.replace(/,/g, ''));
    if (!mosqueId) {
      setSendMessage('Choose a mosque.');
      return;
    }
    if (!(value >= 100)) {
      setSendMessage('The smallest amount is ₦100.');
      return;
    }
    setBusy(true);
    setSendMessage('Please wait...');
    try {
      const response = await fetch(`${API_URL}/api/zakat/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          mosqueId,
          wealth: calc.wealth,
          nisab: calc.nisab,
          zakatDue: calc.due,
          amount: value,
        }),
      });
      if (response.status === 401) {
        setSendMessage('Please log in again.');
        return;
      }
      if (response.status === 403) {
        setSendMessage('Only donor accounts can send Zakat to a mosque.');
        return;
      }
      if (response.status === 409) {
        setSendMessage('You already have several requests waiting. Wait for a mosque to answer one first.');
        return;
      }
      if (!response.ok) {
        setSendMessage('Could not send the request. Please check the details.');
        return;
      }
      setGiving(false);
      setSent(true);
      setSendMessage('');
    } catch {
      setSendMessage('Cannot reach the server.');
    } finally {
      setBusy(false);
    }
  }

  const needle = search.trim().toLowerCase();
  const matches = mosques.filter((m) => (
    `${m.name} ${m.city || ''} ${m.country || ''}`.toLowerCase().includes(needle)
  ));

  return (
    <ScrollView
      contentContainerStyle={{ padding: 24, paddingTop: 60, paddingBottom: 80 }}
      keyboardShouldPersistTaps="handled">
      <Text style={shared.heading}>Zakat calculator</Text>
      {FIELDS.map(([key, label]) => (
        <TextInput key={key} style={shared.input} placeholder={label}
          placeholderTextColor={colors.placeholder} keyboardType="numeric"
          value={form[key] || ''}
          onChangeText={(text) => {
            setForm({ ...form, [key]: text });
            setResult('');
            setCalc(null);
            setGiving(false);
            setSent(false);
          }} />
      ))}
      <GoldButton label="Calculate" onPress={calculate} />
      <Text style={[shared.message, { fontSize: 18, color: colors.gold }]}>{result}</Text>

      {calc && !giving ? (
        <View style={styles.box}>
          <Text style={styles.text}>
            Would you like to give this Zakat through a mosque on SadaqahHub? Send it to the
            mosque for approval together with this result.
          </Text>
          {!token ? (
            <GoldButton label="Log in to give this Zakat" onPress={onLogin} />
          ) : isDonor ? (
            <GoldButton label="Give this Zakat to a mosque" onPress={startGiving} />
          ) : (
            <Text style={styles.small}>Only donor accounts can send Zakat to a mosque.</Text>
          )}
        </View>
      ) : null}

      {calc && giving ? (
        <View style={styles.box}>
          <Text style={styles.heading}>Send to a mosque</Text>
          <Text style={styles.small}>
            The mosque sees your wealth, the nisab and the Zakat due. It does not see the
            individual figures you typed. The mosque must approve your request before you can pay.
          </Text>
          <TextInput style={shared.input} placeholder="Search for a mosque"
            placeholderTextColor={colors.placeholder} value={search} onChangeText={setSearch} />
          {mosquesMessage ? <Text style={shared.message}>{mosquesMessage}</Text> : null}
          {matches.slice(0, 20).map((m) => (
            <Pressable key={m.id} onPress={() => setMosqueId(m.id)}
              style={[styles.row, mosqueId === m.id && styles.rowOn]}>
              <Text style={styles.rowTitle}>{m.name}</Text>
              <Text style={styles.small}>
                {[m.city, m.country].filter(Boolean).join(', ')}
              </Text>
            </Pressable>
          ))}
          {matches.length > 20 ? (
            <Text style={styles.small}>Showing the first 20. Type a name to narrow it down.</Text>
          ) : null}
          <Text style={[styles.small, { marginTop: 12 }]}>
            Amount to give (₦). It is filled in with your Zakat due, and you can change it.
          </Text>
          <TextInput style={shared.input} placeholder="Amount (₦)"
            placeholderTextColor={colors.placeholder} keyboardType="numeric"
            value={amount} onChangeText={setAmount} />
          <GoldButton label="Send request" onPress={send} />
          {sendMessage ? <Text style={[shared.message, styles.strong]}>{sendMessage}</Text> : null}
          <Pressable onPress={() => setGiving(false)}>
            <Text style={shared.message}>Cancel</Text>
          </Pressable>
        </View>
      ) : null}

      {sent ? (
        <View style={styles.box}>
          <Text style={[styles.text, styles.strong]}>
            Your request was sent. When the mosque approves it, you can pay from My Zakat requests.
          </Text>
        </View>
      ) : null}

      {isDonor && onOpenRequests ? (
        <Pressable onPress={onOpenRequests}>
          <Text style={styles.link}>My Zakat requests</Text>
        </Pressable>
      ) : null}

      <Text style={shared.message}>
        Zakat applies once your wealth has stayed at or above the nisab for a lunar year.
        This is a guide; ask a knowledgeable scholar about your own case.
      </Text>
      <Pressable onPress={onBack}>
        <Text style={shared.message}>Back</Text>
      </Pressable>
    </ScrollView>
  );
}

const makeStyles = () => StyleSheet.create({
  box: {
    borderWidth: 1, borderColor: colors.goldDark, borderRadius: 12,
    padding: 16, marginTop: 12, backgroundColor: colors.card,
  },
  heading: { fontFamily: 'serif', fontSize: 20, color: colors.gold, marginBottom: 6 },
  text: { color: colors.cream, lineHeight: 22, marginBottom: 8 },
  small: { color: colors.placeholder, fontSize: 13, marginBottom: 8 },
  strong: { color: colors.gold, fontWeight: 'bold' },
  link: {
    color: colors.gold, textDecorationLine: 'underline', textAlign: 'center', marginTop: 16,
  },
  row: {
    borderWidth: 1, borderColor: colors.goldDark, borderRadius: 10,
    padding: 12, marginBottom: 8,
  },
  rowOn: { borderColor: colors.gold, borderWidth: 2 },
  rowTitle: { color: colors.cream, fontWeight: 'bold' },
});