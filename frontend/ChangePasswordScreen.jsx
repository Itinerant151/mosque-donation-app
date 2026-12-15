import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { API_URL } from './config';
import GoldButton from './GoldButton';
import PasswordInput from './PasswordInput';
import { shared } from './theme';
import { checkPassword } from './validation';

export default function ChangePasswordScreen({ token, onBack }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState('');

  async function save() {
    const problem = (current ? '' : 'Enter your current password.')
      || checkPassword(next)
      || (next === confirm ? '' : 'The new passwords do not match.')
      || (next !== current ? '' : 'The new password must be different.');
    if (problem) {
      setMessage(problem);
      return;
    }
    setMessage('Please wait...');
    try {
      const response = await fetch(`${API_URL}/api/auth/change-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      if (response.ok) {
        setCurrent('');
        setNext('');
        setConfirm('');
        setMessage('Password changed!');
      } else if (response.status === 403) {
        setMessage('Your current password is wrong.');
      } else if (response.status === 401) {
        setMessage('Please log in again.');
      } else {
        setMessage('Please check your details.');
      }
    } catch {
      setMessage('Cannot reach the server.');
    }
  }

  return (
    <View style={shared.screen}>
      <Text style={shared.heading}>Change password</Text>
      <PasswordInput placeholder="Current password" value={current} onChangeText={setCurrent} />
      <PasswordInput placeholder="New password" value={next} onChangeText={setNext} />
      <PasswordInput placeholder="Confirm new password" value={confirm} onChangeText={setConfirm} />
      <GoldButton label="Change password" onPress={save} />
      <Text style={shared.message}>{message}</Text>
      <Pressable onPress={onBack}>
        <Text style={shared.message}>Back</Text>
      </Pressable>
    </View>
  );
}