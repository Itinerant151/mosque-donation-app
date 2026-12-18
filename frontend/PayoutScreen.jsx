import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { API_URL } from './config';
import GoldButton from './GoldButton';
import PasswordInput from './PasswordInput';
import { colors, shared } from './theme';

const money = (n) => `₦${Number(n).toLocaleString()}`;
const LABELS = { PENDING: 'Processing', SUCCESS: 'Sent', FAILED: 'Failed' };

export default function PayoutScreen({ token, onBack }) {
  const [summary, setSummary] = useState(null);
  const [message, setMessage] = useState('Loading...');

  // Saving a bank account
  const [editing, setEditing] = useState(false);
  const [banks, setBanks] = useState([]);
  const [bankSearch, setBankSearch] = useState('');
  const [bank, setBank] = useState(null);
  const [accountNumber, setAccountNumber] = useState('');
  const [resolvedName, setResolvedName] = useState('');
  const [accountPassword, setAccountPassword] = useState('');
  const [accountMessage, setAccountMessage] = useState('');

  // Making a withdrawal
  const [amount, setAmount] = useState('');
  const [withdrawPassword, setWithdrawPassword] = useState('');
  const [withdrawMessage, setWithdrawMessage] = useState('');

  const [busy, setBusy] = useState(false);
  const styles = makeStyles();

  const headers = { Authorization: `Bearer ${token}` };
  const jsonHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  function loadSummary() {
    fetch(`${API_URL}/api/payouts/summary`, { headers })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data) => {
        setSummary(data);
        setMessage('');
        if (!data.account) setEditing(true);
      })
      .catch(() => setMessage('Could not load your balance.'));
  }

  useEffect(() => {
    loadSummary();
  }, []);

  // The list of banks is only needed while adding an account
  useEffect(() => {
    if (!editing || banks.length) return;
    fetch(`${API_URL}/api/payouts/banks`, { headers })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then(setBanks)
      .catch(() => setAccountMessage('Could not load the list of banks.'));
  }, [editing]);

  function startEditing() {
    setEditing(true);
    setBank(null);
    setBankSearch('');
    setAccountNumber('');
    setResolvedName('');
    setAccountPassword('');
    setAccountMessage('');
  }

  async function checkAccount() {
    if (busy) return;
    if (!bank) {
      setAccountMessage('Choose your bank.');
      return;
    }
    if (!/^\d{10}$/.test(accountNumber)) {
      setAccountMessage('Enter the 10-digit account number.');
      return;
    }
    setBusy(true);
    setAccountMessage('Please wait...');
    setResolvedName('');
    try {
      const response = await fetch(`${API_URL}/api/payouts/account/check`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ accountNumber, bankCode: bank.code }),
      });
      if (response.status === 422) {
        setAccountMessage('Could not find that account. In test mode, use 1000000001 with Zenith Bank.');
        return;
      }
      if (!response.ok) {
        setAccountMessage('Please check the details.');
        return;
      }
      const data = await response.json();
      setResolvedName(data.accountName);
      setAccountMessage('');
    } catch {
      setAccountMessage('Cannot reach the server.');
    } finally {
      setBusy(false);
    }
  }

  async function saveAccount() {
    if (busy) return;
    if (!resolvedName) {
      setAccountMessage('Check the account first.');
      return;
    }
    if (!accountPassword) {
      setAccountMessage('Enter your password to save the account.');
      return;
    }
    setBusy(true);
    setAccountMessage('Please wait...');
    try {
      const response = await fetch(`${API_URL}/api/payouts/account`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ accountNumber, bankCode: bank.code, password: accountPassword }),
      });
      if (response.status === 403) {
        setAccountMessage('Wrong password.');
        return;
      }
      if (response.status === 423) {
        // The account was confirmed in the meantime, so it is locked
        setEditing(false);
        setAccountPassword('');
        setAccountMessage('');
        loadSummary();
        return;
      }
      if (!response.ok) {
        setAccountMessage('Could not save the account.');
        return;
      }
      setEditing(false);
      setAccountPassword('');
      setAccountMessage('');
      loadSummary();
    } catch {
      setAccountMessage('Cannot reach the server.');
    } finally {
      setBusy(false);
    }
  }

  async function withdraw() {
    if (busy) return;
    const value = Number(amount.replace(/,/g, ''));
    if (!value || value < 100) {
      setWithdrawMessage('Enter an amount of at least ₦100.');
      return;
    }
    if (!withdrawPassword) {
      setWithdrawMessage('Enter your password to confirm.');
      return;
    }
    setBusy(true);
    setWithdrawMessage('Please wait...');
    try {
      const response = await fetch(`${API_URL}/api/payouts/withdraw`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ amount: value, password: withdrawPassword }),
      });
      if (response.status === 403) {
        setWithdrawMessage('Wrong password.');
        return;
      }
      if (response.status === 423) {
        setWithdrawMessage('Your bank account has not been confirmed by SadaqahHub yet.');
        loadSummary();
        return;
      }
      if (response.status === 409) {
        setWithdrawMessage('That is more than your available balance.');
        return;
      }
      if (!response.ok) {
        setWithdrawMessage('Please check the amount.');
        return;
      }
      const item = await response.json();
      if (item.status === 'SUCCESS') setWithdrawMessage('Withdrawal sent to your bank account.');
      else if (item.status === 'PENDING') setWithdrawMessage('Your withdrawal is being processed.');
      else setWithdrawMessage(item.note || 'The withdrawal failed.');
      setAmount('');
      setWithdrawPassword('');
      loadSummary();
    } catch {
      setWithdrawMessage('Cannot reach the server.');
    } finally {
      setBusy(false);
    }
  }

  const search = bankSearch.trim().toLowerCase();
  const matches = !bank && search
    ? banks.filter((b) => b.name.toLowerCase().includes(search)).slice(0, 6)
    : [];

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={shared.heading}>Withdrawals</Text>
      {message ? <Text style={shared.message}>{message}</Text> : null}

      {summary ? (
        <>
          <View style={styles.card}>
            <Text style={styles.label}>Available to withdraw</Text>
            <Text style={styles.balance}>{money(summary.available)}</Text>
            <Text style={styles.small}>
              Donated online: {money(summary.earned)} · Withdrawn: {money(summary.withdrawn)}
              {Number(summary.pending) > 0 ? ` · Processing: ${money(summary.pending)}` : ''}
            </Text>
            <Text style={styles.small}>
              Offline donations are not included, because the mosque already holds that cash.
            </Text>
          </View>

          <Text style={styles.section}>BANK ACCOUNT</Text>
          <View style={styles.card}>
            {summary.account && !editing ? (
              <>
                <Text style={styles.value}>{summary.account.accountName}</Text>
                <Text style={styles.text}>
                  {summary.account.bankName} · {summary.account.accountNumber}
                </Text>
                {summary.account.verified ? (
                  <>
                    <Text style={[styles.strong, styles.status]}>Confirmed by SadaqahHub</Text>
                    <Text style={styles.small}>
                      This account is locked so that donations can only go where they should.
                      To change it, contact SadaqahHub support.
                    </Text>
                  </>
                ) : (
                  <>
                    <Text style={[styles.strong, styles.status]}>
                      Waiting for SadaqahHub to confirm this account
                    </Text>
                    <Text style={styles.small}>
                      You can withdraw as soon as it is confirmed. Until then you can still
                      correct the details.
                    </Text>
                    <Pressable onPress={startEditing}>
                      <Text style={styles.link}>Change account</Text>
                    </Pressable>
                  </>
                )}
              </>
            ) : (
              <>
                <Text style={styles.text}>
                  Withdrawals are sent to this account. SadaqahHub checks it before you can
                  withdraw. Test mode: account 1000000001, Zenith Bank.
                </Text>
                {bank ? (
                  <View style={styles.chosen}>
                    <Text style={styles.value}>{bank.name}</Text>
                    <Pressable onPress={() => { setBank(null); setResolvedName(''); }}>
                      <Text style={styles.link}>Change bank</Text>
                    </Pressable>
                  </View>
                ) : (
                  <TextInput style={shared.input} placeholder="Search for your bank"
                    placeholderTextColor={colors.placeholder} value={bankSearch}
                    onChangeText={setBankSearch} autoCapitalize="none" />
                )}
                {matches.map((b) => (
                  <Pressable key={b.code} style={styles.option}
                    onPress={() => { setBank(b); setBankSearch(''); setResolvedName(''); }}>
                    <Text style={styles.text}>{b.name}</Text>
                  </Pressable>
                ))}
                <TextInput style={shared.input} placeholder="Account number (10 digits)"
                  placeholderTextColor={colors.placeholder} value={accountNumber}
                  onChangeText={(text) => { setAccountNumber(text); setResolvedName(''); }}
                  keyboardType="numeric" maxLength={10} />
                <GoldButton label="Check account" onPress={checkAccount} />
                {resolvedName ? (
                  <>
                    <Text style={styles.confirmName}>Account name: {resolvedName}</Text>
                    <PasswordInput placeholder="Your password" value={accountPassword}
                      onChangeText={setAccountPassword} />
                    <GoldButton label="Save account" onPress={saveAccount} />
                  </>
                ) : null}
                {accountMessage ? <Text style={[shared.message, styles.strong]}>{accountMessage}</Text> : null}
                {summary.account ? (
                  <Pressable onPress={() => { setEditing(false); setAccountMessage(''); }}>
                    <Text style={shared.message}>Cancel</Text>
                  </Pressable>
                ) : null}
              </>
            )}
          </View>

          {summary.account && summary.account.verified && !editing ? (
            <>
              <Text style={styles.section}>WITHDRAW</Text>
              <View style={styles.card}>
                <TextInput style={shared.input} placeholder="Amount (₦)"
                  placeholderTextColor={colors.placeholder} value={amount}
                  onChangeText={setAmount} keyboardType="numeric" />
                <PasswordInput placeholder="Your password" value={withdrawPassword}
                  onChangeText={setWithdrawPassword} />
                <GoldButton label="Withdraw" onPress={withdraw} />
                {withdrawMessage ? (
                  <Text style={[shared.message, styles.strong]}>{withdrawMessage}</Text>
                ) : null}
              </View>
            </>
          ) : null}

          <Text style={styles.section}>HISTORY</Text>
          {summary.withdrawals.length === 0 ? (
            <Text style={styles.small}>No withdrawals yet.</Text>
          ) : null}
          {summary.withdrawals.map((w) => (
            <View key={w.id} style={styles.card}>
              <Text style={styles.amount}>{money(w.amount)}</Text>
              <Text style={styles.text}>{w.accountName} · {w.bankName}</Text>
              <Text style={styles.small}>
                {new Date(w.date).toLocaleDateString()} · {LABELS[w.status] || w.status}
              </Text>
              {w.note ? <Text style={styles.small}>{w.note}</Text> : null}
            </View>
          ))}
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
  section: { color: colors.gold, fontWeight: 'bold', letterSpacing: 1.5, marginTop: 8, marginBottom: 10 },
  card: {
    borderWidth: 1, borderColor: colors.goldDark, borderRadius: 12,
    padding: 16, marginBottom: 12, backgroundColor: colors.card,
  },
  label: { color: colors.placeholder, fontSize: 13 },
  balance: { fontFamily: 'serif', fontSize: 32, color: colors.gold, marginVertical: 4 },
  amount: { fontFamily: 'serif', fontSize: 20, color: colors.gold, marginBottom: 2 },
  value: { color: colors.cream, fontSize: 16, fontWeight: 'bold' },
  text: { color: colors.cream, lineHeight: 22 },
  small: { color: colors.placeholder, fontSize: 13, marginTop: 4 },
  strong: { color: colors.gold, fontWeight: 'bold' },
  status: { marginTop: 10 },
  link: { color: colors.gold, textDecorationLine: 'underline', marginTop: 8 },
  chosen: { marginVertical: 8 },
  option: {
    borderWidth: 1, borderColor: colors.goldDark, borderRadius: 8,
    padding: 10, marginBottom: 6,
  },
  confirmName: { color: colors.gold, fontWeight: 'bold', marginVertical: 10 },
});