import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'de.kodira.omlox.mobile',
  appName: 'OMLOX Mobile',
  webDir: 'www',
  plugins: {
    // Workaround CORS issues with https://demo.coriva.io
    CapacitorHttp: {
      enabled: true,
    },
  },
}

export default config
