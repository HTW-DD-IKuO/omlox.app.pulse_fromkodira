export interface Position {
    latitude: number
    longitude: number
    accuracy?: number
    speed?: number
    heading?: number
    timestamp: number
}

export interface OmloxLocation {
    trackableId: string
    position: Position
    timestamp: string
}

export interface TrackingStatus {
    isTracking: boolean
    lastPosition?: Position
    lastSentAt?: Date
    error?: string
}
