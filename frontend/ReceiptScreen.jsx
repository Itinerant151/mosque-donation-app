import { useEffect, useState } from 'react';
import { ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { API_URL } from './config';
import GoldButton from './GoldButton';
import { colors, shared } from './theme';

function Row({ label, value, styles }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value || '-'}</Text>
    </View>
  );
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString();
}

export default function ReceiptScreen({ token, id }) {
  const [receipt, setReceipt] = useState(null);
  const [message, setMessage] = useState('Loading...');
  const [status, setStatus] = useState('');
  const styles = makeStyles();

  useEffect(() => {
    fetch(`${API_URL}/api/donations/${id}/receipt`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data) => {
        setReceipt(data);
        setMessage('');
      })
      .catch(() => setMessage('Could not load this receipt.'));
  }, []);

  const amount = receipt ? `₦${Number(receipt.amount).toLocaleString()}` : '';

  // The receipt as plain text, for sharing by message, email or any other app
  function receiptText() {
    return [
      'SadaqahHub donation receipt',
      `Receipt number: ${receipt.reference}`,
      `Amount: ${amount}`,
      `Mosque: ${receipt.mosque}`,
      `Campaign: ${receipt.campaign}`,
      `Date: ${formatDate(receipt.date)}`,
      `Donor: ${receipt.donorName}`,
      '',
      'JazakAllahu Khayran for your generosity.',
    ].join('\n');
  }

  async function share() {
    setStatus('');
    try {
      await Share.share({ message: receiptText() });
    } catch {
      setStatus('Sharing is not available here.');
    }
  }

  return (
    <View style={[shared.screen, styles.top]}>
      <Text style={shared.heading}>Receipt</Text>
      {message ? <Text style={shared.message}>{message}</Text> : null}
      {receipt ? (
        <ScrollView>
          <View style={styles.card}>
            <Text style={styles.amount}>{amount}</Text>
            <Text style={styles.thanks}>JazakAllahu Khayran</Text>
            <Row styles={styles} label="Mosque" value={receipt.mosque} />
            <Row styles={styles} label="Campaign" value={receipt.campaign} />
            <Row styles={styles} label="Date" value={formatDate(receipt.date)} />
            <Row styles={styles} label="Donor" value={receipt.donorName} />
            <Row styles={styles} label="Email" value={receipt.donorEmail} />
            {receipt.anonymous ? (
              <Text style={styles.note}>
                You gave anonymously. The mosque sees "Anonymous", not your name.
              </Text>
            ) : null}
            <Row styles={styles} label="Receipt number" value={receipt.reference} />
          </View>
          <GoldButton label="Share receipt" onPress={share} />
          {status ? <Text style={shared.message}>{status}</Text> : null}
        </ScrollView>
      ) : null}
    </View>
  );
}

const makeStyles = () => StyleSheet.create({
  top: { justifyContent: 'flex-start', paddingTop: 90, paddingBottom: 40 },
  card: {
    borderWidth: 1, borderColor: colors.goldDark, borderRadius: 12,
    padding: 16, marginBottom: 16, backgroundColor: colors.card,
  },
  amount: { fontFamily: 'serif', fontSize: 32, color: colors.gold, textAlign: 'center' },
  thanks: { color: colors.cream, textAlign: 'center', marginBottom: 16, marginTop: 4 },
  row: { marginBottom: 10 },
  label: { color: colors.placeholder, fontSize: 13, marginBottom: 2 },
  value: { color: colors.cream, fontSize: 16 },
  note: { color: colors.placeholder, fontSize: 13, marginBottom: 10 },
});