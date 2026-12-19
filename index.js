/**
 * @format
 */

import { AppRegistry } from 'react-native';
import { getApp } from '@react-native-firebase/app';
import { getMessaging, setBackgroundMessageHandler } from '@react-native-firebase/messaging';
import { installCheapShadows } from './src/lib/cheapShadows';
import App from './App';
import { name as appName } from './app.json';

/* Before any view renders — see src/lib/cheapShadows.js. */
installCheapShadows();

/* Order alerts carry a notification payload, which the OS shows by itself
   while the app is in the background; FCM still wants a handler registered
   here, outside React. Nothing else to do with them. */
setBackgroundMessageHandler(getMessaging(getApp()), async () => {});

AppRegistry.registerComponent(appName, () => App);
