import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { API_URL } from './config';
import GoldButton from './GoldButton';
import PasswordInput from './PasswordInput';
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
      const data = await response.json();
      if (data.user.role === 'GENERAL_ADMIN') {
        setMessage('This account is not for the mobile app.');
        return;
      }
      onLogin(data);
    } catch {
      setMessage('Cannot reach the server.');
    }
  }

  return (
    <View style={shared.screen}>
      <Text style={shared.heading}>Log in</Text>
      <TextInput style={shared.input} placeholder="Email" placeholderTextColor={colors.placeholder}
        value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
      <PasswordInput placeholder="Password" value={password} onChangeText={setPassword} />
      <GoldButton label="Log in" onPress={logIn} />
      <Text style={shared.message}>{message}</Text>
      <Pressable onPress={onBack}>
        <Text style={shared.message}>Back</Text>
      </Pressable>
    </View>
  );
}