import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.ballentinestavern.app',
  appName: "Ballentine's Tavern",
  webDir: 'dist',
  backgroundColor: '#000000',
  android: { backgroundColor: '#000000', allowMixedContent: false },
  server: { androidScheme: 'https' },
  plugins: {
    // OTA manual (GitHub Releases): sin servidor Capgo. Si el bundle nuevo no llama a notifyAppReady()
    // en appReadyTimeout ms, el plugin revierte solo al bundle anterior (rollback automático).
    CapacitorUpdater: { autoUpdate: false, appReadyTimeout: 10000, resetWhenUpdate: true },
  },
};

export default config;
