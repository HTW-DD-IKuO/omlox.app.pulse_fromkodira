export interface WebSocketSubscribeRequest {
    event: 'subscribe'
    topic: string
    params?: {
        crs?: string
        token?: string
        [key: string]: any
    }
}

export interface WebSocketUnsubscribeRequest {
    event: 'unsubscribe'
    subscription_id: number
    params?: {
        token?: string
        [key: string]: any
    }
}

export interface WebSocketSubscribedResponse {
    event: 'subscribed'
    topic: string
    subscription_id: number
}

export interface WebSocketUnsubscribedResponse {
    event: 'unsubscribed'
    topic: string
    subscription_id: number
}

export interface WebSocketErrorResponse {
    event: 'error'
    description: string
    code: number
}

export interface WebSocketMessageResponse {
    event: 'message'
    topic: string
    subscription_id: number
    payload: any[]
    timestamp?: string
}

export type WebSocketMessage =
    | WebSocketSubscribeRequest
    | WebSocketUnsubscribeRequest
    | WebSocketSubscribedResponse
    | WebSocketUnsubscribedResponse
    | WebSocketErrorResponse
    | WebSocketMessageResponse

export interface Subscription {
    id: number
    topic: string
    params?: any
    color: string
    active: boolean
}

// Base interface for all event log entries
interface BaseEventLogEntry {
    id: string
    timestamp: Date
    color?: string
}

// Specific event log entry types
export interface SubscribeEventLogEntry extends BaseEventLogEntry {
    event: 'subscribe'
    topic: string
    params?: Record<string, any>
    rawMessage: WebSocketSubscribeRequest
}

export interface SubscribedEventLogEntry extends BaseEventLogEntry {
    event: 'subscribed'
    topic: string
    subscription_id: number
    rawMessage: WebSocketSubscribedResponse
}

export interface UnsubscribeEventLogEntry extends BaseEventLogEntry {
    event: 'unsubscribe'
    subscription_id: number
    rawMessage: WebSocketUnsubscribeRequest
}

export interface UnsubscribedEventLogEntry extends BaseEventLogEntry {
    event: 'unsubscribed'
    topic: string
    subscription_id: number
    rawMessage: WebSocketUnsubscribedResponse
}

export interface MessageEventLogEntry extends BaseEventLogEntry {
    event: 'message'
    topic: string
    subscription_id: number
    payload: any[]
    rawMessage: WebSocketMessageResponse
}

export interface ErrorEventLogEntry extends BaseEventLogEntry {
    event: 'error'
    description: string
    code: number
    rawMessage: WebSocketErrorResponse
}

// Union type for all event log entries
export type EventLogEntry =
    | SubscribeEventLogEntry
    | SubscribedEventLogEntry
    | UnsubscribeEventLogEntry
    | UnsubscribedEventLogEntry
    | MessageEventLogEntry
    | ErrorEventLogEntry

// Type guard functions
export function isSubscribeEvent(event: EventLogEntry): event is SubscribeEventLogEntry {
    return event.event === 'subscribe'
}

export function isSubscribedEvent(event: EventLogEntry): event is SubscribedEventLogEntry {
    return event.event === 'subscribed'
}

export function isUnsubscribeEvent(event: EventLogEntry): event is UnsubscribeEventLogEntry {
    return event.event === 'unsubscribe'
}

export function isUnsubscribedEvent(event: EventLogEntry): event is UnsubscribedEventLogEntry {
    return event.event === 'unsubscribed'
}

export function isMessageEvent(event: EventLogEntry): event is MessageEventLogEntry {
    return event.event === 'message'
}

export function isErrorEvent(event: EventLogEntry): event is ErrorEventLogEntry {
    return event.event === 'error'
}

// Composite type guards for events that have common properties
export function hasTopicProperty(
    event: EventLogEntry,
): event is
    | SubscribeEventLogEntry
    | SubscribedEventLogEntry
    | UnsubscribedEventLogEntry
    | MessageEventLogEntry {
    return (
        isSubscribeEvent(event) ||
        isSubscribedEvent(event) ||
        isUnsubscribedEvent(event) ||
        isMessageEvent(event)
    )
}

export function hasSubscriptionIdProperty(
    event: EventLogEntry,
): event is
    | SubscribedEventLogEntry
    | UnsubscribedEventLogEntry
    | UnsubscribeEventLogEntry
    | MessageEventLogEntry {
    return (
        isSubscribedEvent(event) ||
        isUnsubscribedEvent(event) ||
        isUnsubscribeEvent(event) ||
        isMessageEvent(event)
    )
}
