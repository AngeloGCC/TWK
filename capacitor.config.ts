import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.threewisekings.twk',
  appName: 'TWK — Three Wise Kings',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    iosScheme: 'https',
  },
  ios: {
    contentInset: 'automatic',
    backgroundColor: '#0b0e14',
  },
  android: {
    backgroundColor: '#0b0e14',
    allowMixedContent: false,
  },
};

export default config;
