import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { API_URL } from './config';
import GoldButton from './GoldButton';
import PasswordInput from './PasswordInput';
import { colors, shared } from './theme';
import { checkEmail, checkPassword } from './validation';

export default function SignUpScreen({ onBack }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState('');

  async function signUp() {
    const problem = (name.trim() ? '' : 'Enter your name.')
      || checkEmail(email) || checkPassword(password)
      || (password === confirm ? '' : 'The passwords do not match.');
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
    <View style={shared.screen}>
      <Text style={shared.heading}>Create account</Text>
      <TextInput style={shared.input} placeholder="Name" placeholderTextColor={colors.placeholder}
        value={name} onChangeText={setName} />
      <TextInput style={shared.input} placeholder="Email" placeholderTextColor={colors.placeholder}
        value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
      <PasswordInput placeholder="Password" value={password} onChangeText={setPassword} />
      <PasswordInput placeholder="Confirm password" value={confirm} onChangeText={setConfirm} />
      <GoldButton label="Sign up" onPress={signUp} />
      <Text style={shared.message}>{message}</Text>
      <Pressable onPress={onBack}>
        <Text style={shared.message}>Back</Text>
      </Pressable>
    </View>
  );
}