import { Injectable, signal, effect } from '@angular/core'
import { Observable, throwError, of } from 'rxjs'
import { catchError, switchMap, tap, map } from 'rxjs/operators'
import { Position } from '../models'
import { ConfigService } from './config.service'
import { AuthService } from './auth.service'
import { OmloxProvidersService, OmloxTrackablesService, LocationProvider, Location, Trackable, TrackableType } from '@kodira/omlox-client-typescript-angular'

// Re-export types from the OMLOX client library
export {
  LocationProvider as OmloxProvider,
  Location as OmloxLocation,
  Trackable as OmloxTrackable,
} from '@kodira/omlox-client-typescript-angular'

@Injectable({
  providedIn: 'root',
})
export class OmloxRestService {
  // Signals for reactive state
  readonly lastUploadTime = signal<Date | null>(null)
  readonly uploadError = signal<string | null>(null)
  readonly isUploading = signal(false)

  constructor(
    private configService: ConfigService,
    private authService: AuthService,
    private providersService: OmloxProvidersService,
    private trackablesService: OmloxTrackablesService,
  ) {
    // Services are configured through the module
    // We just need to handle authentication
    
    // Listen for config changes and update base URL
    effect(() => {
      const config = this.configService.config()
      if (config?.hubBaseUrl) {
        this.updateBaseUrl(config.hubBaseUrl)
      }
    })
  }

  private withAuthentication<T>(operation: () => Observable<T>): Observable<T> {
    return this.authService.getToken().pipe(
      tap((token) => {
        // Set the bearer token for both services
        this.providersService.setBearerToken(token)
        this.trackablesService.setBearerToken(token)
      }),
      switchMap(() => operation())
    )
  }

  // URL handling is now managed by the OMLOX client library
  
  private updateBaseUrl(newBaseUrl: string): void {
    // Update base URL for both OMLOX services
    // Access the protected baseUrl property via any casting since there's no public setter
    (this.providersService as any).baseUrl = newBaseUrl;
    (this.trackablesService as any).baseUrl = newBaseUrl;
    console.log(`Updated OMLOX base URL to: ${newBaseUrl}`);
  }

  // Check if location provider exists
  checkLocationProvider(providerId: string): Observable<LocationProvider | null> {
    return this.withAuthentication(() =>
      this.providersService.getProvider(providerId).pipe(
        catchError((error) => {
          if (error.status === 404) {
            return of(null) // Location provider doesn't exist
          }
          return throwError(() => error)
        }),
      ),
    )
  }

  // Send location update directly to location provider
  sendLocationUpdate(position: Position): Observable<any> {
    return new Observable((observer) => {
      this.isUploading.set(true)
      this.uploadError.set(null)

      const providerId = this.configService.getProviderId()
      if (!providerId) {
        this.handleUploadError('Provider ID not configured')
        observer.error(new Error('Provider ID not configured'))
        return
      }

      // Send location update directly to the location provider
      this.updateProviderLocation(providerId, position).subscribe({
        next: (result) => {
          this.lastUploadTime.set(new Date())
          this.isUploading.set(false)
          observer.next(result)
          observer.complete()
        },
        error: (error) => {
          this.handleUploadError(error.message)
          observer.error(error)
        },
      })
    })
  }

  private updateProviderLocation(providerId: string, position: Position): Observable<void> {
    const locationUpdate: Location = {
      position: {
        type: 'Point',
        coordinates: [position.longitude, position.latitude],
      },
      source: providerId,
      provider_type: 'virtual',
      provider_id: providerId,
      timestamp_generated: new Date(position.timestamp).toISOString(),
      timestamp_sent: new Date().toISOString(),
      crs: 'EPSG:4326',
      accuracy: position.accuracy,
      speed: position.speed || undefined,
      course: position.heading || undefined,
    }

    return this.withAuthentication(() =>
      this.providersService.updateProviderLocation(providerId, locationUpdate),
    )
  }

  private handleUploadError(error: string): void {
    this.uploadError.set(error)
    this.isUploading.set(false)
  }

  // Error handling is now managed by the OMLOX client library

  // Public getters

  hasUploadError(): boolean {
    return this.uploadError() !== null
  }

  getUploadError(): string | null {
    return this.uploadError()
  }

  clearUploadError(): void {
    this.uploadError.set(null)
  }

  // Location Provider Management

  getLocationProvider(providerId: string): Observable<LocationProvider | null> {
    return this.withAuthentication(() =>
      this.providersService.getProvider(providerId).pipe(
        catchError((error) => {
          console.log(`Error getting provider ${providerId}:`, error)
          console.log(`Error status:`, error?.status)
          console.log(`Error message:`, error?.message)
          
          // Check for 404 status in HttpErrorResponse
          if (error?.status === 404 || error?.message?.includes('404') || error?.message?.includes('Not found')) {
            console.log(`Provider ${providerId} not found (404), returning null`)
            return of(null)
          }
          console.error(`Unexpected error getting provider ${providerId}:`, error)
          return throwError(() => error)
        }),
      ),
    )
  }

  createLocationProvider(provider: LocationProvider): Observable<LocationProvider> {
    console.log('Creating location provider:', provider)
    return this.withAuthentication(() =>
      this.providersService.createProvider(provider).pipe(
        tap((createdProvider) => {
          console.log('Location provider created successfully:', createdProvider)
        }),
        catchError((error) => {
          console.error('Failed to create location provider:', error)
          return throwError(() => error)
        })
      )
    )
  }

