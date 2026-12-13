import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { API_URL } from './config';
import GoldButton from './GoldButton';
import { colors, shared } from './theme';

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
      onLogin(await response.json());
    } catch {
      setMessage('Cannot reach the server.');
    }
  }

  return (
    <View style={shared.screen}>
      <Text style={shared.heading}>Log in</Text>
      <TextInput style={shared.input} placeholder="Email" placeholderTextColor={colors.placeholder}
        value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
      <TextInput style={shared.input} placeholder="Password" placeholderTextColor={colors.placeholder}
        value={password} onChangeText={setPassword} secureTextEntry />
      <GoldButton label="Log in" onPress={logIn} />
      <Text style={shared.message}>{message}</Text>
      <Pressable onPress={onBack}>
        <Text style={shared.message}>Back</Text>
      </Pressable>
    </View>
  );
}