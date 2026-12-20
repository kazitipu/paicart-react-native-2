/* Forced update.
 *
 * Firestore `appConfig/mobile` holds the oldest build each platform may still
 * run:
 *   { android: { minBuild: 5 }, ios: { minBuild: 6 },
 *     title?: '…', message?: '…' }
 * When this build (version.json) is below it, <ForceUpdateGate /> shows an
 * "Update required" modal over the app and a button to the store. Raise
 * minBuild after a new release is live in the store to make everyone update.
 *
 * Fails open: no document, no network or an unreadable value never locks
 * anyone out. Listened to live, so raising minBuild reaches open apps too. */
import { useEffect, useState } from 'react';
import { Linking, Platform } from 'react-native';
import { doc, onSnapshot } from '@react-native-firebase/firestore';
import { firestore } from '@/lib/firebase';
import appVersion from '../../version.json';

export const ANDROID_PACKAGE = 'com.paicart.app';
export const IOS_APP_ID = '6727018057';

export const CURRENT_VERSION = appVersion.version;
export const CURRENT_BUILD = Platform.OS === 'ios' ? appVersion.iosBuild : appVersion.androidBuild;

const STORE = Platform.select({
  ios: { app: `itms-apps://apps.apple.com/app/id${IOS_APP_ID}`, web: `https://apps.apple.com/app/id${IOS_APP_ID}` },
  default: {
    app: `market://details?id=${ANDROID_PACKAGE}`,
    web: `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`,
  },
});

/* Opens this app's store page (the store app, else the website). */
export async function openStore() {
  try {
    await Linking.openURL(STORE.app);
  } catch {
    Linking.openURL(STORE.web).catch(() => {});
  }
}

/* { required, title, message } — required only when the config says so. */
export function useForceUpdate() {
  const [state, setState] = useState({ required: false, title: '', message: '' });
  useEffect(() => {
    let unsub = () => {};
    try {
      unsub = onSnapshot(
        doc(firestore, 'appConfig', 'mobile'),
        (snap) => {
          const cfg = snap.exists() ? snap.data() || {} : {};
          const platform = cfg[Platform.OS === 'ios' ? 'ios' : 'android'] || {};
          const minBuild = parseInt(platform.minBuild, 10);
          const required = Number.isFinite(minBuild) && CURRENT_BUILD < minBuild;
          setState({
            required,
            title: (typeof cfg.title === 'string' && cfg.title) || '',
            message: (typeof cfg.message === 'string' && cfg.message) || '',
          });
        },
        () => setState((s) => ({ ...s, required: false })),
      );
    } catch {
      /* fail open */
    }
    return () => unsub();
  }, []);
  return state;
}
