import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { API_URL } from './config';
import { colors, shared } from './theme';

export default function CampaignsScreen({ onBack }) {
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
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.text}>{item.description}</Text>
            <Text style={styles.text}>Target: ₦{item.targetAmount.toLocaleString()}</Text>
          </View>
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
  title: { fontFamily: 'serif', fontSize: 20, color: colors.gold, marginBottom: 6 },
  text: { color: colors.cream, lineHeight: 22 },
});