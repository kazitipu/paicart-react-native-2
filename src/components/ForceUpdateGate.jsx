import React, { useEffect } from 'react';
import { View, Text, Image, BackHandler, StyleSheet } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { C, ORANGE, Press } from '@/components/product/ui';
import { openStore, useForceUpdate } from '@/lib/forceUpdate';

/* "Update required" — a modal over the app when this build is older than
   the minimum in Firestore appConfig/mobile (lib/forceUpdate). It cannot be
   dismissed: the only way on is the store. Mounted last in App.jsx so it sits
   above every screen, sheet and toast. */

const LOGO = require('@/assets/paicart_transparent.png');

export default function ForceUpdateGate() {
  const { required, title, message } = useForceUpdate();

  /* Android Back must not reach the app behind it */
  useEffect(() => {
    if (!required) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [required]);

  if (!required) return null;

  return (
    <View style={[StyleSheet.absoluteFill, styles.root]} accessibilityViewIsModal>
      <Animated.View entering={FadeIn.duration(220)} style={[StyleSheet.absoluteFill, styles.backdrop]} />

      <Animated.View entering={ZoomIn.duration(320).springify().damping(16)} style={styles.card}>

        <View style={styles.body}>
          <Image source={LOGO} style={styles.logo} resizeMode="contain" accessibilityLabel="Paicart" />
          <Text style={styles.title}>{title || 'Update required'}</Text>
          <Text style={styles.message}>
            {message || 'Please update Paicart to the latest version to continue.'}
          </Text>

          {/* Press, not Pressable: NativeWind's Pressable interop drops a
              function style, which left this button invisible */}
          <Press
            onPress={openStore}
            accessibilityRole="button"
            accessibilityLabel="Update now"
            style={({ pressed }) => [styles.button, { transform: [{ scale: pressed ? 0.98 : 1 }], opacity: pressed ? 0.92 : 1 }]}
          >
            <Text style={styles.buttonText}>Update now</Text>
          </Press>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 10000, elevation: 10000, alignItems: 'center', justifyContent: 'center', padding: 20 },
  backdrop: { backgroundColor: 'rgba(15, 23, 42, 0.62)' },
  card: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: '#ffffff',
    borderRadius: 28,
    overflow: 'hidden',
    boxShadow: '0 24px 60px rgba(15, 23, 42, 0.35)',
  },
  logo: { width: 150, height: 44, marginBottom: 22 },
  body: { paddingHorizontal: 22, paddingTop: 30, paddingBottom: 22, alignItems: 'center' },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '800', color: C.gray900, textAlign: 'center', marginTop: 0 },
  message: { fontSize: 13.5, lineHeight: 20, color: C.gray600, textAlign: 'center', marginTop: 8, marginBottom: 22 },
  button: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: ORANGE,
    borderRadius: 16,
    paddingVertical: 15,
    boxShadow: '0 10px 22px rgba(255, 106, 0, 0.32)',
  },
  buttonText: { fontSize: 16, fontWeight: '800', color: '#ffffff' },
});
