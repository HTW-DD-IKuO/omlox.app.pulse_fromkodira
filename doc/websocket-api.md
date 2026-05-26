# WebSocket API

### Contents

  * Subscribing
  * Unsubscribing
  * Message Structure
  * Topics
    * location_updates
    * location_updates:geojson
    * fence_events
    * fence_events:geojson
    * trackable_motions
    * collision_events
  * Error Handling
  * Sending Location Updates via WebSocket
  * Authorization

In addition to the REST API, omlox standardizes a WebSocket API for
subscribing to events.

In the realm of WebSocket communication, applications have the ability to
either `subscribe` or `unsubscribe` to distinct topics. Upon the event of data
being published to a specific topic, all applications that are currently
subscribed to that topic are recipients of the data. The communication that
transpires through the WebSocket is encapsulated within the `payload` field of
a structured wrapper object, the details of which will be elaborated in the
following section.

For an application to subscribe to a topic, it dispatches a message encoded in
`JSON` format. In response, the server either confirms the success of the
subscription or unsubscription, or it returns an error message if the
operation was unsuccessful.

For each successful subscription, the server generates and provides a unique
identifier, known as the `subscription_id`. This mechanism allows an
application to subscribe to the same topic multiple times with different
parameters and manage these subscriptions independently.

__ |  All active subscriptions are automatically terminated when the WebSocket connection is closed. This ensures the integrity and efficiency of the WebSocket communication.   
---|---  
  
## Subscribing

Initiating a subscription involves establishing a connection with the
websocket endpoint located at `ws://<hostname>/corivahub/v2/ws/socket`. Upon
successful connection, the client dispatches a message requesting subscription
to the server.

Example python code snippet
    
```python
    import asyncio
    import json
    import websockets
    
    async def connect():
        uri = "ws://<hostname>/corivahub/v2/ws/socket"
        async with websockets.connect(uri) as websocket:
            # Subscribe to a topic
            subscribe_request = {
                "event": "subscribe",
                "topic": "location_updates",
                "params": {
                    "crs": "EPSG:4326"
                }
            }
            await websocket.send(json.dumps(subscribe_request))
    
            # Handle incoming messages
            async for message in websocket:
                data = json.loads(message)
                if data['event'] == 'subscribed':
                    print(f"Subscribed to {data['topic']} with subscription_id {data['subscription_id']}")
                elif data['event'] == 'message':
                    print(f"Received message from {data['topic']}: {data['payload']}")
                else:
                    print(f"Received unknown event: {data}")
    
    # Run the connect coroutine
    asyncio.run(connect())
```

The structure of the subscription request looks as follows:

Name   | Type   | Description  
-------|--------|-------------
event  | string | `subscribe`  
topic  | string | Name of the topic like `location_updates` or `fence_events`  
params | object | An optional object containing key-value pairs of parameters. Parameters usually match their REST API counterparts  
  
Example subscribe request to the location_updates topic

```json
    {
      "event": "subscribe",
      "topic": "location_updates",
      "params": {
        "crs": "EPSG:4326"
      }
    }
```

Example subscribe request to fence events

```json    
    {
      "event": "subscribe",
      "topic": "fence_events"
    }
```

**Subscription Response**

In response to a subscription request, the server will issue either a
successful acknowledgment or an error message. A successful subscription is
confirmed with a `subscribed` event, the topic name, and a unique
`subscription_id` for that particular subscription.

Clients should retain the `subscription_id` if they intend to manage multiple
subscriptions to the same topic with varying parameters. Alternatively,
clients can terminate their connection, which will result in the server
automatically removing all associated subscriptions.

The format of the subscription acknowledgment is as follows:

Name            | Type   | Description  
----------------|--------|----------------------------
event           | string | On success: `subscribed`  
topic           | string | Name of the topic  
subscription_id | int    | Topic subscription id  
  
Example server response for a successful subscription request

```json
    {
      "event": "subscribed",
      "topic": "location_updates",
      "subscription_id": 123
    }
```

## Unsubscribing

A client can terminate a subscription by either disconnecting or by sending an
unsubscribe request that includes the specific `subscription_id` to the
server.

The structure for an unsubscribe request is as follows:

Name            | Type   | Description  
----------------|--------|------------
event           | string | `unsubscribe`  
subscription_id | int    | Topic subscription id to unsubscribe from  
  
Example unsubscribe object

```json
    {
      "event": "unsubscribe",
      "subscription_id": 123
    }
```

**Unsubscription Response**

Upon successful unsubscription, the server sends back a response containing an
`unsubscribed` event.

The structure of the unsubscribe event is as follows:

