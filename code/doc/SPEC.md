# omlox Hub WebSocket App

## 1) Purpose

This app helps to:

- connect to an omlox Hub instance,
- inspect live WebSocket events,
- send live GPS positions from a smartphone to the hub so the phone appears as a trackable.

## 2) Scope

### In Scope

- WebSocket connection management
- Dynamic topic subscription and de-subscription
- Live event inspection
- Smartphone GPS self-tracking via REST API

### Out of Scope

- Persistence / database
- Maps or indoor visualization
- User management
- Backend services

## 3) High-Level Architecture

```text
Mobile App
 ├─ WebSocket Client  ──► omlox Hub (events)
 ├─ REST Client       ──► omlox Hub (position ingest)
 └─ GPS Provider
```

## 4) Configuration Requirements

All values must be editable via UI:

- `hubBaseUrl` (example: `https://<hub-host>`)
- `websocketUrl` (example: `wss://<hub-host>/corivahub/v2/ws/socket`)
- `authToken` (Bearer/access token)
- `trackableId` (unique id of this smartphone)
- `gpsIntervalSeconds` (position update rate)

## 5) WebSocket Integration

### 5.1 Connection

From CorivaHub docs, the endpoint path is:

- `BASE_PATH/v2/ws/socket`

Documented example URI:

```text
BASE_PATH/v2/ws/socket
```

For secure deployments, use `wss://` with the same path.

Requirements:

- show connect/disconnect status in UI,
- show connection/auth/protocol errors in UI,
- support reconnect with exponential backoff,
- after reconnect, re-subscribe previously active topics.

### 5.2 Supported Topics (examples in docs)

From `websocket.adoc`:

- `location_updates`
- `location_updates:geojson`
- `fence_events`
- `fence_events:geojson`
- `trackable_motions`
- `collision_events`

The UI must allow entering arbitrary topic names, not only predefined options.

### 5.3 REQUIRED: Subscription Payload (verbatim)

```json
{
  "event": "subscribe",
  "topic": "location_updates",
  "params": {
    "crs": "EPSG:4326"
  }
}
```

Also documented:

```json
{
  "event": "subscribe",
  "topic": "fence_events"
}
```

### 5.4 REQUIRED: Unsubscribe Payload (verbatim)


```json
{
  "event": "unsubscribe",
  "subscription_id": 123
}
```

### 5.5 Control Responses (verbatim examples)

Successful subscribe response:

```json
{
  "event": "subscribed",
  "topic": "location_updates",
  "subscription_id": 123
}
```

Successful unsubscribe response:

```json
{
  "event": "unsubscribed",
  "topic": "location_updates",
  "subscription_id": 123
}
```

### 5.6 Error Handling Object (verbatim)


```json
{
  "event": "error",
  "description": "The topic name is unknown",
  "code": 10001
}
```

Known error codes from docs:

- `10000`: unknown type for event property
- `10001`: topic name is unknown
- `10002`: subscription request failed
- `10003`: unsubscribe request failed
- `10004`: client is not authorized for this request
- `10005`: payload contains invalid data

### 5.7 Authorization (verbatim structure)

Docs example for subscription with auth-enabled setup:

```json
{
  "event": "subscribe",
  "topic": "fence_events",
  "params": {
    "token": "abcd...",
    "fence_id": "..."
  }
}
```

Docs example for sending a location message over WebSocket with token:

```json
{
  "event": "message",
  "topic": "location_updates",
  "params": {"token": "abcd..."},
  "payload": [{...}]
}
```

Implementation note:

- by default, the latest valid token can be stored for the WebSocket session (as described in docs),
- if token timeout checks are enabled server-side, clients should refresh token strategy to avoid forced unsubscribe.

## 6) Event Processing Requirements

The event console must:

- receive messages asynchronously,
- distinguish `message`, control events (`subscribed`, `unsubscribed`), and `error`,
- show raw JSON,
- show parsed key fields (`event`, `topic`, `subscription_id`, timestamps when present),
- avoid assuming undocumented payload fields.

Recommended parser behavior:

- parse common wrapper fields (`event`, `topic`, `subscription_id`, `payload`, `params`),
- keep topic-specific payload rendering generic JSON first,
- add optional per-topic view only when backed by docs examples.

## 7) GPS Self-Tracking (Smartphone -> Hub via REST)

Verified principle for this project:

- position data is sent via REST API,
- WebSocket is used to observe resulting events,
- smartphone behaves like a trackable data source.

### 7.1 Required Position Data

Each update should include:

- unique `trackableId`,
- latitude/longitude in WGS84,
- UTC timestamp,
- optional accuracy and speed.

## 8) Minimum UI Screens

- Connection setup screen
  - base URL, WebSocket URL, token, connect/disconnect
- Topic subscription manager
  - add topic, add params JSON, subscribe, unsubscribe by `subscription_id`
- Live event console
  - stream list, JSON detail, filter by event/topic
- GPS status screen
  - permission state, current coordinates, send interval, last REST result

