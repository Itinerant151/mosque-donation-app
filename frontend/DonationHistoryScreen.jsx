import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { API_URL } from './config';
import { colors, shared } from './theme';

const money = (n) => `₦${Number(n).toLocaleString()}`;

export default function DonationHistoryScreen({ token, onOpenReceipt }) {
  const [items, setItems] = useState([]);
  const [message, setMessage] = useState('Loading...');
  const styles = makeStyles();

  useEffect(() => {
    fetch(`${API_URL}/api/donations/mine`, { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data) => {
        setItems(data);
        setMessage(data.length ? '' : 'You have not donated yet.');
      })
      .catch(() => setMessage('Could not load your donations.'));
  }, []);

  const total = items.reduce((sum, item) => sum + Number(item.amount), 0);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={shared.heading}>My donations</Text>
      {items.length ? (
        <Text style={styles.total}>Total given: {money(total)}</Text>
      ) : null}
      {message ? <Text style={shared.message}>{message}</Text> : null}

      {items.map((item) => (
        <View key={item.id} style={styles.card}>
          <Text style={styles.amount}>{money(item.amount)}</Text>
          <Text style={styles.title}>{item.campaign}</Text>
          <Text style={styles.text}>{item.mosque}</Text>
          <Text style={styles.date}>
            {new Date(item.date).toLocaleDateString()}
            {item.anonymous ? '  ·  Given anonymously' : ''}
          </Text>
          <Pressable onPress={() => onOpenReceipt(item.id)}>
            <Text style={styles.link}>View receipt</Text>
          </Pressable>
        </View>
      ))}
    </ScrollView>
  );
}

const makeStyles = () => StyleSheet.create({
  content: { padding: 24, paddingTop: 90, paddingBottom: 60 },
  total: { color: colors.cream, textAlign: 'center', fontSize: 18, marginTop: -8, marginBottom: 16 },
  card: {
    borderWidth: 1, borderColor: colors.goldDark, borderRadius: 12,
    padding: 16, marginBottom: 12, backgroundColor: colors.card,
  },
  amount: { fontFamily: 'serif', fontSize: 22, color: colors.gold, marginBottom: 4 },
  title: { color: colors.cream, fontSize: 16, fontWeight: 'bold' },
  text: { color: colors.cream },
  date: { color: colors.placeholder, marginTop: 4 },
  link: { color: colors.gold, textDecorationLine: 'underline', marginTop: 10 },
});