  updateLocationProvider(providerId: string, provider: LocationProvider): Observable<LocationProvider> {
    return this.withAuthentication(() =>
      this.providersService.updateProvider(providerId, provider)
    )
  }

  deleteLocationProvider(providerId: string): Observable<void> {
    return this.withAuthentication(() =>
      this.providersService.deleteProvider(providerId)
    )
  }

  // Trackable Management

  getTrackable(trackableId: string): Observable<Trackable | null> {
    return this.withAuthentication(() =>
      this.trackablesService.getTrackable(trackableId).pipe(
        catchError((error) => {
          console.log(`Error getting trackable ${trackableId}:`, error)
          console.log(`Error status:`, error?.status)
          console.log(`Error message:`, error?.message)
          
          // Check for 404 status in HttpErrorResponse
          if (error?.status === 404 || error?.message?.includes('404') || error?.message?.includes('Not found')) {
            console.log(`Trackable ${trackableId} not found (404), returning null`)
            return of(null)
          }
          console.error(`Unexpected error getting trackable ${trackableId}:`, error)
          return throwError(() => error)
        }),
      ),
    )
  }

  createTrackable(trackable: Trackable): Observable<Trackable> {
    console.log('Creating trackable:', trackable)
    return this.withAuthentication(() =>
      this.trackablesService.createTrackable(trackable).pipe(
        switchMap((createdTrackable) => {
          console.log('Trackable creation response:', createdTrackable)
          
          // WORKAROUND: The Coriva hub sends no response body when creating trackables,
          // causing the client library to return null even though creation was successful.
          // This is a hub implementation issue where the hub doesn't send a response body.
          // Since we provide our own UUID, we can return the original trackable object with the ID.
          if (!createdTrackable && trackable.id) {
            console.log('Hub returned no response body (null), using provided trackable with pre-generated ID')
            return of(trackable)
          }
          
          return of(createdTrackable)
        }),
        catchError((error) => {
          console.error('Failed to create trackable:', error)
          return throwError(() => error)
        })
      )
    )
  }

  updateTrackable(trackableId: string, trackable: Trackable): Observable<Trackable> {
    return this.withAuthentication(() =>
      this.trackablesService.updateTrackable(trackableId, trackable)
    )
  }

  deleteTrackable(trackableId: string): Observable<void> {
    return this.withAuthentication(() =>
      this.trackablesService.deleteTrackable(trackableId)
    )
  }

  // Provider-Trackable Association

  assignLocationProviderToTrackable(trackableId: string, providerId: string): Observable<void> {
    return this.withAuthentication(() =>
      this.trackablesService.assignLocationProvider(trackableId, providerId)
    )
  }

  unassignLocationProviderFromTrackable(trackableId: string, providerId: string): Observable<void> {
    return this.withAuthentication(() =>
      this.trackablesService.unassignLocationProvider(trackableId, providerId)
    )
  }

  // Enhanced Provider/Trackable Management Methods

  ensureLocationProviderExists(providerId: string, providerName: string): Observable<LocationProvider> {
    console.log(`Checking if location provider exists: ${providerId}`)
    return this.getLocationProvider(providerId).pipe(
      switchMap((existingProvider) => {
        if (existingProvider) {
          console.log('Location provider found, checking if update needed')
          // Check if name needs updating
          if (existingProvider.name !== providerName) {
            console.log(`Updating provider name from "${existingProvider.name}" to "${providerName}"`)
            return this.updateLocationProvider(providerId, {
              ...existingProvider,
              name: providerName
            })
          }
          console.log('Location provider exists and name matches')
          return of(existingProvider)
        } else {
          console.log(`Location provider not found, creating new provider with ID: ${providerId}`)
          // Create new provider
          const newProvider: LocationProvider = {
            id: providerId,
            type: 'virtual',
            name: providerName
          }
          return this.createLocationProvider(newProvider)
        }
      })
    )
  }

  ensureTrackableExists(trackableName: string, providerId: string, trackableId: string): Observable<Trackable> {
    console.log(`Ensuring trackable exists: ${trackableName}, provider: ${providerId}, trackableId: ${trackableId}`)
    console.log(`Checking existing trackable: ${trackableId}`)
    return this.getTrackable(trackableId).pipe(
      switchMap((existingTrackable) => {
        if (existingTrackable) {
          console.log('Existing trackable found, checking if update needed')
          // Check if name needs updating or provider assignment
          const needsUpdate = existingTrackable.name !== trackableName
          const hasProvider = existingTrackable.location_providers?.includes(providerId)
          
          if (needsUpdate || !hasProvider) {
            console.log('Updating existing trackable')
            const updatedTrackable: Trackable = {
              ...existingTrackable,
              name: trackableName,
              location_providers: hasProvider 
                ? existingTrackable.location_providers 
                : [...(existingTrackable.location_providers || []), providerId]
            }
            return this.updateTrackable(trackableId, updatedTrackable)
          }
          console.log('Existing trackable is up to date')
          return of(existingTrackable)
        } else {
          console.log('Existing trackable not found, creating new one with pre-generated ID')
          return this.createNewTrackable(trackableName, providerId, trackableId)
        }
      })
    )
  }

  private createNewTrackable(trackableName: string, providerId: string, trackableId: string): Observable<Trackable> {
    console.log(`Creating new trackable: ${trackableName} with provider: ${providerId} and ID: ${trackableId}`)
    const newTrackable: Partial<Trackable> = {
      id: trackableId,
      type: TrackableType.VIRTUAL,
      name: trackableName,
      location_providers: [providerId]
    }
    console.log('New trackable object:', newTrackable)
    return this.createTrackable(newTrackable as Trackable)
  }
}
