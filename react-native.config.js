/* Sign in with Apple is iOS-only (App Store guideline 4.8 requires it there
   because the app offers Google sign-in). Keep the library out of the Android
   build entirely so the live Play Store app is unaffected. */
module.exports = {
  dependencies: {
    '@invertase/react-native-apple-authentication': {
      platforms: { android: null },
    },
  },
};
