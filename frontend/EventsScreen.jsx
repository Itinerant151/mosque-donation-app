import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { createElement, useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { API_URL } from './config';
import confirm from './confirm';
import GoldButton from './GoldButton';
import { colors, shared } from './theme';

const TYPES = ['Jumu\'ah', 'Lecture', 'Class', 'Eid prayer', 'Other'];
const EMPTY = {
  title: '', type: TYPES[0], date: null, time: null, venue: '', notes: '', weekly: false,
};

const showDate = (d) => d.toLocaleDateString(undefined,
  { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
const showTime = (d) => d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

// The chosen day with the chosen clock time
const combine = (date, time) => new Date(date.getFullYear(), date.getMonth(), date.getDate(),
  time.getHours(), time.getMinutes());

const two = (n) => String(n).padStart(2, '0');
const dayText = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;

// What the browser's date or time box gives back, as a Date (nothing when it is emptied)
function fromWeb(key, text) {
  if (!text) return null;
  if (key === 'date') {
    const [y, m, d] = text.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  const [h, min] = text.split(':').map(Number);
  const time = new Date();
  time.setHours(h, min, 0, 0);
  return time;
}

// One message for each field that is not right
function check(form) {
  const errors = {};
  const title = form.title.trim();
  const venue = form.venue.trim();
  if (!title) errors.title = 'Enter a title.';
  else if (title.length < 3) errors.title = 'The title needs at least 3 characters.';
  if (!TYPES.includes(form.type)) errors.type = 'Choose a type.';
  if (!form.date) errors.date = 'Pick a date.';
  else if (form.type === 'Jumu\'ah' && form.date.getDay() !== 5) {
    errors.date = 'Jumu\'ah must be on a Friday.';
  }
  if (!form.time) errors.time = 'Set a time.';
  if (form.date && form.time && combine(form.date, form.time) <= new Date()) {
    errors.time = 'Choose a date and time that have not passed.';
  }
  if (!venue) errors.venue = 'Enter a venue.';
  else if (venue.length < 3) errors.venue = 'The venue needs at least 3 characters.';
  return errors;
}

export default function EventsScreen({ token }) {
  const [list, setList] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null);
  const [picker, setPicker] = useState(null); // 'date', 'time' or nothing
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const errors = tried ? check(form) : {};
  const change = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  async function call(path, method = 'GET', body) {
    const response = await fetch(`${API_URL}/api/events${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) throw new Error();
    return response.json();
  }

  function load() {
    call('/mine').then(setList).catch(() => setMessage('Could not load the events.'));
  }

  useEffect(load, []);

  function reset() {
    setForm(EMPTY);
    setEditing(null);
    setTried(false);
    setPicker(null);
  }

  async function save() {
    if (busy) return;
    setTried(true);
    if (Object.keys(check(form)).length) {
      setMessage('Correct the fields marked above.');
      return;
    }
    setBusy(true);
    const { date, time, ...rest } = form;
    try {
      await call(editing ? `/${editing}` : '', editing ? 'PUT' : 'POST', {
        ...rest,
        title: form.title.trim(),
        venue: form.venue.trim(),
        notes: form.notes.trim(),
        startsAt: combine(date, time).toISOString(),
        zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      reset();
      setMessage('Event saved.');
      load();
    } catch {
      setMessage('Could not save the event.');
    } finally {
      setBusy(false);
    }
  }

  function edit(e) {
    const start = new Date(e.startsAt);
    reset();
    setEditing(e.id);
    setForm({
      title: e.title, type: e.type, venue: e.venue || '', notes: e.notes || '', weekly: e.weekly,
      date: start, time: start,
    });
    setMessage('Change the details above, then save.');
  }

  async function cancel(id) {
    try {
      await call(`/${id}/cancel`, 'POST');
      if (editing === id) reset();
      load();
    } catch {
      setMessage('Could not cancel the event.');
    }
  }

  // Android's calendar and clock are opened directly; iPhone shows the picker on the page
  function open(key) {
    if (Platform.OS !== 'android') {
      setPicker(key);
      return;
    }
    DateTimePickerAndroid.open({
      mode: key,
      value: form[key] || new Date(),
      minimumDate: key === 'date' ? new Date() : undefined,
      onValueChange: (event, value) => change(key)(value),
      onDismiss: () => {},
    });
  }

  const error = (key) => (errors[key]
    ? <Text style={{ color: '#E57373', marginBottom: 8 }}>{errors[key]}</Text> : null);

  const input = (key, placeholder, max, extra) => (
    <>
      <TextInput style={shared.input} placeholder={placeholder} value={form[key]} maxLength={max}
        placeholderTextColor={colors.placeholder} onChangeText={change(key)} {...extra} />
      {error(key)}
    </>
  );

  // The browser has its own calendar and clock
  const webBox = (key) => {
    const value = form[key];
    let text = '';
    if (value) {
      text = key === 'date' ? dayText(value) : `${two(value.getHours())}:${two(value.getMinutes())}`;
    }
    return (
      <>
        {createElement('input', {
          type: key,
          value: text,
          min: key === 'date' ? dayText(new Date()) : undefined,
          'aria-label': key === 'date' ? 'Date' : 'Time',
          onChange: (event) => change(key)(fromWeb(key, event.target.value)),
          style: {
            background: 'transparent', color: colors.cream, colorScheme: 'dark', fontSize: 16,
            border: `1px solid ${colors.goldDark}`, borderRadius: 8, padding: 12, marginBottom: 12,
          },
        })}
        {error(key)}
      </>
    );
  };

  const box = (key, text) => (Platform.OS === 'web' ? webBox(key) : (
    <>
      <Pressable style={shared.input} onPress={() => open(key)}>
        <Text style={{ color: form[key] ? colors.cream : colors.placeholder }}>{text}</Text>
      </Pressable>
      {error(key)}
    </>
  ));

  const link = { color: colors.gold, textDecorationLine: 'underline', marginRight: 24, marginTop: 8 };

  return (
    <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 90, paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled">
      <Text style={shared.heading}>Events</Text>
      {input('title', 'Title', 100)}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {TYPES.map((type) => (
          <Pressable key={type} onPress={() => change('type')(type)}
            style={{ borderWidth: 1, borderColor: colors.goldDark, borderRadius: 16, padding: 8,
              marginRight: 8, marginBottom: 8,
              backgroundColor: form.type === type ? colors.gold : 'transparent' }}>
            <Text style={{ color: form.type === type ? '#111' : colors.cream }}>{type}</Text>
          </Pressable>
        ))}
      </View>
      {error('type')}
      {box('date', form.date ? showDate(form.date) : '📅  Pick a date')}
      {box('time', form.time ? showTime(form.time) : '🕐  Set a time')}
      {picker ? (
        <>
          <DateTimePicker mode={picker} value={form[picker] || new Date()}
            minimumDate={picker === 'date' ? new Date() : undefined}
            display="spinner"
            onValueChange={(event, value) => change(picker)(value)} />
          <Pressable onPress={() => {
            if (!form[picker]) change(picker)(new Date());
            setPicker(null);
          }}>
            <Text style={link}>Done</Text>
          </Pressable>
        </>
      ) : null}
      {input('venue', 'Venue', 255)}
      {input('notes', 'Notes (optional)', 255, { multiline: true })}
      <Text style={{ color: colors.placeholder, textAlign: 'right' }}>{form.notes.length}/255</Text>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ color: colors.cream }}>Repeat every week</Text>
        <Switch value={form.weekly} onValueChange={change('weekly')} />
      </View>
      <GoldButton label={editing ? 'Save changes' : 'Add event'} onPress={save} />
      {editing ? (
        <Pressable onPress={() => { reset(); setMessage(''); }}>
          <Text style={link}>Stop editing</Text>
        </Pressable>
      ) : null}
      {message ? <Text style={shared.message}>{message}</Text> : null}

      {list.map((e) => (
        <View key={e.id} style={{ borderWidth: 1, borderColor: colors.goldDark, borderRadius: 12,
          padding: 16, marginTop: 12, backgroundColor: colors.card }}>
          <Text style={{ color: colors.gold, fontSize: 17 }}>{e.title}</Text>
          <Text style={{ color: colors.cream }}>
            {e.type} · {showDate(new Date(e.startsAt))}, {showTime(new Date(e.startsAt))}
            {e.weekly ? ' · weekly' : ''}
          </Text>
          {e.cancelled ? <Text style={{ color: colors.placeholder }}>Cancelled</Text> : (
            <View style={{ flexDirection: 'row' }}>
              <Pressable onPress={() => edit(e)}><Text style={link}>Edit</Text></Pressable>
              <Pressable onPress={() => confirm('Cancel event',
                `Cancel "${e.title}"?${e.weekly ? ' This cancels every week.' : ''}`,
                () => cancel(e.id))}><Text style={link}>Cancel event</Text></Pressable>
            </View>
          )}
        </View>
      ))}
    </ScrollView>
  );
}