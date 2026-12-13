import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text } from 'react-native';

export default function GoldButton({ label, onPress }) {
  return (
    <Pressable style={styles.wrapper} onPress={onPress}>
      <LinearGradient colors={['#C99A3E', '#F6D98B', '#C99A3E']} start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }} style={styles.button}>
        <Text style={styles.text}>{label}</Text>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: { width: '100%', maxWidth: 300, marginTop: 14, alignSelf: 'center' },
  button: { paddingVertical: 15, borderRadius: 10, alignItems: 'center' },
  text: { fontSize: 17, fontWeight: 'bold', color: '#111' },
});