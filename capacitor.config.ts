import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'de.kodira.omlox.mobile',
  appName: 'OMLOX Mobile',
  webDir: 'www',
  plugins: {
    // Use the plugin together with `capacitor-http-backend.service.ts` to
    // workaround CORS issues with https://demo.coriva.io
    CapacitorHttp: {
      enabled: false,
    },
  },
}

export default config
