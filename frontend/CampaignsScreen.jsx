import { useEffect, useState } from 'react';
import { FlatList, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { API_URL } from './config';
import GoldButton from './GoldButton';
import { colors, shared } from './theme';

function CampaignCard({ item, token, onLogin }) {
  const [amount, setAmount] = useState('');
  const [paymentUrl, setPaymentUrl] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function donate() {
    if (busy) return;
    const value = Number(amount.replace(/,/g, ''));
    if (!value || value < 100) {
      setMessage('Enter an amount of at least ₦100.');
      return;
    }
    setBusy(true);
    setMessage('Please wait...');
    try {
      const response = await fetch(`${API_URL}/api/donations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ campaignId: item.id, amount: value }),
      });
      if (response.status === 401) {
        setMessage('Please log in again.');
        return;
      }
      if (!response.ok) {
        setMessage('Could not start the donation.');
        return;
      }
      const data = await response.json();
      setPaymentUrl(data.paymentUrl);
      setMessage('');
    } catch {
      setMessage('Cannot reach the server.');
    } finally {
      setBusy(false);
    }
  }

  function openPayment() {
    Linking.openURL(paymentUrl);
    setPaymentUrl('');
    setAmount('');
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{item.title}</Text>
      <Text style={styles.mosque}>{item.mosqueName}, {item.city}, {item.country}</Text>
      <Text style={styles.text}>{item.description}</Text>
      <Text style={[styles.text, styles.target]}>Target: ₦{item.targetAmount.toLocaleString()}</Text>

      {!token ? (
        <GoldButton label="Log in to donate" onPress={onLogin} />
      ) : paymentUrl ? (
        <GoldButton label="Continue to Paystack" onPress={openPayment} />
      ) : (
        <>
          <TextInput style={shared.input} placeholder="Amount (₦)"
            placeholderTextColor={colors.placeholder} value={amount}
            onChangeText={setAmount} keyboardType="numeric" />
          <GoldButton label="Donate" onPress={donate} />
        </>
      )}
      {message ? <Text style={shared.message}>{message}</Text> : null}
    </View>
  );
}

export default function CampaignsScreen({ token, onLogin, onBack }) {
  const [campaigns, setCampaigns] = useState([]);
  const [message, setMessage] = useState('Loading...');

  useEffect(() => {
    fetch(`${API_URL}/api/campaigns`)
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data) => {
        setCampaigns(data);
        setMessage(data.length ? '' : 'No campaigns yet.');
      })
      .catch(() => setMessage('Could not load campaigns.'));
  }, []);

  return (
    <View style={[shared.screen, styles.top]}>
      <Text style={shared.heading}>Campaigns</Text>
      {message ? <Text style={shared.message}>{message}</Text> : null}
      <FlatList
        data={campaigns}
        keyExtractor={(item) => String(item.id)}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <CampaignCard item={item} token={token} onLogin={onLogin} />
        )}
      />
      <Pressable onPress={onBack}>
        <Text style={shared.message}>Back</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { justifyContent: 'flex-start', paddingTop: 60, paddingBottom: 40 },
  card: {
    borderWidth: 1, borderColor: colors.goldDark, borderRadius: 12,
    padding: 16, marginBottom: 12, backgroundColor: colors.card,
  },
  title: { fontFamily: 'serif', fontSize: 20, color: colors.gold, marginBottom: 4 },
  mosque: { color: colors.placeholder, marginBottom: 8 },
  text: { color: colors.cream, lineHeight: 22 },
  target: { marginBottom: 12 },
});