import { Injectable, signal } from '@angular/core'
import { Capacitor } from '@capacitor/core'
import { Geolocation, Position, PermissionStatus } from '@capacitor/geolocation'
import { Observable, BehaviorSubject, interval, of, throwError } from 'rxjs'
import { switchMap, catchError, tap } from 'rxjs/operators'

export interface LocationData {
    latitude: number
    longitude: number
    accuracy: number
    altitude: number | null
    altitudeAccuracy: number | null
    heading: number | null
    speed: number | null
    timestamp: number
}

export interface LocationPermissionStatus {
    granted: boolean
    denied: boolean
    restricted: boolean
    canRequest: boolean
}

export interface LocationServiceConfig {
    enableHighAccuracy: boolean
    timeout: number
    maximumAge: number
    watchPositionInterval: number
}

@Injectable({
    providedIn: 'root',
})
export class LocationService {
    // Reactive state
    readonly currentLocation = signal<LocationData | null>(null)
    readonly permissionStatus = signal<LocationPermissionStatus>({
        granted: false,
        denied: false,
        restricted: false,
        canRequest: true,
    })
    readonly isTracking = signal(false)
    readonly isNativePlatform = Capacitor.isNativePlatform()

    private locationSubject = new BehaviorSubject<LocationData | null>(null)
    private watchId: string | null = null
    private mockLocationInterval: any = null

    // Mock location data for development
    private mockLocations: LocationData[] = [
        {
            latitude: 51.02346804512211,
            longitude: 13.74300704396329,
            accuracy: 5,
            altitude: 120,
            altitudeAccuracy: 10,
            heading: 90,
            speed: 1.5,
            timestamp: Date.now(),
        },
        {
            latitude: 51.02356804512211,
            longitude: 13.74310704396329,
            accuracy: 4,
            altitude: 122,
            altitudeAccuracy: 8,
            heading: 95,
            speed: 2.0,
            timestamp: Date.now(),
        },
        {
            latitude: 51.02366804512211,
            longitude: 13.74320704396329,
            accuracy: 3,
            altitude: 124,
            altitudeAccuracy: 7,
            heading: 100,
            speed: 1.8,
            timestamp: Date.now(),
        },
    ]
    private mockLocationIndex = 0

    readonly config: LocationServiceConfig = {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 30000,
        watchPositionInterval: 5000,
    }

    constructor() {
        this.initializePermissionStatus()
    }

    /**
     * Get current location as Observable
     */
    get location$(): Observable<LocationData | null> {
        return this.locationSubject.asObservable()
    }

    /**
     * Initialize permission status on service creation
     */
    private async initializePermissionStatus(): Promise<void> {
        if (this.isNativePlatform) {
            await this.checkPermissions()
        } else {
            // On web, assume permissions are available
            this.permissionStatus.set({
                granted: true,
                denied: false,
                restricted: false,
                canRequest: true,
            })
        }
    }

    /**
     * Check current location permissions
     */
    async checkPermissions(): Promise<LocationPermissionStatus> {
        try {
            if (!this.isNativePlatform) {
                // Web platform - check if geolocation is available
                if (!navigator.geolocation) {
                    this.permissionStatus.set({
                        granted: false,
                        denied: true,
                        restricted: false,
                        canRequest: false,
                    })
                    return this.permissionStatus()
                }

                // For web, we assume permission is granted unless denied
                this.permissionStatus.set({
                    granted: true,
                    denied: false,
                    restricted: false,
                    canRequest: true,
                })
                return this.permissionStatus()
            }

            const permission: PermissionStatus = await Geolocation.checkPermissions()

            const status: LocationPermissionStatus = {
                granted: permission.location === 'granted',
                denied: permission.location === 'denied',
                restricted: permission.location === 'denied', // Treating denied as restricted for simplicity
                canRequest: permission.location !== 'denied',
            }

            this.permissionStatus.set(status)
            return status
        } catch (error) {
            console.error('Error checking location permissions:', error)
            const defaultStatus: LocationPermissionStatus = {
                granted: false,
                denied: false,
                restricted: false,
                canRequest: true,
            }
            this.permissionStatus.set(defaultStatus)
            return defaultStatus
        }
    }

    /**
     * Request location permissions
     */
    async requestPermissions(): Promise<LocationPermissionStatus> {
        try {
            if (!this.isNativePlatform) {
                // For web, try to get current position to trigger permission dialog
                return new Promise((resolve) => {
                    navigator.geolocation.getCurrentPosition(
                        () => {
                            const status = {
                                granted: true,
                                denied: false,
                                restricted: false,
                                canRequest: true,
                            }
                            this.permissionStatus.set(status)
                            resolve(status)
                        },
                        (error) => {
                            const status = {
                                granted: false,
                                denied: error.code === error.PERMISSION_DENIED,
                                restricted: false,
                                canRequest: error.code !== error.PERMISSION_DENIED,
                            }
                            this.permissionStatus.set(status)
                            resolve(status)
                        },
                    )
                })
            }

            const permission: PermissionStatus = await Geolocation.requestPermissions()

            const status: LocationPermissionStatus = {
                granted: permission.location === 'granted',
                denied: permission.location === 'denied',
                restricted: permission.location === 'denied',
                canRequest: false, // After requesting, we can't request again immediately
            }

            this.permissionStatus.set(status)
            return status
        } catch (error) {
            console.error('Error requesting location permissions:', error)
            const errorStatus: LocationPermissionStatus = {
                granted: false,
                denied: true,
                restricted: true,
                canRequest: false,
            }
            this.permissionStatus.set(errorStatus)
            return errorStatus
        }
    }