Name            | Type   | Description  
----------------|--------|----------------------------
event           | string | On success `unsubscribed`  
topic           | string | Name of the topic  
subscription_id | int    | Topic subscription id from which the application was successfully unsubscribed  
  
Example unsubscribe server response

```json
    {
      "event": "unsubscribed",
      "topic": "location_updates",
      "subscription_id": 123
    }
  ```

## Message Structure

Communication between the client and server utilizes a wrapper object
structured as follows:

Name            | Type   | Description  
----------------|--------|-------------
topic           | string | Topic name  
subscription_id | int    | The identifier of the current subscription.  
event           | string | Can be any of `message`, `subscribe`, `subscribed`, `unsubscribe`, `unsubscribed`  
payload         | array  | A list of data objects depending on the specific topic. See details above.  
params          | object | An optional object composed of key-value pairs representing parameters, which typically correspond to those used in the REST API.  
  
## Topics

The following topics are supported.

### location_updates

This topic facilitates the exchange of real-time location updates between
clients and the hub. The hub processes incoming location data and forwards it
to all subscribers of this topic. The data received under this topic includes
a list of omlox Location objects within the payload of the wrapper object.

#### Request️

```json
    {
      "event":"subscribe",
      "topic":"location_updates"
    }
```

#### Response

```json
    {
      "event": "subscribed",
      "topic": "location_updates",
      "subscription_id": 123
    }
```

#### Messages
    
```json
    {
      "event": "message",
      "topic": "location_updates",
      "subscription_id": 2728274,
      "payload": [
        {
          "position": {
            "type": "Point",
            "coordinates": [
                13.74300704396329,
                51.02346804512211
              ]
          },
          "source": "e4e94719-2f64-439e-9828-e75076f0be99",
          "provider_type": "uwb",
          "provider_id": "0080E12602D84BEB",
          "timestamp_generated": "2024-04-25T17:43:08.123Z",
          "timestamp_sent": "2024-04-25T17:43:08.123Z"
        }
      ]
    }
```

**Filtering Subscriptions**

The publish/subscribe API facilitates the filtering and transformation of data
streams. This is achieved by assigning key/value pairs as parameters within
the 'params' section of a subscription request.

```json 
    {
      "event":"subscribe",
      "topic":"location_updates",
      "params": {
        "key": "value"
      }
    }
```

