import * as Sharing from 'expo-sharing';
import { useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { API_URL } from './config';
import GoldButton from './GoldButton';
import { Status } from './Loading';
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
  const [capturing, setCapturing] = useState(false);
  const [busy, setBusy] = useState(false);
  const paper = useRef(null); // the part of the screen that becomes the picture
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

  // Empty for donations made before the account was recorded
  const paidTo = receipt?.paidToBank
    ? `${receipt.paidToName}\n${receipt.paidToBank} · ${receipt.paidToNumber}` : '';

  // The receipt as plain text, for sharing by message, email or any other app
  function receiptText() {
    return [
      'SadaqahHub donation receipt',
      `Receipt number: ${receipt.reference}`,
      `Amount: ${amount}`,
      `Mosque: ${receipt.mosque}`,
      `Campaign: ${receipt.campaign}`,
      ...(paidTo ? [`Paid to: ${paidTo.replace('\n', ', ')}`] : []),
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

  // Takes a picture of the receipt and opens the phone's share sheet, where it can be saved to
  // the gallery or sent on. The picture leaves out the email address, because it is meant to
  // be passed on.
  async function saveImage() {
    if (busy) return;
    setBusy(true);
    setStatus('');
    try {
      setCapturing(true);
      await new Promise((resolve) => setTimeout(resolve, 250)); // let the screen redraw first
      // A browser has no share sheet for files, so there the picture is downloaded
      if (Platform.OS === 'web') {
        const data = await captureRef(paper, { format: 'png', result: 'data-uri' });
        const link = document.createElement('a');
        link.href = data;
        link.download = `receipt-${receipt.reference}.png`;
        link.click();
        return;
      }
      const uri = await captureRef(paper, { format: 'png', quality: 1 });
      if (!(await Sharing.isAvailableAsync())) {
        setStatus('Saving a picture is not available here.');
        return;
      }
      await Sharing.shareAsync(uri, {
        mimeType: 'image/png',
        UTI: 'public.png',
        dialogTitle: 'Save or share your receipt',
      });
    } catch (e) {
      console.warn('Receipt picture failed', e);
      setStatus('Could not make the picture. Please try again.');
    } finally {
      setCapturing(false);
      setBusy(false);
    }
  }

  return (
    <View style={[shared.screen, styles.top]}>
      <Text style={shared.heading}>Receipt</Text>
      <Status text={message} />
      {receipt ? (
        <ScrollView>
          <View ref={paper} collapsable={false} style={styles.paper}>
            <Text style={styles.brand}>SadaqahHub</Text>
            <Text style={styles.kind}>Donation receipt</Text>
            <View style={styles.card}>
              <Text style={styles.amount}>{amount}</Text>
              <Text style={styles.thanks}>JazakAllahu Khayran</Text>
              <Row styles={styles} label="Mosque" value={receipt.mosque} />
              <Row styles={styles} label="Campaign" value={receipt.campaign} />
              {paidTo ? <Row styles={styles} label="Paid to" value={paidTo} /> : null}
              <Row styles={styles} label="Date" value={formatDate(receipt.date)} />
              <Row styles={styles} label="Donor" value={receipt.donorName} />
              {capturing ? null : (
                <Row styles={styles} label="Email" value={receipt.donorEmail} />
              )}
              {receipt.anonymous ? (
                <Text style={styles.note}>
                  You gave anonymously. The mosque sees "Anonymous", not your name.
                </Text>
              ) : null}
              <Row styles={styles} label="Receipt number" value={receipt.reference} />
            </View>
          </View>
          <GoldButton label="Save as image" onPress={saveImage} />
          <GoldButton label="Share as text" onPress={share} />
          {status ? <Text style={shared.message}>{status}</Text> : null}
        </ScrollView>
      ) : null}
    </View>
  );
}

const makeStyles = () => StyleSheet.create({
  top: { justifyContent: 'flex-start', paddingTop: 90, paddingBottom: 40 },
  // The picture has its own solid background, so it looks right wherever it is shared
  paper: { backgroundColor: colors.background, padding: 16, borderRadius: 14, marginBottom: 16 },
  brand: {
    fontFamily: 'serif', fontSize: 24, color: colors.gold, textAlign: 'center',
    letterSpacing: 1,
  },
  kind: { color: colors.placeholder, textAlign: 'center', marginBottom: 12 },
  card: {
    borderWidth: 1, borderColor: colors.goldDark, borderRadius: 12,
    padding: 16, backgroundColor: colors.card,
  },
  amount: { fontFamily: 'serif', fontSize: 32, color: colors.gold, textAlign: 'center' },
  thanks: { color: colors.cream, textAlign: 'center', marginBottom: 16, marginTop: 4 },
  row: { marginBottom: 10 },
  label: { color: colors.placeholder, fontSize: 13, marginBottom: 2 },
  value: { color: colors.cream, fontSize: 16 },
  note: { color: colors.placeholder, fontSize: 13, marginBottom: 10 },
});