import { Injectable, signal, effect } from '@angular/core'
import { BehaviorSubject, Observable, Subject, of, timer } from 'rxjs'
import {
    WebSocketMessage,
    WebSocketSubscribeRequest,
    WebSocketUnsubscribeRequest,
    Subscription,
    EventLogEntry,
    ConnectionState,
    ConnectionStatus,
} from '../models'
import { ConfigService } from './config.service'
import { AuthService } from './auth.service'

@Injectable({
    providedIn: 'root',
})
export class WebSocketService {
    private ws: WebSocket | null = null
    private socketUrl: string | null = null
    private reconnectTimer: any
    private reconnectAttempts = 0
    private readonly RECONNECT_INTERVAL = 5000
    private readonly MAX_RECONNECT_INTERVAL = 60000
    private subscriptionCounter = 1
    private pendingSubscriptions = new Map<string, any>()

    // Signals for reactive state
    readonly connectionState = signal<ConnectionState>({
        status: 'disconnected',
        reconnectAttempts: 0,
    })

    readonly subscriptions = signal<Subscription[]>([])
    readonly eventLog = signal<EventLogEntry[]>([])

    // Subjects for observables
    private messageSubject = new Subject<WebSocketMessage>()
    private errorSubject = new Subject<string>()

    // Public observables
    readonly messages$ = this.messageSubject.asObservable()
    readonly errors$ = this.errorSubject.asObservable()

    // Predefined topic colors
    private readonly TOPIC_COLORS = [
        '#3498db',
        '#2ecc71',
        '#f39c12',
        '#9b59b6',
        '#1abc9c',
        '#34495e',
        '#e67e22',
        '#95a5a6',
        '#16a085',
    ]
    private colorIndex = 0

    constructor(
        private configService: ConfigService,
        private authService: AuthService,
    ) {
        // Auto-connect when config is available
        effect(() => {
            if (this.configService.isConfigured()) {
                if (this.ws && this.socketUrl !== this.configService.getWebSocketUrl()) {
                    this.disconnect()
                }
                this.connect()
            } else {
                this.disconnect()
            }
        })
    }

    connect(): void {
        const wsUrl = this.configService.getWebSocketUrl()
        if (!wsUrl) {
            this.updateConnectionState('error', 'WebSocket URL not configured')
            return
        }

        if (this.ws?.readyState === WebSocket.CONNECTING || this.ws?.readyState === WebSocket.OPEN) {
            return // Already connecting or connected
        }

        this.clearReconnectTimer()
        this.updateConnectionState('connecting')

        try {
            this.ws = new WebSocket(wsUrl)
            this.socketUrl = wsUrl
            this.setupWebSocketHandlers(this.ws)
        } catch (error) {
            this.updateConnectionState('error', `Failed to create WebSocket: ${error}`)
        }
    }

    disconnect(): void {
        this.clearReconnectTimer()
        if (this.ws) {
            this.ws.close()
            this.ws = null
        }
        this.socketUrl = null
        this.updateConnectionState('disconnected')
        this.clearSubscriptions()
    }

    subscribe(topic: string, params?: any): void {
        if (!this.isConnected()) {
            this.errorSubject.next('Not connected to WebSocket')
            return
        }

        // Store the original params (without token) for later use
        this.pendingSubscriptions.set(topic, params)

        const token$: Observable<string | null> =
            this.configService.config()?.oauthEnabled === false ? of(null) : this.authService.getToken()
        token$.subscribe({
            next: (token) => {
                const subscriptionParams = { ...params }
                delete subscriptionParams.token
                const request: WebSocketSubscribeRequest = {
                    event: 'subscribe',
                    topic,
                    params: {
                        ...subscriptionParams,
                        ...(token ? { token } : {}),
                    },
                }
                this.sendMessage(request)
            },
            error: (error) => {
                this.errorSubject.next(`Authentication failed: ${error.message}`)
                this.pendingSubscriptions.delete(topic)
            },
        })
    }

    unsubscribe(subscriptionId: number): void {
        if (!this.isConnected()) {
            this.errorSubject.next('Not connected to WebSocket')
            return
        }

        const token$: Observable<string | null> =
            this.configService.config()?.oauthEnabled === false ? of(null) : this.authService.getToken()
        token$.subscribe({
            next: (token) => {
                const request: WebSocketUnsubscribeRequest = {
                    event: 'unsubscribe',
                    subscription_id: subscriptionId,
                    ...(token ? { params: { token } } : {}),
                }
                this.sendMessage(request)
            },
            error: (error) => {
                this.errorSubject.next(`Authentication failed: ${error.message}`)
            },
        })
    }

    private setupWebSocketHandlers(socket: WebSocket): void {
        socket.onopen = () => {
            if (this.ws !== socket) return
            this.updateConnectionState('connected')
            this.reconnectAttempts = 0
            this.resubscribeActiveTopics()
        }

        socket.onclose = () => {
            if (this.ws !== socket) return
            this.ws = null
            this.socketUrl = null
            this.handleDisconnection()
        }

        socket.onerror = () => {
            if (this.ws !== socket) return
            this.updateConnectionState('error', 'WebSocket error occurred')
            this.errorSubject.next('WebSocket error occurred')
        }

        socket.onmessage = (event) => {
            if (this.ws !== socket) return
            try {
                // Log the raw received data exactly as received
                console.log('WebSocket received:', event.data)

                const message = JSON.parse(event.data) as WebSocketMessage
                this.handleMessage(message)
            } catch (error) {
                this.errorSubject.next(`Failed to parse WebSocket message: ${error}`)
            }
        }
    }

