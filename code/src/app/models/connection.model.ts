export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting' | 'error'

export interface ConnectionState {
    status: ConnectionStatus
    error?: string
    lastConnected?: Date
    reconnectAttempts: number
}

export interface NetworkStatus {
    connected: boolean
    connectionType: string
}
