import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.picmegz.app',
  appName: 'picmegz',
  webDir: 'dist',
  android: {
    allowMixedContent: true,
    backgroundColor: '#F5F5F7',
  },
};

export default config;
