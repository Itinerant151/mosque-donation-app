import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

const API_URL = 'http://192.168.0.108:8081';

export default function LoginScreen({ onLogin, onBack }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');

  async function logIn() {
    setMessage('Please wait...');
    try {
      const response = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!response.ok) {
        setMessage('Wrong email or password.');
        return;
      }
      const data = await response.json();
      onLogin(data);
    } catch {
      setMessage('Cannot reach the server.');
    }
  }

  return (
    <View style={styles.screen}>
      <Text style={styles.heading}>Log in</Text>
      <TextInput style={styles.input} placeholder="Email" value={email} onChangeText={setEmail}
        keyboardType="email-address" autoCapitalize="none" />
      <TextInput style={styles.input} placeholder="Password" value={password} onChangeText={setPassword}
        secureTextEntry />
      <Pressable style={styles.button} onPress={logIn}>
        <Text style={styles.buttonText}>Log in</Text>
      </Pressable>
      <Text style={styles.message}>{message}</Text>
      <Pressable onPress={onBack}>
        <Text style={styles.message}>Back</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', padding: 24 },
  heading: { fontSize: 24, fontWeight: 'bold', marginBottom: 16 },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 12, marginBottom: 12 },
  button: { backgroundColor: '#0B3D2E', padding: 14, borderRadius: 8, alignItems: 'center' },
  buttonText: { color: '#F8F4E9', fontWeight: 'bold' },
  message: { marginTop: 16, textAlign: 'center' },
});