import { createContext, ReactNode, useContext } from 'react';
import { StyleSheet, Text, View } from 'react-native';

const greetings = {
  en: 'Hello',
  es: 'Hola',
  fr: 'Bonjour',
} as const;

export type Locale = keyof typeof greetings;

export const isLocale = (value: unknown): value is Locale =>
  typeof value === 'string' && Object.keys(greetings).includes(value);

const LocaleContext = createContext<Locale>('en');

export const LocaleProvider = ({ locale, children }: { locale: Locale; children: ReactNode }) => (
  <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>
);

export const Greeting = ({ name }: { name: string }) => {
  const locale = useContext(LocaleContext);

  return (
    <View style={styles.container}>
      <Text style={styles.text}>{`${greetings[locale]}, ${name}!`}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 20,
    margin: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    backgroundColor: '#ffffff',
  },
  text: {
    fontSize: 24,
    fontWeight: '600',
    color: '#1a1a1a',
  },
});
