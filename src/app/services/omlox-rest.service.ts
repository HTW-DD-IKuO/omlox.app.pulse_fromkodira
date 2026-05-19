import { Injectable, signal } from '@angular/core';
import { Observable, throwError, of } from 'rxjs';
import { catchError, switchMap, tap } from 'rxjs/operators';
import { Position } from '../models';
import { ConfigService } from './config.service';
import { AuthService } from './auth.service';
import { 
  OmloxProvidersService, 
  LocationProvider,
  Location
} from '@kodira/omlox-client-typescript-angular';

// Re-export types from the OMLOX client library
export { LocationProvider as OmloxProvider, Location as OmloxLocation } from '@kodira/omlox-client-typescript-angular';

@Injectable({
  providedIn: 'root'
})
export class OmloxRestService {
  
  // Signals for reactive state
  readonly lastUploadTime = signal<Date | null>(null);
  readonly uploadError = signal<string | null>(null);
  readonly isUploading = signal(false);

  constructor(
    private configService: ConfigService,
    private authService: AuthService,
    private providersService: OmloxProvidersService
  ) {
    // Services are configured through the module
    // We just need to handle authentication
  }

  private withAuthentication<T>(operation: () => Observable<T>): Observable<T> {
    return this.authService.getToken().pipe(
      tap(token => {
        // Set the bearer token for the providers service
        this.providersService.setBearerToken(token);
      }),
      switchMap(() => operation()),
      catchError(error => {
        console.error('OMLOX API error:', error);
        return throwError(() => error);
      })
    );
  }

  // URL handling is now managed by the OMLOX client library

  // Check if location provider exists
  checkLocationProvider(locationProviderId: string): Observable<LocationProvider | null> {
    return this.withAuthentication(() => 
      this.providersService.getProvider(locationProviderId).pipe(
        catchError(error => {
          if (error.status === 404) {
            return of(null); // Location provider doesn't exist
          }
          return throwError(() => error);
        })
      )
    );
  }

  // Send location update directly to location provider
  sendLocationUpdate(position: Position): Observable<any> {
    return new Observable(observer => {
      this.isUploading.set(true);
      this.uploadError.set(null);

      const locationProviderId = this.configService.getLocationProviderId();
      if (!locationProviderId) {
        this.handleUploadError('Location Provider ID not configured');
        observer.error(new Error('Location Provider ID not configured'));
        return;
      }

      // Send location update directly to the location provider
      this.updateProviderLocation(locationProviderId, position).subscribe({
        next: (result) => {
          this.lastUploadTime.set(new Date());
          this.isUploading.set(false);
          observer.next(result);
          observer.complete();
        },
        error: (error) => {
          this.handleUploadError(error.message);
          observer.error(error);
        }
      });
    });
  }


  private updateProviderLocation(locationProviderId: string, position: Position): Observable<void> {
    const locationUpdate: Location = {
      position: {
        type: 'Point',
        coordinates: [position.longitude, position.latitude]
      },
      source: locationProviderId,
      provider_type: 'gps',
      provider_id: locationProviderId,
      timestamp_generated: new Date(position.timestamp).toISOString(),
      timestamp_sent: new Date().toISOString(),
      crs: 'EPSG:4326',
      accuracy: position.accuracy,
      speed: position.speed || undefined,
      course: position.heading || undefined
    };

    return this.withAuthentication(() => 
      this.providersService.updateProviderLocation(locationProviderId, locationUpdate)
    );
  }

  private handleUploadError(error: string): void {
    this.uploadError.set(error);
    this.isUploading.set(false);
  }

  // Error handling is now managed by the OMLOX client library

  // Public getters

  hasUploadError(): boolean {
    return this.uploadError() !== null;
  }

  getUploadError(): string | null {
    return this.uploadError();
  }

  clearUploadError(): void {
    this.uploadError.set(null);
  }
}