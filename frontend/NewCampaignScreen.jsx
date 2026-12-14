import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { API_URL } from './config';
import GoldButton from './GoldButton';
import { colors, shared } from './theme';

export default function NewCampaignScreen({ token, onBack }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState('');

  async function save() {
    const targetAmount = Number(amount.replace(/,/g, ''));
    if (!title.trim() || !description.trim() || !(targetAmount > 0)) {
      setMessage('Enter a title, a description and a target amount.');
      return;
    }
    setMessage('Please wait...');
    try {
      const response = await fetch(`${API_URL}/api/campaigns`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ title, description, targetAmount }),
      });
      if (response.status === 201) {
        setTitle('');
        setDescription('');
        setAmount('');
        setMessage('Campaign published!');
      } else {
        setMessage('Could not publish. Try logging in again.');
      }
    } catch {
      setMessage('Cannot reach the server.');
    }
  }

  return (
    <View style={shared.screen}>
      <Text style={shared.heading}>New campaign</Text>
      <TextInput style={shared.input} placeholder="Title" placeholderTextColor={colors.placeholder}
        value={title} onChangeText={setTitle} maxLength={100} />
      <TextInput style={shared.input} placeholder="Description" placeholderTextColor={colors.placeholder}
        value={description} onChangeText={setDescription} maxLength={255} multiline />
      <TextInput style={shared.input} placeholder="Target amount (₦)" placeholderTextColor={colors.placeholder}
        value={amount} onChangeText={setAmount} keyboardType="numeric" />
      <GoldButton label="Publish" onPress={save} />
      <Text style={shared.message}>{message}</Text>
      <Pressable onPress={onBack}>
        <Text style={shared.message}>Back</Text>
      </Pressable>
    </View>
  );
}