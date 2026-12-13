import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { checkEmail, checkPassword, checkPhone } from './validation';

const API_URL = 'http://192.168.0.108:8081';

const FIELDS = [
  ['mosqueName', 'Mosque name'],
  ['address', 'Address'],
  ['city', 'City'],
  ['country', 'Country'],
  ['representativeName', 'Your full name'],
  ['representativeRole', 'Your role (e.g. Imam, Secretary)'],
  ['email', 'Email'],
  ['password', 'Password (8+ characters, letters and numbers)'],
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
    try {
      const response = await fetch(`${API_URL}/api/mosques/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (response.status === 201) setMessage('Submitted! Your mosque is pending approval.');
      else if (response.status === 409) setMessage('That email is already registered.');
      else setMessage('Please check your details.');
    } catch {
      setMessage('Cannot reach the server.');
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
      <Text style={styles.heading}>Register a mosque</Text>
      {FIELDS.map(([key, label]) => (
        <TextInput
          key={key}
          style={styles.input}
          placeholder={label}
          value={form[key] || ''}
          onChangeText={(text) => setForm({ ...form, [key]: text })}
          secureTextEntry={key === 'password'}
          autoCapitalize={key === 'email' || key === 'password' ? 'none' : 'words'}
          keyboardType={
            key === 'email' ? 'email-address'
              : key === 'phone' || key === 'secondContactPhone' ? 'phone-pad'
              : 'default'
          }
        />
      ))}
      <Pressable style={styles.button} onPress={submit}>
        <Text style={styles.buttonText}>Submit for approval</Text>
      </Pressable>
      <Text style={styles.message}>{message}</Text>
      <Pressable onPress={onBack}>
        <Text style={styles.message}>Back</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 24, paddingTop: 60, paddingBottom: 80 },
  heading: { fontSize: 24, fontWeight: 'bold', marginBottom: 16 },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 12, marginBottom: 12 },
  button: { backgroundColor: '#0B3D2E', padding: 14, borderRadius: 8, alignItems: 'center' },
  buttonText: { color: '#F8F4E9', fontWeight: 'bold' },
  message: { marginTop: 16, textAlign: 'center' },
});