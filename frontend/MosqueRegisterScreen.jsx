import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput } from 'react-native';
import { API_URL } from './config';
import GoldButton from './GoldButton';
import PasswordInput from './PasswordInput';
import { colors, shared } from './theme';
import { checkEmail, checkPassword, checkPhone } from './validation';

const FIELDS = [
  ['mosqueName', 'Mosque name'],
  ['address', 'Address'],
  ['city', 'City'],
  ['country', 'Country'],
  ['representativeName', 'Your full name'],
  ['representativeRole', 'Your role (e.g. Imam, Secretary)'],
  ['email', 'Email'],
  ['password', 'Password (8+ characters, letters and numbers)'],
  ['confirmPassword', 'Confirm password'],
  ['phone', 'Your phone number'],
  ['secondContactName', 'Second committee member'],
  ['secondContactPhone', 'Their phone number'],
];

export default function MosqueRegisterScreen({ onBack }) {
  const [form, setForm] = useState({});
  const [message, setMessage] = useState('');

  function findProblem() {
    if (FIELDS.some(([key]) => !form[key]?.trim())) return 'Fill every box.';
    const clean = (phone) => phone.replace(/[\s-]/g, '');
    return checkEmail(form.email) || checkPassword(form.password)
      || (form.password === form.confirmPassword ? '' : 'The passwords do not match.')
      || checkPhone(form.phone) || checkPhone(form.secondContactPhone)
      || (clean(form.phone) === clean(form.secondContactPhone)
        ? 'The two phone numbers must be different.' : '');
  }

  async function submit() {
    const problem = findProblem();
    if (problem) {
      setMessage(problem);
      return;
    }
    setMessage('Please wait...');
    const { confirmPassword, ...details } = form; // the server does not need the copy
    try {
      const response = await fetch(`${API_URL}/api/mosques/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(details),
      });
      if (response.status === 201) setMessage('Submitted! Your mosque is pending approval.');
      else if (response.status === 409) setMessage('That email is already registered.');
      else setMessage('Please check your details.');
    } catch {
      setMessage('Cannot reach the server.');
    }
  }

  return (
    <ScrollView style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ padding: 24, paddingTop: 60, paddingBottom: 80 }}
      keyboardShouldPersistTaps="handled">
      <Text style={shared.heading}>Register a mosque</Text>
      {FIELDS.map(([key, label]) => {
        const change = (text) => setForm({ ...form, [key]: text });
        if (key === 'password' || key === 'confirmPassword') {
          return <PasswordInput key={key} placeholder={label} value={form[key] || ''} onChangeText={change} />;
        }
        return (
          <TextInput
            key={key}
            style={shared.input}
            placeholder={label}
            placeholderTextColor={colors.placeholder}
            value={form[key] || ''}
            onChangeText={change}
            autoCapitalize={key === 'email' ? 'none' : 'words'}
            keyboardType={
              key === 'email' ? 'email-address'
                : key === 'phone' || key === 'secondContactPhone' ? 'phone-pad'
                : 'default'
            }
          />
        );
      })}
      <GoldButton label="Submit for approval" onPress={submit} />
      <Text style={shared.message}>{message}</Text>
      <Pressable onPress={onBack}>
        <Text style={shared.message}>Back</Text>
      </Pressable>
    </ScrollView>
  );
}