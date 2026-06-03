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

## Getting Started

TODO: Explain how to fill out the settings screen including examples.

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

- Run the app as a native mobile app using `npx cap run ios` or `npx cap run android`
- For development, the WebSocket connections may still work in browsers even if REST API calls fail
- The dummy GPS provider allows for UI testing in web browsers without actual location uploads
