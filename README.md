<p align="center" width="100%">
    <img width="33%" src="doc/assets/app-icon.png">
</p>

# omloxPulse App

A mobile application built with Ionic Angular that connects to an [omlox](https://omlox.com/) Hub instance to manage WebSocket subscriptions and send GPS positions.

## Features

- Connects to omlox Hub via WebSocket
- Allows user to create simple topic subscriptions
- Allows user to create filtered topic subscriptions
- List all received events in structured and raw JSON format
- Can send the current geo location to omlox Hub via REST API
    - Creates a trackable and/or location provider (if not exists) automatically
- Supports light/dark mode
- Supports multiple editable configuration profiles

---

| <center>Tracking</center>                                | <center>Events</center>                                | <center>Subscriptions</center>                                | <center>Settings</center>                                |
| -------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------- | -------------------------------------------------------- |
| <img src="./doc/assets/screen_tracking.png" width="200"> | <img src="./doc/assets/screen_events.png" width="200"> | <img src="./doc/assets/screen_subscriptions.png" width="200"> | <img src="./doc/assets/screen_settings.png" width="200"> |

## Getting Started (Settings)

After first start you get greetet with the settings screen. Choose one of the default configurations or create a new one if needed. Here are the settings explained.

### omlox Hub

- **Hub Base URL:** The base URL of the omlox hub used for HTTP/REST requests (HTTP or HTTPS).
- **WebSocket URL:** The full URL of the WebSocket endpoint of your omlox hub (WS or WSS).
- **Authentication:** Select **No authentication** when OAuth is disabled on the hub; otherwise select **OAuth client credentials** and provide all three fields below. Existing profiles default to OAuth.
- **Token Endpoint:** The full URL of an OAuth token endpoint used in a `client credentials flow` (only HTTPS).
- **Client ID:** The client ID used to obtain an auth token through the OAuth `client credentials flow`.
- **Client Secret:** The client secrete used to obtain an auth token through the OAuth `client credentials flow`.

### Location Provider

- **Provider Name:** A freely settable name used for the location provider when it gets created automatically.
- **Location Provider ID:** The ID of an existing provider, or the generated ID for a new provider. Stop tracking before changing it.

### Trackable

- **Trackable Name:** A freely settable name used for the trackable when it gets created automatically.
- **Trackable ID:** The ID of an existing trackable, or the generated ID for a new one. Stop tracking before changing it. Starting tracking may update the existing trackable's name and add the configured provider.

## Development

```bash
# Install dependencies
npm install

# Run in browser
npm run serve

# Lint the code
npm run lint

# Format the code using prettier
npm run format

# Build for production
npm run build

# Sync with native platforms
npx cap sync
```

## Android and HTW VPN

The Android app uses the device's active network connection, including an Android VPN. It does not configure or start a VPN connection. To reach a private omlox Hub at HTW Dresden:

1. Install and connect to the HTW-approved VPN app on the phone.
2. If the VPN uses per-app routing, allow `omloxPulse` to use the VPN.
3. Configure the Hub Base URL and WebSocket URL in an app profile with the addresses supplied by the Hub administrator. If OAuth is enabled, also configure the token endpoint and client credentials. Do not use `localhost`; it refers to the phone itself.
4. Ensure the phone trusts the TLS certificate used by the Hub, then use **Test Profile**.

The VPN must provide access to the hub endpoints and, when OAuth is enabled, the token endpoint. omloxPulse will keep retrying its WebSocket connection with a capped backoff if the Hub is initially unreachable, for example while the VPN is connecting.

The **HTW Dresden** profile contains the supplied HTTP and WebSocket addresses and provider ID. Select it in Settings, choose the authentication mode required by the Hub and save it; existing profiles are not overwritten. If the Hub requires OAuth, enter its token endpoint and client credentials. Starting tracking may update the existing provider's name to the name in the profile.

The supplied HTW endpoints use unencrypted HTTP and WS. Android permits cleartext traffic and mixed content in the app WebView to support these and other configured HTTP/WS endpoints. Data, including positions and any credentials sent to such endpoints, can be observed or modified on the network; use HTTPS/WSS and a trusted VPN whenever available. This exception is Android-only: an HTTPS browser page still cannot connect to an insecure WebSocket, and iOS requires secure endpoints.

To build the Android app locally, run `cd code && npm ci && npm run build && npx cap sync android && cd android && ./gradlew assembleDebug`. The app uses `@htw-dd-ikuo/omlox-client-typescript-angular` from GitHub Packages. npm requires a classic personal access token with `read:packages` permission even for public GitHub Packages; set it as `NODE_AUTH_TOKEN` before installing.

To update the lockfile without a local terminal, save a classic token with `read:packages` as the repository Actions secret `NODE_AUTH_TOKEN`. After this change is merged to the default branch, run **Actions → Update npm lockfile → Run workflow** and select the default branch. The workflow installs dependencies, builds the app, and opens a pull request with the updated lockfile.

To create a downloadable Android test build without a local Android toolchain, run **Actions → Build Android debug APK → Run workflow** and select the default branch. Download the `omloxPulse-debug-apk` artifact from the completed run and install the APK on a phone or emulator. This is a debug build for testing, not a production release.

For a public signed APK, configure repository Actions secrets `ANDROID_RELEASE_KEYSTORE_BASE64`, `ANDROID_RELEASE_STORE_PASSWORD`, `ANDROID_RELEASE_KEY_ALIAS`, and `ANDROID_RELEASE_KEY_PASSWORD` with a release keystore that you control and keep backed up. Then create and publish a GitHub Release from a `v*` tag on `main`; the **Publish Android release** workflow builds the signed APK and attaches it to the release. Never commit or share the keystore or its passwords.

## Future improvements

- Better handling of many fast arriving events (e.g. events arriving every couple of milliseconds)
- Better handling of long usage (e.g. what to do after 100,000 events have arrived)
- Support for handling of background situations (like screenlock, backgrounded app, etc.)
- Introduce a proper logging framework that supports native logging - e.g. log4k

## Notes

- The app starts with the Settings tab if not configured
- WebSocket connections auto-reconnect with exponential backoff
- GPS tracking requires location permissions (dummy GPS provider for web development)
- All configuration is stored locally in WebView Local Storage
- Color-coded subscriptions help identify message sources
- Supports both structured and raw JSON event viewing

### Important: CORS Limitations

When running in a web browser, you may encounter CORS (Cross-Origin Resource Sharing) errors when trying to connect to the omlox Hub API. This is expected behavior - web browsers block cross-origin requests for security reasons.

**To avoid CORS issues:**

- Run the app as a native mobile app (which will use `src/app/services/capacitor-http-backend.service.ts` internally)
- For development, the WebSocket connections may still work in browsers even if REST API calls fail
- The dummy GPS provider allows for UI testing in web browsers without actual location uploads
- Another option for testing is to disable `same origin policy` in your browser

## License

Released under the [MIT License](LICENSE). Copyright (c) 2026 Kodira GmbH.
