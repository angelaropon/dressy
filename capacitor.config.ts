import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.ionic.starter',
  appName: 'dressy',
  webDir: 'www',
  android: {
    // Seguridad: no se permite cargar contenido http dentro de la app (solo https)
    allowMixedContent: false,
  },
};

export default config;
