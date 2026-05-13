# omlox Hub WebSocket Mobile App

A mobile application built with Ionic Angular that connects to an omlox Hub instance to manage WebSocket subscriptions and send GPS positions.

## Features

### Core Functionality
- ✅ WebSocket connection management with auto-reconnect
- ✅ Dynamic topic subscription and unsubscription  
- ✅ Live event inspection with color-coded topics
- ✅ Smartphone GPS self-tracking via REST API
- ✅ Offline detection and user notifications
- ✅ Connection status indicator in header

### User Interface
- ✅ **Location Tracking Tab**: GPS tracking with configurable upload intervals
- ✅ **Event Log Tab**: Live WebSocket events with structured/raw view
- ✅ **Settings Tab**: Configuration for all omlox Hub connection parameters
- ✅ **Manage Subscriptions Screen**: Subscribe to predefined or custom topics
- ✅ **Event Detail Screen**: Detailed view of individual events

### Technical Features
- ✅ Built with Angular standalone components
- ✅ Reactive state management using Angular signals
- ✅ WebView Local Storage for configuration persistence
- ✅ Capacitor plugins for GPS, Network, and device features
- ✅ Custom REST client for omlox Hub API
- ✅ iOS and Android platform support

## Architecture

The app follows the specification from `doc/SPEC.md` with:

```
Mobile App
 ├─ WebSocket Client  ──► omlox Hub (events)
 ├─ REST Client       ──► omlox Hub (position ingest) 
 └─ GPS Provider
```

## Getting Started

1. **Configure the app** (Settings tab):
   - Hub Base URL: `https://your-hub-host` (base URL only, without `/corivahub/v2` path)
   - WebSocket URL: `wss://your-hub-host/corivahub/v2/ws/socket` (full WebSocket URL with path)
   - Authentication Token: Your Bearer token
   - Trackable ID: Unique identifier for this device
   - GPS Interval: Position update frequency (1-30 seconds)

2. **Start tracking** (Location Tracking tab):
   - Grant location permissions when prompted
   - Click "Start Tracking" to begin GPS position uploads
   - Monitor upload status and current coordinates

3. **Subscribe to events** (Event Log → Manage Subscriptions):
   - Choose from predefined topics like `location_updates`
   - Or create custom subscriptions with parameters
   - View live events in the Event Log

## Supported Topics

Based on the omlox Hub documentation:
- `location_updates` - Real-time location updates
- `location_updates:geojson` - Location updates in GeoJSON format  
- `fence_events` - Geofence enter/exit events
- `fence_events:geojson` - Geofence events in GeoJSON format
- `trackable_motions` - Trackable motion state changes
- `collision_events` - Collision detection events

## Development

```bash
# Install dependencies
npm install

# Run in browser
ionic serve

# Build for production
npm run build

# Add native platforms (already configured)
npx cap add ios
npx cap add android

# Sync with native platforms
npx cap sync

# Open in native IDEs
npx cap open ios
npx cap open android
```

## Configuration Example

```json
{
  "hubBaseUrl": "https://demo.omlox.io",
  "websocketUrl": "wss://demo.omlox.io/corivahub/v2/ws/socket", 
  "authToken": "your-bearer-token-here",
  "trackableId": "mobile-device-001",
  "gpsIntervalSeconds": 5
}
```

## Notes

- The app starts with the Settings tab if not configured
- WebSocket connections auto-reconnect with exponential backoff
- GPS tracking requires location permissions (dummy GPS provider for web development)
- All configuration is stored locally in WebView Local Storage
- Color-coded subscriptions help identify message sources
- Supports both structured and raw JSON event viewing
- Single unified header with connection status icon
- Back button navigation for secondary screens
- Manage Subscriptions accessible from Event Log tab

### Important: CORS Limitations

When running in a web browser, you may encounter CORS (Cross-Origin Resource Sharing) errors when trying to connect to the omlox Hub API. This is expected behavior - web browsers block cross-origin requests for security reasons. 

**To avoid CORS issues:**
- Run the app as a native mobile app using `npx cap run ios` or `npx cap run android`
- For development, the WebSocket connections may still work in browsers even if REST API calls fail
- The dummy GPS provider allows for UI testing in web browsers without actual location uploads