## 9) Error Handling Requirements

The app must visibly handle:

- authentication errors,
- WebSocket protocol/server errors,
- invalid subscription attempts,
- REST request failures,
- reconnect and re-subscribe failures.

At minimum, each error entry includes:

- timestamp,
- channel (`ws` or `rest`),
- human-readable message,
- raw error JSON/HTTP payload.

## 10) Software Development

### Frameworks and Libraries to use
- ionic as multi-platform framework
- Angular using stand-alone components
- https://www.npmjs.com/package/@kodira/omlox-client-typescript-angular to use the OMLOX REST API
- Target iOS and Android

### User Interfaces

#### Main Screen with Tabs

- There is a main screen with a header/toolbar. That toolbar shows the current connection state regarding the WebSocket connection to the Omlox Hub.
- The main screen features three tabs as decribed below.
- After initial startup (if no settings are yet set), the app should start with the Settings-Tab open.
- If the user starts the app and settings are already defined, the app should start with the Tracking-Tab open.

#### 1. Tab: Location Tracking

- shows warning banner `Location permissions required (click to grant)` in case the permissions are missing.
- shows the current position as live updating text coordinates. E.g. `52.1234 12.4322`
- shows info when the position was last sent to the Omlox Hub. E.g. `32 seconds ago`
- shows the upload interval and lets the user easily modify the upload interval in a range of `1 second` to `30 seconds`
  - the last set value should get persisted locally and used upon app restart

#### 2. Tab: Event Log

- shows a list of received events where the newest event is shown at the top of the list
- has a button to navigate to the "Manage Subscriptions" screen
- if the user taps on an event from the list, the event shall be opened using the "Event View" screen

#### 3. Tab: Settings

- shows editable settings for Omlox Hub URL, etc.
- saves settings locally

#### Manage Subscriptions Screen

- Allows the user to enable/disable subscription on predefined topics
- Allows the user to create custom subscriptions based on predefined topics. This is called "Filtering Subscriptions" inside the WebSocket documentation.

#### Event View Screen

This screen shows the details of an event. It has two modes that the user can switch between.
"Structured" and "Raw". Where in structured mode the event message gets parsed and the most important properties are shown to the user. E.g.

```
--------------------------------------
| 2026-05-13 14:17:21                |
| Event: subscribe                   |
| Topic: connection                  |
--------------------------------------
```

And in "raw" mode we simply show the JSON as text.


## 11) Developer Build Plan

### Phase 1 - Foundation

- [ ] use framework Ionic (https://ionicframework.com) with Angular
- [ ] implement app configuration storage (local secure storage + editable UI)
- [ ] implement structured logger and on-screen log console

### Phase 2 - WebSocket Core

- [ ] connect/disconnect lifecycle
- [ ] send raw JSON command utility
- [ ] typed wrappers for subscribe/unsubscribe messages from docs
- [ ] response routing by `event`
- [ ] reconnect with backoff and topic replay

### Phase 3 - Topic Management UX

- [ ] topic input + params JSON editor
- [ ] active subscription list (`topic`, `subscription_id`, params)
- [ ] unsubscribe action by selected `subscription_id`

### Phase 4 - REST GPS Ingest

- [ ] integrate mobile GPS provider
- [ ] implement interval-based position sender
- [ ] map GPS reading to official REST request body
- [ ] add start/stop sending control and last-send status

### Phase 5 - Validation

- [ ] verify subscribe/unsubscribe against real CorivaHub
- [ ] verify event stream appears in console
- [ ] verify phone becomes visible as trackable in hub
- [ ] record screenshots or short demo video


## 12) Copied Message Formats Inventory

All items below are copied from `doc/WebSocket API __ CorivaHub Documentation.html` in this repository and correspond to CorivaHub WebSocket docs:

1. Subscribe request (`event=subscribe`)
2. Unsubscribe request (`event=unsubscribe`)
3. Subscribe success response (`event=subscribed`)
4. Unsubscribe success response (`event=unsubscribed`)
5. Error object (`event=error`, `description`, `code`)
6. Auth-enabled subscribe structure with `params.token`


## 13) Acceptance Criteria

- [ ] Connects to omlox-hub
- [ ] Subscribes and unsubscribes to WebSocket topics
- [ ] Displays live events
- [ ] Sends GPS positions successfully via REST
- [ ] Smartphone appears as trackable in hub

## 14) Important Rules

- No hard-coded endpoints
- No guessed payloads
- All WebSocket messages copied from official docs
- All assumptions documented with references

## 15) Additions

- For each new subscription assign a random color. Then use that color to mark each message arrived from that topic.
- Before uploading location data we first need to use the Hub API to check if the Trackable already exists. If yes: we connect that Trackable to our own Provider ID and use that to update its location. If not: We first need to create that Trackable using the Hub API.
- For doing REST calls to the Hub, use this library: https://github.com/kodira/omlox-client-typescript-angular
- See `doc/WebSocket API __ CorivaHub Documentation.html` for the Omlox Hub Websocket documentation
