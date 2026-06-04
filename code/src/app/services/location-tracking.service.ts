import { Injectable, signal, effect } from '@angular/core'
import { interval, Subscription, Observable, firstValueFrom } from 'rxjs'
import { filter, switchMap } from 'rxjs/operators'
import { Position } from '../models'
import { LocationService, LocationData } from './location.service'
import { OmloxRestService } from './omlox-rest.service'
import { ConfigService } from './config.service'
import { NetworkService } from './network.service'

@Injectable({
    providedIn: 'root',
})
export class LocationTrackingService {
    private uploadSubscription: Subscription | null = null

    // Signals for reactive state
    readonly isTracking = signal(false)
    readonly lastUploadTime = signal<Date | null>(null)
    readonly uploadError = signal<string | null>(null)
    readonly secondsSinceLastUpload = signal<number>(0)
    private readonly uploadInterval = signal<number>(5) // Default 5 seconds

    constructor(
        private locationService: LocationService,
        private omloxRestService: OmloxRestService,
        private configService: ConfigService,
        private networkService: NetworkService,
    ) {
        // Update seconds since last upload every second
        interval(1000).subscribe(() => {
            const lastUpload = this.lastUploadTime()
            if (lastUpload && this.isTracking()) {
                const seconds = Math.floor((Date.now() - lastUpload.getTime()) / 1000)
                this.secondsSinceLastUpload.set(seconds)
            }
        })

        // React to REST service upload updates
        effect(() => {
            const lastUpload = this.omloxRestService.lastUploadTime()
            if (lastUpload) {
                this.lastUploadTime.set(lastUpload)
            }
        })

        effect(() => {
            const error = this.omloxRestService.uploadError()
            this.uploadError.set(error)
        })
    }

    async startTracking(): Promise<boolean> {
        if (this.isTracking()) {
            return true // Already tracking
        }

        // Check if configuration is complete
        if (!this.configService.isConfigured()) {
            this.uploadError.set('Configuration incomplete. Please check settings.')
            return false
        }

        // Ensure provider and trackable exist before starting
        try {
            await this.ensureProviderAndTrackableExist()
        } catch (error) {
            this.uploadError.set(`Failed to setup provider/trackable: ${error}`)
            return false
        }

        // Start location tracking
        try {
            await this.locationService.startLocationTracking()
        } catch (error) {
            this.uploadError.set(`Failed to start location tracking: ${error}`)
            return false
        }

        this.isTracking.set(true)
        this.startPeriodicUploads()
        this.clearError()

        return true
    }

    async stopTracking(): Promise<void> {
        if (!this.isTracking()) {
            return
        }

        this.stopPeriodicUploads()
        await this.locationService.stopLocationTracking()
        this.isTracking.set(false)
        this.secondsSinceLastUpload.set(0)
    }

    private startPeriodicUploads(): void {
        const intervalSeconds = this.uploadInterval()

        this.uploadSubscription = interval(intervalSeconds * 1000)
            .pipe(
                filter(() => this.isTracking() && this.networkService.isOnline()),
                switchMap(() => this.uploadCurrentPosition()),
            )
            .subscribe({
                error: (error) => {
                    console.error('Upload error:', error)
                    this.uploadError.set(error.message || 'Upload failed')
                },
            })

        // Try to upload immediately when starting, but don't show errors if position not available yet
        this.uploadCurrentPosition().subscribe({
            next: () => {
                console.log('Initial upload successful')
            },
            error: (error) => {
                // Don't set upload error for initial upload failures - GPS might just need time to get a fix
                console.log('Initial upload skipped:', error.message)
            },
        })
    }

    private stopPeriodicUploads(): void {
        if (this.uploadSubscription) {
            this.uploadSubscription.unsubscribe()
            this.uploadSubscription = null
        }
    }

    private uploadCurrentPosition(): Observable<void> {
        return new Observable<void>((observer) => {
            const currentLocation = this.locationService.currentLocation()

            if (!currentLocation) {
                observer.error(new Error('No current position available'))
                return
            }

            if (!this.networkService.isOnline()) {
                observer.error(new Error('No network connection'))
                return
            }

            // Convert LocationData to Position format for API
            const position: Position = this.convertLocationDataToPosition(currentLocation)

            this.omloxRestService.sendLocationUpdate(position).subscribe({
                next: () => {
                    this.clearError()
                    observer.next()
                    observer.complete()
                },
                error: (error: any) => {
                    observer.error(error)
                },
            })
        })
    }

    updateUploadInterval(seconds: number): void {
        this.uploadInterval.set(seconds)

        // Restart periodic uploads with new interval if currently tracking
        if (this.isTracking()) {
            this.stopPeriodicUploads()
            this.startPeriodicUploads()
        }
    }

    getCurrentPosition(): Position | null {
        const location = this.locationService.currentLocation()
        return location ? this.convertLocationDataToPosition(location) : null
    }

    hasLocationPermission(): boolean {
        return this.locationService.permissionStatus().granted
    }

    async requestLocationPermission(): Promise<boolean> {
        const result = await this.locationService.requestPermissions()
        return result.granted
    }

    getTrackingError(): string | null {
        return this.uploadError()
    }

    private convertLocationDataToPosition(location: LocationData): Position {
        return {
            latitude: location.latitude,
            longitude: location.longitude,
            accuracy: location.accuracy,
            speed: location.speed ?? undefined,
            heading: location.heading ?? undefined,
            timestamp: location.timestamp,
        }
    }

    clearError(): void {
        this.uploadError.set(null)
        this.omloxRestService.clearUploadError()
    }

    isNetworkAvailable(): boolean {
        return this.networkService.isOnline()
    }

    getUploadInterval(): number {
        return this.uploadInterval()
    }

    formatLastUploadTime(): string {
        const seconds = this.secondsSinceLastUpload()
        if (seconds < 60) {
            return `${seconds} second${seconds !== 1 ? 's' : ''} ago`
        }
        const minutes = Math.floor(seconds / 60)
        return `${minutes} minute${minutes !== 1 ? 's' : ''} ago`
    }

    private async ensureProviderAndTrackableExist(): Promise<void> {
        const providerId = this.configService.getProviderId()
        const providerName = this.configService.getProviderName()
        const trackableName = this.configService.getTrackableName()
        const trackableId = this.configService.getTrackableId()

        if (!providerId || !providerName || !trackableName || !trackableId) {
            throw new Error(
                'Missing configuration: provider ID, provider name, trackable name, or trackable ID',
            )
        }

        try {
            // Ensure location provider exists
            const provider = await firstValueFrom(
                this.omloxRestService.ensureLocationProviderExists(providerId, providerName),
            )

            // Ensure trackable exists
            const trackable = await firstValueFrom(
                this.omloxRestService.ensureTrackableExists(trackableName, providerId, trackableId),
            )

            if (!trackable) {
                throw new Error('Failed to create or retrieve trackable')
            }
        } catch (error) {
            console.error('Failed to ensure provider/trackable exist:', error)
            throw error
        }
    }
}
