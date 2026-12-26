import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { API_URL } from './config';
import GoldButton from './GoldButton';
import PasswordInput from './PasswordInput';
import { colors, shared } from './theme';
import { checkPassword } from './validation';

// One screen with three views: log in, ask for a code, and use the code to set a new password
export default function LoginScreen({ onLogin, onBack, registerBack }) {
  const [view, setView] = useState('login'); // 'login', 'forgot' or 'reset'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  function post(path, body) {
    return fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  function show(next, text = '') {
    setView(next);
    setMessage(text);
  }

  // Back steps through the views: new password, then forgot password, then log in
  useEffect(() => {
    if (!registerBack) return undefined;
    registerBack(() => {
      if (view === 'reset') {
        show('forgot');
        return true;
      }
      if (view === 'forgot') {
        show('login');
        return true;
      }
      return false;
    });
    return () => registerBack(null);
  }, [view]);

  async function logIn() {
    if (busy) return;
    setBusy(true);
    setMessage('Please wait...');
    try {
      const response = await post('/api/auth/login', { email, password });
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
    } finally {
      setBusy(false);
    }
  }

  async function sendCode() {
    if (busy) return;
    setBusy(true);
    setMessage('Please wait...');
    try {
      const response = await post('/api/auth/forgot-password', { email });
      if (!response.ok) {
        setMessage('Enter a valid email address.');
        return;
      }
      setCode('');
      setNewPassword('');
      setConfirmPassword('');
      show('reset', 'If that email has an account, we sent it a 6-digit code. It can take a '
        + 'minute to arrive, and it may be in your spam folder.');
    } catch {
      setMessage('Cannot reach the server.');
    } finally {
      setBusy(false);
    }
  }

  async function changePassword() {
    if (busy) return;
    if (code.trim().length !== 6) {
      setMessage('Enter the 6-digit code from the email.');
      return;
    }
    const problem = checkPassword(newPassword)
      || (newPassword === confirmPassword ? '' : 'The passwords do not match.');
    if (problem) {
      setMessage(problem);
      return;
    }
    setBusy(true);
    setMessage('Please wait...');
    try {
      const response = await post('/api/auth/reset-password',
        { email, code: code.trim(), newPassword });
      if (!response.ok) {
        setMessage('The code is wrong or has expired. You can send a new one.');
        return;
      }
      setPassword('');
      setCode('');
      setNewPassword('');
      setConfirmPassword('');
      show('login', 'Your password was changed. Log in with the new password.');
    } catch {
      setMessage('Cannot reach the server.');
    } finally {
      setBusy(false);
    }
  }

  if (view === 'forgot') {
    return (
      <View style={shared.screen}>
        <Text style={shared.heading}>Forgot password</Text>
        <Text style={styles.hint}>
          Enter the email of your account and we will send you a code to set a new password.
        </Text>
        <TextInput style={shared.input} placeholder="Email"
          placeholderTextColor={colors.placeholder} value={email} onChangeText={setEmail}
          keyboardType="email-address" autoCapitalize="none" />
        <GoldButton label="Send code" onPress={sendCode} />
        <Text style={shared.message}>{message}</Text>
        <Pressable onPress={() => show('login')}>
          <Text style={shared.message}>Back to log in</Text>
        </Pressable>
      </View>
    );
  }

  if (view === 'reset') {
    return (
      <View style={shared.screen}>
        <Text style={shared.heading}>New password</Text>
        <TextInput style={shared.input} placeholder="6-digit code"
          placeholderTextColor={colors.placeholder} value={code} onChangeText={setCode}
          keyboardType="number-pad" maxLength={6} />
        <PasswordInput placeholder="New password" value={newPassword}
          onChangeText={setNewPassword} />
        <PasswordInput placeholder="Confirm new password" value={confirmPassword}
          onChangeText={setConfirmPassword} />
        <GoldButton label="Change password" onPress={changePassword} />
        <Text style={shared.message}>{message}</Text>
        <Pressable onPress={() => show('forgot')}>
          <Text style={styles.link}>Send a new code</Text>
        </Pressable>
        <Pressable onPress={() => show('login')}>
          <Text style={shared.message}>Back to log in</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={shared.screen}>
      <Text style={shared.heading}>Log in</Text>
      <TextInput style={shared.input} placeholder="Email" placeholderTextColor={colors.placeholder}
        value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
      <PasswordInput placeholder="Password" value={password} onChangeText={setPassword} />
      <GoldButton label="Log in" onPress={logIn} />
      <Text style={shared.message}>{message}</Text>
      <Pressable onPress={() => show('forgot')}>
        <Text style={styles.link}>Forgot password?</Text>
      </Pressable>
      <Pressable onPress={onBack}>
        <Text style={shared.message}>Back</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  hint: { color: colors.cream, textAlign: 'center', marginBottom: 12 },
  link: {
    color: colors.gold, textDecorationLine: 'underline', textAlign: 'center', marginTop: 8,
  },
});