    private handleMessage(message: WebSocketMessage): void {
        switch (message.event) {
            case 'subscribed':
                this.addSubscription(message.topic, message.subscription_id)
                break
            case 'unsubscribed':
                this.removeSubscription(message.subscription_id)
                break
            case 'error':
                this.errorSubject.next(`Server error: ${message.description} (Code: ${message.code})`)
                break
        }

        this.addToEventLog(message)
        this.messageSubject.next(message)
    }

    private addSubscription(topic: string, subscriptionId: number): void {
        const color = this.getNextColor()
        const params = this.pendingSubscriptions.get(topic)

        const subscription: Subscription = {
            id: subscriptionId,
            topic,
            params,
            color,
            active: true,
        }

        // Clean up the pending subscription
        this.pendingSubscriptions.delete(topic)

        this.subscriptions.update((subs) => [...subs, subscription])
    }

    private removeSubscription(subscriptionId: number): void {
        this.subscriptions.update((subs) => subs.filter((sub) => sub.id !== subscriptionId))
    }

    private clearSubscriptions(): void {
        this.subscriptions.set([])
        this.pendingSubscriptions.clear()
    }

    private addToEventLog(message: WebSocketMessage): void {
        const subscription = this.subscriptions().find(
            (sub) => 'subscription_id' in message && sub.id === message.subscription_id,
        )

        const baseEntry = {
            id: `${Date.now()}_${Math.random()}`,
            timestamp: new Date(),
            color: subscription?.color,
        }

        let entry: EventLogEntry

        switch (message.event) {
            case 'subscribe':
                entry = {
                    ...baseEntry,
                    event: 'subscribe',
                    topic: message.topic,
                    params: message.params,
                    rawMessage: message,
                }
                break

            case 'subscribed':
                entry = {
                    ...baseEntry,
                    event: 'subscribed',
                    topic: message.topic,
                    subscription_id: message.subscription_id,
                    rawMessage: message,
                }
                break

            case 'unsubscribe':
                entry = {
                    ...baseEntry,
                    event: 'unsubscribe',
                    subscription_id: message.subscription_id,
                    rawMessage: message,
                }
                break

            case 'unsubscribed':
                entry = {
                    ...baseEntry,
                    event: 'unsubscribed',
                    topic: message.topic,
                    subscription_id: message.subscription_id,
                    rawMessage: message,
                }
                break

            case 'message':
                entry = {
                    ...baseEntry,
                    event: 'message',
                    topic: message.topic,
                    subscription_id: message.subscription_id,
                    payload: message.payload,
                    rawMessage: message,
                }
                break

            case 'error':
                entry = {
                    ...baseEntry,
                    event: 'error',
                    description: message.description,
                    code: message.code,
                    rawMessage: message,
                }
                break

            default:
                // This should never happen with proper typing, but fallback for safety
                return
        }

        this.eventLog.update((log) => [entry, ...log].slice(0, 500)) // Keep last 500 events
    }

    private sendMessage(message: any): void {
        if (this.ws?.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(message))
        } else {
            this.errorSubject.next('WebSocket not connected')
        }
    }

    private handleDisconnection(): void {
        this.updateConnectionState('reconnecting')
        this.scheduleReconnect()
    }

    private scheduleReconnect(): void {
        this.clearReconnectTimer()
        const delay = Math.min(
            this.RECONNECT_INTERVAL * Math.pow(2, this.reconnectAttempts),
            this.MAX_RECONNECT_INTERVAL,
        )
        this.reconnectTimer = setTimeout(() => {
            this.reconnectAttempts++
            this.connect()
        }, delay)
    }

    private clearReconnectTimer(): void {
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer)
            this.reconnectTimer = null
        }
    }

    private resubscribeActiveTopics(): void {
        const activeSubscriptions = this.subscriptions().filter((sub) => sub.active)
        activeSubscriptions.forEach((sub) => {
            this.subscribe(sub.topic, sub.params)
        })
    }

    private updateConnectionState(status: ConnectionStatus, error?: string): void {
        this.connectionState.update((state) => ({
            ...state,
            status,
            error,
            reconnectAttempts: this.reconnectAttempts,
            ...(status === 'connected' && { lastConnected: new Date() }),
        }))
    }

    private getNextColor(): string {
        const color = this.TOPIC_COLORS[this.colorIndex]
        this.colorIndex = (this.colorIndex + 1) % this.TOPIC_COLORS.length
        return color
    }

    private isConnected(): boolean {
        return this.ws?.readyState === WebSocket.OPEN
    }

    // Public getters
    isWebSocketConnected(): boolean {
        return this.connectionState().status === 'connected'
    }

    getSubscriptionById(id: number): Subscription | undefined {
        return this.subscriptions().find((sub) => sub.id === id)
    }

    clearEventLog(): void {
        this.eventLog.set([])
    }
}
