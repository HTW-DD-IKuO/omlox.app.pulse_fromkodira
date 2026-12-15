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
- **Token Endpoint:** The full URL of an OAuth token endpoint used in a `client credentials flow` (only HTTPS).
- **Client ID:** The client ID used to obtain an auth token through the OAuth `client credentials flow`.
- **Client Secret:** The client secrete used to obtain an auth token through the OAuth `client credentials flow`.

### Location Provider

- **Provider Name:** A freely settable name used for the location provider when it gets created automatically.
- **Location Provider ID:** Read-Only ID used for the location provider when it gets created automatically.

### Trackable

- **Trackable Name:** A freely settable name used for the trackable when it gets created automatically.
- **Trackable ID:** Read-Only ID used for the trackable when it gets created automatically.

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
