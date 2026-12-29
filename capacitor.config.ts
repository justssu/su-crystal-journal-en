import type { CapacitorConfig } from '@capacitor/cli';

// Native iOS / Android shell for SU'rreal Magical Journal. The web build (dist/, base "/") is bundled inside the app.
const config: CapacitorConfig = {
  appId: 'app.surreal.journal',
  appName: "SU'rreal",
  webDir: 'dist',
  backgroundColor: '#E9C8EE',
  ios: { contentInset: 'never', scrollEnabled: false, backgroundColor: '#E9C8EE' },
  plugins: {
    SplashScreen: { launchShowDuration: 900, backgroundColor: '#E9C8EE', showSpinner: false },
  },
};

export default config;
