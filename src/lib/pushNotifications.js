/* ─── Push notifications (Firebase Cloud Messaging) ───
 *
 * The signed-in customer's device token is kept in users/{id}.fcmTokens
 * (an array — one per phone). The website's orderCustomerAlerts Cloud
 * Function (paicart-nextjs15/functions/notify/orderAlerts.js) sends to every
 * token there, and drops the ones FCM reports dead.
 *
 *   registerPush(userRef)  after sign-in: ask permission, save the token,
 *                          keep it saved when FCM rotates it
 *   unregisterPush()       on sign-out: delete the token, so this phone stops
 *                          getting the previous customer's alerts
 *
 * Shown by the OS while the app is in the background; in the foreground a
 * toast shows it instead (the bell already updates live). Tapping one opens
 * the order. */
import { PermissionsAndroid, Platform } from 'react-native';
import { getApp } from '@react-native-firebase/app';
import {
  getMessaging,
  getToken,
  deleteToken,
  onTokenRefresh,
  onMessage,
  onNotificationOpenedApp,
  getInitialNotification,
  requestPermission,
  AuthorizationStatus,
} from '@react-native-firebase/messaging';
import { arrayUnion, updateDoc } from '@react-native-firebase/firestore';
import { toast } from './toast';
import { openInTab } from '@/navigation/openInTab';
import { navigationRef } from '@/navigation/navigationRef';
import { TABS } from '@/navigation/routes';

const messaging = getMessaging(getApp());
let stopRefresh = null;

async function allowed() {
  if (Platform.OS === 'android') {
    /* Android 13+ asks at runtime; older versions grant it at install */
    if (Platform.Version < 33) return true;
    const res = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    return res === PermissionsAndroid.RESULTS.GRANTED;
  }
  const status = await requestPermission(messaging);
  return status === AuthorizationStatus.AUTHORIZED || status === AuthorizationStatus.PROVISIONAL;
}

export async function registerPush(userRef) {
  if (!userRef) return;
  try {
    if (!(await allowed())) return;
    const save = (token) => (token ? updateDoc(userRef, { fcmTokens: arrayUnion(token) }) : Promise.resolve());
    await save(await getToken(messaging));
    if (stopRefresh) stopRefresh();
    stopRefresh = onTokenRefresh(messaging, (token) => {
      save(token).catch(() => {});
    });
  } catch (error) {
    console.warn('push registration failed', error);
  }
}

export async function unregisterPush() {
  if (stopRefresh) {
    stopRefresh();
    stopRefresh = null;
  }
  try {
    /* the old token stops working; the Cloud Function prunes it from the
       previous customer's profile on its next send */
    await deleteToken(messaging);
  } catch {
    /* no token yet — nothing to delete */
  }
}

/* an order alert → that order's page */
function openFrom(message) {
  const orderId = message && message.data && message.data.orderId;
  if (!orderId) return;
  const go = () => openInTab(TABS.ORDERS, 'BuyShipOrderDetail', { orderId: String(orderId) });
  if (navigationRef.isReady()) go();
  else setTimeout(go, 1500);
}

/* Once, at app start (App.jsx). Returns the cleanup. */
export function listenForPush() {
  const offMessage = onMessage(messaging, (message) => {
    const n = message && message.notification;
    if (n && (n.body || n.title)) toast.info(n.body || n.title);
  });
  const offOpened = onNotificationOpenedApp(messaging, openFrom);
  getInitialNotification(messaging).then(openFrom).catch(() => {});
  return () => {
    offMessage();
    offOpened();
  };
}
