import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { tokens } from '@appointo/design-tokens';
import { currency, schedulingTimeZone } from '@appointo/domain';

export default function FoundationScreen() {
  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="dark" />
      <View style={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>Appointo foundation</Text>
        <Text style={styles.text}>Stage 0.0 · Local mobile app</Text>
        <Text style={styles.text}>Booking is not available in this local foundation.</Text>
        <Text style={styles.text}>{currency} · {schedulingTimeZone}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: tokens.color.background },
  content: { padding: tokens.spacing.page, gap: tokens.spacing.section },
  title: { fontSize: 28, fontWeight: '600', color: tokens.color.text },
  text: { fontSize: 16, color: tokens.color.text },
});
