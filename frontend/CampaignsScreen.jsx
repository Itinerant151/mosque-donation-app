import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

const API_URL = 'http://192.168.0.108:8081';

export default function CampaignsScreen() {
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
    <View style={styles.screen}>
      <Text style={styles.heading}>Campaigns</Text>
      {message ? <Text>{message}</Text> : null}
      <FlatList
        data={campaigns}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.title}>{item.title}</Text>
            <Text>{item.description}</Text>
            <Text>Target: ₦{item.targetAmount.toLocaleString()}</Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 20, paddingTop: 60 },
  heading: { fontSize: 24, fontWeight: 'bold', marginBottom: 16 },
  card: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 12, marginBottom: 12 },
  title: { fontSize: 18, fontWeight: 'bold' },
});