import { StyleSheet, TextInput } from 'react-native';

// Set explicitly: on iOS a reused native text input can keep the placeholder
// colour of an earlier input when this prop is left unset.
const PLACEHOLDER_COLOR = '#C5C5C7';

const styles = StyleSheet.create({
  input: { borderColor: 'darkgrey', borderWidth: 1, padding: 8, borderRadius: 4 },
});

export type InputProps = {
  placeholder?: string;
  borderColor?: string;
  onChangeText?: (text: string) => void;
  defaultValue?: string;
  keyboardType?:
    | 'default'
    | 'number-pad'
    | 'decimal-pad'
    | 'numeric'
    | 'email-address'
    | 'phone-pad'
    | 'url';
};

export const Input = ({
  placeholder,
  borderColor = 'darkgrey',
  onChangeText,
  defaultValue,
  keyboardType,
}: InputProps) => {
  return (
    <TextInput
      style={[styles.input, { borderColor }]}
      placeholder={placeholder}
      placeholderTextColor={PLACEHOLDER_COLOR}
      underlineColorAndroid={'transparent'}
      onChangeText={onChangeText}
      defaultValue={defaultValue}
      keyboardType={keyboardType}
    />
  );
};