Key         | Description | Type | Example  
------------|-------------|------|--------
provider_id | Filter events matching the given provider ID | String | `{"provider_id": "0080E12602D84BEB"}`  
accuracy    | Filter events where the location's accuracy is better (less) than or equal to the value provided | String / Number | `{"accuracy": 2.25}`  
floor       | Filter events where the location's floor matches the provided value | String / Number | `{"floor": 5}`  
crs         | Project location data to the given crs (local or EPSG:4326). Notice: `local` requires a valid `zone_id`. See also [REST API](https://portal.coriva.io/coriva-hub/main/2025.1/API-Examples.html#_local_coordinates). | String | `{"crs": "local"}`  
zone_id     | The zone_id used for calculating the local coordinates, if `crs` is set to `local`. | String | `{"zone_id": "358af250-ebc1-45db-a287-72d5dd7a7207"}`  
  
### location_updates:geojson

This topic operates similarly to location_updates, but it provides GeoJson
feature collections in the payload instead of omlox Location objects.
Subscribers receive a list of GeoJson feature collections encapsulated in the
payload of the wrapper object for this topic.

#### Request

```json
    {
      "event":"subscribe",
      "topic":"location_updates:geojson"
    }
```

#### Response

```json
    {
      "event": "subscribed",
      "topic": "location_updates:geojson",
      "subscription_id": 142572
    }
```

#### Messages
    
```json
    {
      "event": "message",
      "topic": "location_updates:geojson",
      "subscription_id": 72,
      "payload": [
        {
          "features": [
            {
              "type": "Feature",
              "properties": {
                "provider_type": "uwb",
                "timestamp_sent": "2024-05-29T08:43:32.077268510Z",
                "crs": "EPSG:4326",
                "timestamp_generated": "2024-05-29T08:43:32.077268420Z",
                "elevation_ref": "floor",
                "provider_id": "0080E12602D84BEB",
                "trackables": [
                  "de0d75e2-d653-4b98-9cd4-df42e1ea97db"
                ],
                "floor": 0
              },
              "geometry": {
                "type": "Point",
                "coordinates": [
                  13.74300704396329,
                  51.02346804512211,
                  0.09935802821913428
                ]
              }
            }
          ]
        }
      ]
    }
```

### fence_events

This topic notifies subscribers about geofence boundary transitions. The hub
evaluates location data and trackables to detect geofence events and sends
instant notifications to subscribers for each entry into or exit from a
geofence. The payload of the wrapper object for this topic includes a list of
omlox FenceEvent objects.

#### Request

```json
    {
      "event":"subscribe",
      "topic":"fence_events"
    }
```

 #### Response

 ```json
    {
      "event": "subscribed",
      "topic": "fence_events",
      "subscription_id": 857224
    }
 ```

#### Messages

```json
    {
      "event":"message",
      "topic":"fence_events",
      "subscription_id":59,
      "payload":[
        {
          "id":"a663e228-7173-4004-8e83-2ec5fc3e0c5f",
          "fence_id":"4b558da9-4165-4899-b618-90830dbf6dbc",
          "event_type":"region_exit",
          "provider_id":"7E49B1C9400E1777",
          "trackables":[],
          "entry_time":"2024-05-29T14:48:17.288Z",
          "exit_time":"2024-05-29T14:48:35.754Z"
        }
      ]
    }
```

### fence_events:geojson

Analogous to fence_events, this topic differs by providing GeoJson feature
collections as the payload rather than omlox FenceEvent objects. For this
topic, subscribers receive a list of GeoJson feature collections within the
payload of the wrapper object.

#### Request

```json
    {
      "event": "subscribe",
      "topic": "fence_events:geojson"
    }
```

#### Response

```json
    {
      "event": "subscribed",
      "topic": "fence_events:geojson",
      "subscription_id": 394534
    }
```

#### Messages

```json
    {
      "event": "message",
      "topic": "fence_events:geojson",
      "subscription_id": 48,
      "payload": [
        {
          "features": [
            {
              "type": "Feature",
              "properties": {
                "exit_time": "2024-05-29T14:13:11.140Z",
                "entry_time": "2024-05-29T14:12:52.687Z",
                "event_type": "region_exit",
                "provider_id": "7E49B1C9400E1770",
                "trackables": [],
                "id": "634e8167-8a66-4a8a-bcc9-fae48094f545",
                "fence_id": "4b558da9-4165-4899-b618-90830dbf6dbc"
              }
            }
          ]
        }
      ]
    }
```

### trackable_motions

Subscribers use this topic to receive notifications about movement events in
real time. The hub monitors Trackables for motion in relation to the
[Trackable Rules](https://portal.coriva.io/coriva-hub/main/2025.1/trackable-
rules.html) and sends events to subscribers when rules apply and result in a
location update "TrackableMotion" of a Trackable. The payload of the wrapper
object for this topic contains a list of omlox TrackableMotion objects.

#### Request

```json
    {
      "event": "subscribe",
      "topic": "trackable_motions"
    }
```

#### Response

```json
    {
      "event": "subscribed",
      "topic": "trackable_motions",
      "subscription_id": 249812914
    }
```

#### Messages

```json
    {
      "event": "message",
      "topic": "trackable_motions",
      "payload": [
        {
          "id": "e454d5a2-281c-432f-ae9c-de579db321c9",
          "name": "Trackable2",
          "extrusion": null,
          "geometry": null,
          "location": {
            "position": {
              "coordinates": [
                13.745339610545146,
                51.02455647099256,
                1.37
              ],
              "type": "Point"
            },
            "source": "07bfae6f-2c5b-49ec-8df5-0de6432fcb30",
            "provider_type": "UWB",
            "provider_id": "7E49B1C9400E07D1",
            "trackables": [
              "e454d5a2-281c-432f-ae9c-de579db321c9"
            ],
            "timestamp_generated": "2025-08-04T12:18:35.349Z",
            "timestamp_sent": "2025-08-04T12:18:35.628437742Z",
            "crs": "EPSG:4326",
            "accuracy": 4.925,
            "floor": 0,
            "elevation_ref": "floor",
            "course": 95.46
          },
          "properties": null
        }
      ],
      "subscription_id": 249812914
    }
```

### collision_events

Subscribers use this topic to obtain notifications of real-time collision
events. The hub monitors trackable objects for collisions and broadcasts
events to subscribers when collisions begin, persist, or end. The payload of
the wrapper object for this topic contains omlox CollisionEvent objects.

#### Request

```json
    {
      "event":"subscribe",
      "topic":"collision_events"
    }
```

#### Response

```json
    {
      "event": "subscribed",
      "topic": "collision_events",
      "subscription_id": 394534
    }
```

#### Messages

```json
    {
      "event": "message",
      "topic": "collision_events",
      "subscription_id": 55,
      "payload": [
        {
          "id": "19effb8d-1601-4c82-962f-248bf7a78c1a",
          "collision_type": "colliding",
          "start_time": "2024-05-29T14:28:40.122Z",
          "collision_time": "2024-05-29T14:28:41.331Z",
          "collisions": [
            {
              "id": "311bb0ae-f800-4ed1-8319-ee9455f5a8a8",
              "object_type": "TRACKABLE",
              "position": {
                "type": "Point",
                "coordinates": [
                  13.739400818840917,
                  51.02414498050852
                ]
              },
              "floor": 0
            },
            {
              "id": "2358541d-9d64-4d5d-8bc0-4861c27751db",
              "object_type": "TRACKABLE",
              "position": {
                "type": "Point",
                "coordinates": [
                  13.739397883760562,
                  51.02414821022157
                ]
              },
              "floor": 0
            }
          ],
          "center_distance": 0
        }
      ]
    }
```

## Error Handling

In case of an error, the server sends a json object with event type error and
the following data structure:

Name        | Type   | Description  
------------|--------|-------------
event       | string | Will be `error` for an error object  
description | string | A human-readable error message  
code        | int    | Error code  
  
**Invalid Subscription Request**
 
```json
    {
      "event": "subscribe",
      "topic": "location_updates:csv"
    }
```

**Error Message**
 
```json    
    {
      "event": "error",
      "description": "The topic name is unknown",
      "code": 10001
    }
```

Applications can utilize the error code to identify the nature of the error,
which is useful for implementing error handling and displaying messages within
the application.

Error Code | Description  
-----------|-------------
10000      | The given type for the event property is unknown.  
10001      | The topic name is unknown.  
10002      | The subscription request failed.  
10003      | The unsubscribe request failed.  
10004      | The client is not authorized for this request.  
10005      | The payload contains invalid data.  
  
## Sending Location Updates via WebSocket

Clients have the capability to transmit location updates directly to the
server via the websocket connection, even without an active subscription. For
instance, clients may send unprocessed location data to the `location_updates`
topic. The server will handle this data similarly to the
`/providers/locations` API endpoint and subsequently broadcast the refined
location data to `location_updates` topic subscribers.

The structure required for messages sent to the server is as follows:

Name    | Type   | Description  
--------|--------|-------------
event   | string | `message`  
topic   | string | `location_updates`  
payload | array  | An array of omlox entities specific to the topic  
  
Example messages for the location_updates topic

```json
    {
      "event": "message",
      "topic": "location_updates",
      "payload": [
        {
          "position": {
            "type": "Point",
            "coordinates": [
              3.14,
              4.69
            ]
          },
          "provider_id": "0080E12602D84BEB",
          "provider_type": "uwb",
          "crs": "local",
          "source": "e4e94719-2f64-439e-9828-e75076f0be99"
        }
      ]
    }
```

Sending a LocationUpdate for the UWB LocationProvider `0080E12602D84BEB` at
`local` coordinates `{x=3,14m; y=4,69m}` from Zone ID
`e4e94719-2f64-439e-9828-e75076f0be99`

    
```json    
    {
      "event": "message",
      "topic": "location_updates",
      "payload": [
        {
          "position": {
            "type": "Point",
            "coordinates": [
              13.753947,
              51.066393
            ]
          },
          "provider_id": "00:AB:12:CD:34:EF",
          "provider_type": "gps",
          "crs": "EPSG:4326",
          "source": "00:AB:12:CD:34:EF"
        }
      ]
    }
```

Sending a LocationUpdate for the GPS LocationProvider `00:AB:12:CD:34:EF` at
`EPSG:4326` coordinates `{Longitude=13.753947; Latitude=51.066393}`. The
attribute `source` can be left blank `""`

## Authorization

When authorization is enabled, every message dispatched to it must include a
JWT token within the `params` section. The token should be specified in the
`token` key, and depending on the topic, an additional field such as
`fence_id` might be required for ownership verification.

Example structure for a message requesting subscription to a topic with
authorization enabled
 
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

Subscribers will only receive messages if they have the appropriate
permissions and if the ownership criteria for the resources involved are met.

Similarly, when sending location updates through the websocket, the same
authorization token is required in the `params`.

Example of a location update message

```json
    {
      "event": "message",
      "topic": "location_updates",
      "params": {"token": "abcd..."},
      "payload": [{...}]
    }
```

If an invalid token is sent, the request gets rejected if it is not an
unsubscribe message.

By default, the most recent sent valid token is stored for the websocket
session. If enabled, a job will periodically check the stored token and ensure
its validity. For detailed information, see this diagram:

__ |  If the token timeout is enabled, subscribe-only applications without token refresh strategy will be forcibly unsubscribed regularly. This could worsen their performance drastically.   
---|---  
