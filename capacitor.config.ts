import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.tera_service_ai.app',
  appName: 'Tera Service AI',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  }
};

export default config;
