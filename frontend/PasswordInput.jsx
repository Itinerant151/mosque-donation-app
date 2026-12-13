import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { colors, shared } from './theme';

export default function PasswordInput({ placeholder, value, onChangeText }) {
  const [visible, setVisible] = useState(false);

  return (
    <View>
      <TextInput style={[shared.input, styles.input]} placeholder={placeholder}
        placeholderTextColor={colors.placeholder} value={value} onChangeText={onChangeText}
        secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false} />
      <Pressable style={styles.eye} onPress={() => setVisible(!visible)}>
        <MaterialCommunityIcons name={visible ? 'eye-off' : 'eye'} size={22} color={colors.gold} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  input: { paddingRight: 48 },
  eye: { position: 'absolute', right: 0, top: 0, bottom: 12, width: 48, alignItems: 'center', justifyContent: 'center' },
});