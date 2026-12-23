import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { createElement, useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { API_URL } from './config';
import GoldButton from './GoldButton';
import { DEFAULTS, loadReminders, saveReminders } from './reminders';
import { colors, shared } from './theme';

export default function RemindersScreen({ user }) {
  const [settings, setSettings] = useState(DEFAULTS);
  const [campaigns, setCampaigns] = useState([]);
  const [chosen, setChosen] = useState(null);
  const [amount, setAmount] = useState('');
  const [every, setEvery] = useState('month');
  const [day, setDay] = useState('1');
  const [message, setMessage] = useState('');
  const donor = user?.role === 'DONOR';

  useEffect(() => {
    loadReminders(user).then(setSettings);
    fetch(`${API_URL}/api/campaigns`)
      .then((r) => (r.ok ? r.json() : []))
      .then(setCampaigns)
      .catch(() => {});
  }, []);

  async function save(changes) {
    const next = { ...settings, ...changes };
    setSettings(next);
    try {
      const problem = await saveReminders(user, next);
      setMessage(problem || 'Saved.');
    } catch {
      setMessage('Could not save the reminder.');
    }
  }

  // Changes on screen only; "Set a reminder" saves and schedules them
  const draft = (changes) => {
    setSettings((s) => ({ ...s, ...changes }));
    setMessage('');
  };

  const [hour, minute] = settings.jumuahTime.split(':').map(Number);
  const jumuahDate = new Date();
  jumuahDate.setHours(hour, minute, 0, 0);
  const hhmm = (d) => [d.getHours(), d.getMinutes()].map((n) => String(n).padStart(2, '0')).join(':');
  const setTime = (event, value) => draft({ jumuahTime: hhmm(value) });

  function timeBox() {
    if (Platform.OS === 'web') {
      return createElement('input', {
        type: 'time',
        value: settings.jumuahTime,
        'aria-label': 'Jumu\'ah reminder time',
        onChange: (e) => { if (e.target.value) draft({ jumuahTime: e.target.value }); },
        style: {
          background: 'transparent', color: colors.cream, colorScheme: 'dark', fontSize: 16,
          border: `1px solid ${colors.goldDark}`, borderRadius: 8, padding: 12, marginBottom: 12,
        },
      });
    }
    if (Platform.OS === 'ios') {
      return <DateTimePicker mode="time" value={jumuahDate} onValueChange={setTime} />;
    }
    return (
      <Pressable style={shared.input} onPress={() => DateTimePickerAndroid.open({
        mode: 'time', value: jumuahDate, onValueChange: setTime, onDismiss: () => {},
      })}>
        <Text style={{ color: colors.cream }}>Jumu'ah time: {settings.jumuahTime} (tap to change)</Text>
      </Pressable>
    );
  }

  function addGift() {
    const value = Number(amount.replace(/,/g, ''));
    const date = Number(day);
    if (!chosen || !(value >= 100) || (every === 'month' && !(date >= 1 && date <= 28))) {
      setMessage('Choose a campaign, at least ₦100 and a day from 1 to 28.');
      return;
    }
    save({ gifts: [...settings.gifts,
      { id: Date.now(), campaignId: chosen.id, title: chosen.title, amount: value, every, day: date }] });
    setAmount('');
  }

  const chip = (key, label, on, press) => (
    <Pressable key={key} onPress={press} style={{ borderWidth: 1, borderColor: colors.goldDark,
      borderRadius: 16, padding: 8, marginRight: 8, marginBottom: 8,
      backgroundColor: on ? colors.gold : 'transparent' }}>
      <Text style={{ color: on ? '#111' : colors.cream }}>{label}</Text>
    </Pressable>
  );
  const row = { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' };
  const toggle = (key, label) => (
    <View style={[row, { justifyContent: 'space-between' }]}>
      <Text style={{ color: colors.cream }}>{label}</Text>
      <Switch value={settings[key]} onValueChange={(on) => draft({ [key]: on })} />
    </View>
  );

  return (
    <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 90 }}
      keyboardShouldPersistTaps="handled">
      <Text style={shared.heading}>Schedule</Text>
      {donor ? (
        <>
          <Text style={{ color: colors.gold, marginVertical: 8 }}>New schedule</Text>
          <View style={row}>
            {campaigns.map((c) => chip(c.id, c.title, chosen?.id === c.id, () => setChosen(c)))}
          </View>
          <TextInput style={shared.input} placeholder="Amount (₦)" keyboardType="numeric"
            placeholderTextColor={colors.placeholder} value={amount} onChangeText={setAmount} />
          <View style={row}>
            {chip('month', 'Monthly', every === 'month', () => setEvery('month'))}
            {chip('week', 'Every Friday', every === 'week', () => setEvery('week'))}
          </View>
          {every === 'month' ? (
            <TextInput style={shared.input} placeholder="Day of the month (1 to 28)"
              placeholderTextColor={colors.placeholder} value={day} onChangeText={setDay}
              keyboardType="numeric" />
          ) : null}
          <GoldButton label="Add to schedule" onPress={addGift} />
        </>
      ) : null}
      <Text style={[shared.heading, { marginTop: 16 }]}>Reminders</Text>
      {toggle('jumuah', 'Jumu\'ah (every Friday)')}
      {settings.jumuah ? timeBox() : null}
      {toggle('eid', 'Eid (7:00 on the day)')}
      {settings.eid ? (
        <View style={row}>
          <Text style={{ color: colors.placeholder, marginRight: 8 }}>Moon sighting:</Text>
          {[-1, 0, 1].map((n) => chip(n, n === 0 ? 'Calculated' : `${n > 0 ? '+' : ''}${n} day`,
            settings.eidShift === n, () => draft({ eidShift: n })))}
        </View>
      ) : null}
      <GoldButton label="Set a reminder" onPress={() => save({})} />
      {message ? <Text style={shared.message}>{message}</Text> : null}
    </ScrollView>
  );
}