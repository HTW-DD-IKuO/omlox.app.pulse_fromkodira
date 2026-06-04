import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
    appId: 'com.omlox.app.pulse',
    appName: 'omloxPulse',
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
