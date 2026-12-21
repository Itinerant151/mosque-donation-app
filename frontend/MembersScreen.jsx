import { useEffect, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { API_URL } from './config';
import GoldButton from './GoldButton';
import { colors, shared } from './theme';

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString();
}

// For a mosque account: its departments and the members who joined it. A member's name,
// department and join date are shown; their email never is.
export default function MembersScreen({ token, onBack, registerBack }) {
  const [members, setMembers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [message, setMessage] = useState('Loading...');
  const [notice, setNotice] = useState('');
  const [newName, setNewName] = useState('');
  const [openId, setOpenId] = useState(null); // the member whose department list is open
  const [removeId, setRemoveId] = useState(null); // the member waiting for a second tap
  const [busy, setBusy] = useState(false);
  const styles = makeStyles();

  const headers = { Authorization: `Bearer ${token}` };
  const jsonHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  function load() {
    Promise.all([
      fetch(`${API_URL}/api/members`, { headers }),
      fetch(`${API_URL}/api/members/departments`, { headers }),
    ])
      .then(async ([membersResponse, departmentsResponse]) => {
        if (!membersResponse.ok || !departmentsResponse.ok) throw new Error();
        setMembers(await membersResponse.json());
        setDepartments(await departmentsResponse.json());
        setMessage('');
      })
      .catch(() => setMessage('Could not load the members.'));
  }

  useEffect(() => {
    load();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') load();
    });
    return () => subscription.remove();
  }, []);

  // Back closes an open list first, and only then leaves the page
  useEffect(() => {
    if (!registerBack) return undefined;
    registerBack(() => {
      if (openId !== null || removeId !== null) {
        setOpenId(null);
        setRemoveId(null);
        return true;
      }
      return false;
    });
    return () => registerBack(null);
  }, [openId, removeId]);

  // Sends one request; returns the response, or null when the server cannot be reached
  async function send(path, method, body) {
    if (busy) return null;
    setBusy(true);
    setNotice('');
    try {
      return await fetch(`${API_URL}/api/members${path}`, {
        method,
        headers: body ? jsonHeaders : headers,
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      setNotice('Cannot reach the server.');
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function addDepartment() {
    if (!newName.trim()) {
      setNotice('Enter a name for the department.');
      return;
    }
    const response = await send('/departments', 'POST', { name: newName });
    if (!response) return;
    if (response.status === 409) {
      setNotice('That name is already used, or you have reached 30 departments.');
    } else if (!response.ok) {
      setNotice('Enter a name of up to 60 characters.');
    } else {
      setNewName('');
      load();
    }
  }

  async function deleteDepartment(id) {
    const response = await send(`/departments/${id}`, 'DELETE');
    if (!response) return;
    if (response.status === 409) {
      setNotice('Move its members out of this department first.');
    } else if (!response.ok) {
      setNotice('Could not delete the department.');
    } else {
      load();
    }
  }

  async function assign(memberId, departmentId) {
    const response = await send(`/${memberId}/department`, 'POST', { departmentId });
    if (!response) return;
    if (!response.ok) {
      setNotice('Could not change the department.');
      return;
    }
    setOpenId(null);
    load();
  }

  async function removeMember(id) {
    const response = await send(`/${id}`, 'DELETE');
    if (!response) return;
    if (!response.ok) {
      setNotice('Could not remove the member.');
      return;
    }
    setRemoveId(null);
    load();
  }

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={shared.heading}>Members</Text>
      {notice ? <Text style={[shared.message, styles.strong]}>{notice}</Text> : null}
      {message ? <Text style={shared.message}>{message}</Text> : null}

      <Text style={styles.section}>DEPARTMENTS</Text>
      {departments.length === 0 && !message ? (
        <Text style={styles.empty}>No departments yet. Add one below, for example Youth or Sisters.</Text>
      ) : null}
      {departments.map((d) => (
        <View key={d.id} style={styles.row}>
          <Text style={styles.text}>{d.name} · {d.members} {d.members === 1 ? 'member' : 'members'}</Text>
          <Pressable onPress={() => deleteDepartment(d.id)}>
            <Text style={styles.link}>Delete</Text>
          </Pressable>
        </View>
      ))}
      <TextInput style={shared.input} placeholder="New department name"
        placeholderTextColor={colors.placeholder} value={newName}
        onChangeText={setNewName} maxLength={60} />
      <GoldButton label="Add department" onPress={addDepartment} />

      <Text style={styles.section}>MEMBERS</Text>
      {members.length === 0 && !message ? (
        <Text style={styles.empty}>
          No members yet. Donors can join from your mosque's page in the app.
        </Text>
      ) : null}
      {members.map((m) => (
        <View key={m.id} style={styles.card}>
          <Text style={styles.title}>{m.name}</Text>
          <Text style={styles.small}>
            {m.department || 'No department'} · joined {formatDate(m.joinedAt)}
          </Text>

          {openId === m.id ? (
            <View style={styles.list}>
              <Pressable style={styles.option} onPress={() => assign(m.id, null)}>
                <Text style={styles.text}>No department</Text>
              </Pressable>
              {departments.map((d) => (
                <Pressable key={d.id} style={[styles.option, m.departmentId === d.id && styles.optionOn]}
                  onPress={() => assign(m.id, d.id)}>
                  <Text style={styles.text}>{d.name}</Text>
                </Pressable>
              ))}
              {departments.length === 0 ? (
                <Text style={styles.small}>Add a department above first.</Text>
              ) : null}
            </View>
          ) : (
            <Pressable onPress={() => { setOpenId(m.id); setRemoveId(null); }}>
              <Text style={styles.link}>Change department</Text>
            </Pressable>
          )}

          {removeId === m.id ? (
            <View style={styles.list}>
              <Text style={styles.text}>Remove {m.name} from your members?</Text>
              <GoldButton label="Yes, remove" onPress={() => removeMember(m.id)} />
              <Pressable onPress={() => setRemoveId(null)}>
                <Text style={shared.message}>Cancel</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={() => { setRemoveId(m.id); setOpenId(null); }}>
              <Text style={styles.link}>Remove member</Text>
            </Pressable>
          )}
        </View>
      ))}

      <Pressable onPress={onBack}>
        <Text style={shared.message}>Back</Text>
      </Pressable>
    </ScrollView>
  );
}

const makeStyles = () => StyleSheet.create({
  content: { padding: 24, paddingTop: 90, paddingBottom: 60 },
  section: {
    color: colors.gold, fontWeight: 'bold', letterSpacing: 1.5, marginTop: 16, marginBottom: 10,
  },
  empty: { color: colors.placeholder, marginBottom: 12 },
  row: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    borderBottomWidth: 1, borderBottomColor: colors.goldDark, paddingVertical: 8,
  },
  card: {
    borderWidth: 1, borderColor: colors.goldDark, borderRadius: 12,
    padding: 16, marginBottom: 12, backgroundColor: colors.card,
  },
  title: { fontFamily: 'serif', fontSize: 18, color: colors.gold, marginBottom: 2 },
  text: { color: colors.cream, lineHeight: 22 },
  small: { color: colors.placeholder, fontSize: 13, marginBottom: 4 },
  strong: { color: colors.gold, fontWeight: 'bold' },
  link: { color: colors.gold, textDecorationLine: 'underline', marginTop: 8 },
  list: { marginTop: 8 },
  option: {
    borderWidth: 1, borderColor: colors.goldDark, borderRadius: 10, padding: 10, marginBottom: 6,
  },
  optionOn: { borderColor: colors.gold, borderWidth: 2 },
});