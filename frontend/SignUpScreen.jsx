import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { checkEmail, checkPassword } from './validation';

const API_URL = 'http://192.168.0.108:8081';

export default function SignUpScreen({ onBack }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');

  async function signUp() {
    const problem = (name.trim() ? '' : 'Enter your name.')
      || checkEmail(email) || checkPassword(password);
    if (problem) {
      setMessage(problem);
      return;
    }
    setMessage('Please wait...');
    try {
      const response = await fetch(`${API_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      if (response.status === 201) setMessage('Account created!');
      else if (response.status === 409) setMessage('That email is already registered.');
      else setMessage('Please check your details.');
    } catch {
      setMessage('Cannot reach the server.');
    }
  }

  return (
    <View style={styles.screen}>
      <Text style={styles.heading}>Create account</Text>
      <TextInput style={styles.input} placeholder="Name" value={name} onChangeText={setName} />
      <TextInput style={styles.input} placeholder="Email" value={email} onChangeText={setEmail}
        keyboardType="email-address" autoCapitalize="none" />
      <TextInput style={styles.input} placeholder="Password" value={password} onChangeText={setPassword}
        secureTextEntry />
      <Pressable style={styles.button} onPress={signUp}>
        <Text style={styles.buttonText}>Sign up</Text>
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