    /**
     * Get current location once
     */
    async getCurrentLocation(): Promise<LocationData> {
        if (!this.isNativePlatform) {
            return this.getMockLocation()
        }

        const permissionStatus = await this.checkPermissions()
        if (!permissionStatus.granted) {
            throw new Error('Location permission not granted')
        }

        try {
            const position: Position = await Geolocation.getCurrentPosition({
                enableHighAccuracy: this.config.enableHighAccuracy,
                timeout: this.config.timeout,
                maximumAge: this.config.maximumAge,
            })

            const locationData = this.convertPositionToLocationData(position)
            this.currentLocation.set(locationData)
            this.locationSubject.next(locationData)
            return locationData
        } catch (error) {
            console.error('Error getting current location:', error)
            throw new Error(`Failed to get current location: ${error}`)
        }
    }

    /**
     * Start watching location changes
     */
    async startLocationTracking(): Promise<void> {
        if (this.isTracking()) {
            return // Already tracking
        }

        if (!this.isNativePlatform) {
            this.startMockLocationTracking()
            return
        }

        const permissionStatus = await this.checkPermissions()
        if (!permissionStatus.granted) {
            throw new Error('Location permission not granted')
        }

        try {
            this.watchId = await Geolocation.watchPosition(
                {
                    enableHighAccuracy: this.config.enableHighAccuracy,
                    timeout: this.config.timeout,
                    maximumAge: this.config.maximumAge,
                },
                (position: Position | null, error?: any) => {
                    if (error) {
                        console.error('Location watch error:', error)
                        return
                    }

                    if (position) {
                        const locationData = this.convertPositionToLocationData(position)
                        this.currentLocation.set(locationData)
                        this.locationSubject.next(locationData)
                    }
                },
            )

            this.isTracking.set(true)
            console.log('Location tracking started with watch ID:', this.watchId)
        } catch (error) {
            console.error('Error starting location tracking:', error)
            throw new Error(`Failed to start location tracking: ${error}`)
        }
    }

    /**
     * Stop watching location changes
     */
    async stopLocationTracking(): Promise<void> {
        if (!this.isTracking()) {
            return // Not tracking
        }

        if (!this.isNativePlatform) {
            this.stopMockLocationTracking()
            return
        }

        if (this.watchId) {
            try {
                await Geolocation.clearWatch({ id: this.watchId })
                this.watchId = null
                this.isTracking.set(false)
                console.log('Location tracking stopped')
            } catch (error) {
                console.error('Error stopping location tracking:', error)
            }
        }
    }

    /**
     * Convert Capacitor Position to LocationData
     */
    private convertPositionToLocationData(position: Position): LocationData {
        return {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            altitude: position.coords.altitude,
            altitudeAccuracy: position.coords.altitudeAccuracy ?? null,
            heading: position.coords.heading,
            speed: position.coords.speed,
            timestamp: position.timestamp,
        }
    }

    /**
     * Get mock location for development/web platform
     */
    private getMockLocation(): LocationData {
        const mockLocation = { ...this.mockLocations[this.mockLocationIndex] }
        mockLocation.timestamp = Date.now()

        // Add some randomness to simulate real GPS movement
        mockLocation.latitude += (Math.random() - 0.5) * 0.0001
        mockLocation.longitude += (Math.random() - 0.5) * 0.0001
        mockLocation.accuracy = 3 + Math.random() * 5

        this.mockLocationIndex = (this.mockLocationIndex + 1) % this.mockLocations.length
        return mockLocation
    }

    /**
     * Start mock location tracking for development
     */
    private startMockLocationTracking(): void {
        if (this.mockLocationInterval) {
            return // Already running
        }

        this.isTracking.set(true)

        // Initial location
        const initialLocation = this.getMockLocation()
        this.currentLocation.set(initialLocation)
        this.locationSubject.next(initialLocation)

        // Continue updating location
        this.mockLocationInterval = setInterval(() => {
            const mockLocation = this.getMockLocation()
            this.currentLocation.set(mockLocation)
            this.locationSubject.next(mockLocation)
        }, this.config.watchPositionInterval)

        console.log('Mock location tracking started')
    }

    /**
     * Stop mock location tracking
     */
    private stopMockLocationTracking(): void {
        if (this.mockLocationInterval) {
            clearInterval(this.mockLocationInterval)
            this.mockLocationInterval = null
            this.isTracking.set(false)
            console.log('Mock location tracking stopped')
        }
    }

    /**
     * Check if location services are available
     */
    isLocationAvailable(): boolean {
        if (this.isNativePlatform) {
            return true // Capacitor handles availability
        }
        return !!navigator.geolocation
    }

    /**
     * Get platform-specific location provider information
     */
    getLocationProvider(): string {
        if (this.isNativePlatform) {
            return Capacitor.getPlatform() === 'ios' ? 'iOS GPS' : 'Android GPS'
        }
        return 'Web Geolocation API (Mock)'
    }
}
