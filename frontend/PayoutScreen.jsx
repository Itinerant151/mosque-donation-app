import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { API_URL } from './config';
import GoldButton from './GoldButton';
import PasswordInput from './PasswordInput';
import { Status } from './Loading';
import { colors, shared } from './theme';

// The mosque's bank account. Online donations are settled straight to it by Paystack, so
// there is no balance to withdraw.
export default function PayoutScreen({ token, onBack }) {
  const [summary, setSummary] = useState(null);
  const [message, setMessage] = useState('Loading...');
  const [editing, setEditing] = useState(false);
  const [banks, setBanks] = useState([]);
  const [search, setSearch] = useState('');
  const [bank, setBank] = useState(null);
  const [accountNumber, setAccountNumber] = useState('');
  const [resolvedName, setResolvedName] = useState('');
  const [password, setPassword] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
  const call = (path, body) => fetch(`${API_URL}/api/payouts/${path}`,
    body ? { method: 'POST', headers, body: JSON.stringify(body) } : { headers });

  async function load() {
    try {
      const response = await call('summary');
      if (!response.ok) throw new Error();
      const data = await response.json();
      setSummary(data);
      setMessage('');
      if (!data.account) setEditing(true);
    } catch {
      setMessage('Could not load your bank account.');
    }
  }

  useEffect(() => { load(); }, []);

  // The list of banks is only needed while adding an account
  useEffect(() => {
    if (!editing || banks.length) return;
    call('banks')
      .then((r) => { if (!r.ok) throw new Error(`error ${r.status}`); return r.json(); })
      .then(setBanks)
      .catch((e) => setNote(`Could not load the list of banks. (${e.message})`));
  }, [editing]);

  async function checkAccount() {
    if (busy) return;
    if (!bank) { setNote('Choose your bank.'); return; }
    if (!/^\d{10}$/.test(accountNumber)) { setNote('Enter the 10-digit account number.'); return; }
    setBusy(true);
    setNote('Please wait...');
    try {
      const response = await call('account/check', { accountNumber, bankCode: bank.code });
      if (response.status === 409) {
        setNote('Another mosque already uses this account. Please contact SadaqahHub.');
        return;
      }
      if (!response.ok) {
        setNote('Could not find that account. Please check the details.');
        return;
      }
      setResolvedName((await response.json()).accountName);
      setNote('');
    } catch {
      setNote('Cannot reach the server.');
    } finally {
      setBusy(false);
    }
  }

  async function saveAccount() {
    if (busy) return;
    if (!password) { setNote('Enter your password to save the account.'); return; }
    setBusy(true);
    setNote('Please wait...');
    try {
      const response = await call('account', { accountNumber, bankCode: bank.code, password });
      if (response.status === 403) { setNote('Wrong password.'); return; }
      if (response.status === 409) {
        setNote('Another mosque already uses this account. Please contact SadaqahHub.');
        return;
      }
      // 423: the account was confirmed in the meantime, so it is locked
      if (!response.ok && response.status !== 423) { setNote('Could not save the account.'); return; }
      setEditing(false);
      setPassword('');
      setNote('');
      await load();
    } catch {
      setNote('Cannot reach the server.');
    } finally {
      setBusy(false);
    }
  }

  function startEditing() {
    setEditing(true);
    setBank(null);
    setAccountNumber('');
    setResolvedName('');
    setNote('');
  }

  const term = search.trim().toLowerCase();
  const matches = !bank && term
    ? banks.filter((b) => b.name.toLowerCase().includes(term)).slice(0, 6) : [];
  const card = { borderWidth: 1, borderColor: colors.goldDark, borderRadius: 12, padding: 16,
    marginBottom: 12, backgroundColor: colors.card };
  const text = { color: colors.cream, lineHeight: 22 };
  const small = { color: colors.placeholder, fontSize: 13, marginTop: 6 };
  const link = { color: colors.gold, textDecorationLine: 'underline', marginTop: 8 };
  const account = summary?.account;

  return (
    <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 90, paddingBottom: 60 }}
      keyboardShouldPersistTaps="handled">
      <Text style={shared.heading}>Bank account</Text>
      <Status text={message} />

      {summary ? (
        <View style={card}>
          <Text style={small}>Received online through SadaqahHub</Text>
          <Text style={{ fontFamily: 'serif', fontSize: 30, color: colors.gold }}>
            ₦{Number(summary.earned).toLocaleString()}
          </Text>
        </View>
      ) : null}

      {summary && account && !editing ? (
        <View style={card}>
          <Text style={[text, { fontWeight: 'bold' }]}>{account.accountName}</Text>
          <Text style={text}>{account.bankName} · {account.accountNumber}</Text>
          <Text style={{ color: colors.gold, fontWeight: 'bold', marginTop: 8 }}>
            {account.verified ? 'Confirmed by SadaqahHub' : 'Waiting to be confirmed'}
          </Text>
          <Text style={small}>
            {account.verified
              ? 'Online donations go straight to this account through Paystack, less its fee. To change it, contact SadaqahHub.'
              : 'You cannot receive online donations until this account is confirmed.'}
          </Text>
          {account.verified ? null : (
            <Pressable onPress={startEditing}><Text style={link}>Change account</Text></Pressable>
          )}
        </View>
      ) : null}

      {summary && editing ? (
        <View style={card}>
          <Text style={text}>Online donations will be paid into this account.</Text>
          {bank ? (
            <Pressable onPress={() => { setBank(null); setResolvedName(''); }}>
              <Text style={link}>{bank.name} (change)</Text>
            </Pressable>
          ) : (
            <TextInput style={shared.input} placeholder="Search for your bank" value={search}
              placeholderTextColor={colors.placeholder} onChangeText={setSearch} />
          )}
          {matches.map((b) => (
            <Pressable key={b.code} style={{ paddingVertical: 8 }}
              onPress={() => { setBank(b); setSearch(''); setResolvedName(''); }}>
              <Text style={text}>{b.name}</Text>
            </Pressable>
          ))}
          <TextInput style={shared.input} placeholder="Account number (10 digits)"
            placeholderTextColor={colors.placeholder} value={accountNumber}
            onChangeText={(v) => { setAccountNumber(v); setResolvedName(''); }}
            keyboardType="numeric" maxLength={10} />
          <GoldButton label="Check account" onPress={checkAccount} />
          {resolvedName ? (
            <>
              <Text style={text}>Account name: {resolvedName}</Text>
              <PasswordInput placeholder="Your password" value={password}
                onChangeText={setPassword} />
              <GoldButton label="Save account" onPress={saveAccount} />
            </>
          ) : null}
          {note ? <Text style={shared.message}>{note}</Text> : null}
          {account ? (
            <Pressable onPress={() => setEditing(false)}><Text style={link}>Cancel</Text></Pressable>
          ) : null}
        </View>
      ) : null}

      <Pressable onPress={onBack}><Text style={shared.message}>Back</Text></Pressable>
    </ScrollView>
  );
}