import { Injectable, signal } from '@angular/core';
import { HttpClient, HttpHeaders, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError, BehaviorSubject } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { Position, OmloxLocation } from '../models';
import { ConfigService } from './config.service';

export interface OmloxTrackable {
  id: string;
  name?: string;
  providerId: string;
  location?: OmloxLocation;
  lastSeen?: string;
}

export interface OmloxProvider {
  id: string;
  name: string;
  type: string;
}

@Injectable({
  providedIn: 'root'
})
export class OmloxRestService {
  private readonly providerId = `mobile-app-${Date.now()}`;
  
  // Signals for reactive state
  readonly lastUploadTime = signal<Date | null>(null);
  readonly uploadError = signal<string | null>(null);
  readonly isUploading = signal(false);

  constructor(
    private http: HttpClient,
    private configService: ConfigService
  ) {}

  private getHttpOptions(): { headers: HttpHeaders } | null {
    const token = this.configService.getAuthToken();
    const baseUrl = this.configService.getHubBaseUrl();
    
    if (!token || !baseUrl) {
      return null;
    }

    return {
      headers: new HttpHeaders({
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      })
    };
  }

  private getApiUrl(endpoint: string): string | null {
    const baseUrl = this.configService.getHubBaseUrl();
    if (!baseUrl) {
      return null;
    }
    
    // Clean base URL and endpoint
    const cleanBaseUrl = baseUrl.replace(/\/$/, '');
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    
    // If base URL already contains /corivahub/v2, don't add it again
    if (cleanBaseUrl.endsWith('/corivahub/v2')) {
      // Remove /corivahub/v2 from endpoint if base already has it
      const endpointWithoutPrefix = cleanEndpoint.replace(/^\/corivahub\/v2/, '');
      return `${cleanBaseUrl}${endpointWithoutPrefix}`;
    }
    
    return `${cleanBaseUrl}${cleanEndpoint}`;
  }

  // Check if trackable exists
  checkTrackable(trackableId: string): Observable<OmloxTrackable | null> {
    const url = this.getApiUrl(`/corivahub/v2/trackables/${trackableId}`);
    const options = this.getHttpOptions();

    if (!url || !options) {
      return throwError(() => new Error('Configuration incomplete'));
    }

    return this.http.get<OmloxTrackable>(url, options).pipe(
      map(trackable => trackable),
      catchError(error => {
        if (error.status === 404) {
          return [null]; // Trackable doesn't exist
        }
        return this.handleError(error);
      })
    );
  }

  // Create a new trackable
  createTrackable(trackableId: string): Observable<OmloxTrackable> {
    const url = this.getApiUrl('/corivahub/v2/trackables');
    const options = this.getHttpOptions();

    if (!url || !options) {
      return throwError(() => new Error('Configuration incomplete'));
    }

    const trackable: Partial<OmloxTrackable> = {
      id: trackableId,
      name: `Mobile Device ${trackableId}`,
      providerId: this.providerId
    };

    return this.http.post<OmloxTrackable>(url, trackable, options).pipe(
      catchError(this.handleError)
    );
  }

  // Update trackable to use our provider ID
  updateTrackable(trackableId: string): Observable<OmloxTrackable> {
    const url = this.getApiUrl(`/corivahub/v2/trackables/${trackableId}`);
    const options = this.getHttpOptions();

    if (!url || !options) {
      return throwError(() => new Error('Configuration incomplete'));
    }

    const update = {
      providerId: this.providerId
    };

    return this.http.patch<OmloxTrackable>(url, update, options).pipe(
      catchError(this.handleError)
    );
  }

  // Send location update
  sendLocationUpdate(position: Position): Observable<any> {
    return new Observable(observer => {
      this.isUploading.set(true);
      this.uploadError.set(null);

      const trackableId = this.configService.getTrackableId();
      if (!trackableId) {
        this.handleUploadError('Trackable ID not configured');
        observer.error(new Error('Trackable ID not configured'));
        return;
      }

      // First ensure trackable exists and is connected to our provider
      this.ensureTrackable(trackableId).subscribe({
        next: () => {
          // Now send the location update
          this.uploadLocation(trackableId, position).subscribe({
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
        },
        error: (error) => {
          this.handleUploadError(error.message);
          observer.error(error);
        }
      });
    });
  }

  private ensureTrackable(trackableId: string): Observable<OmloxTrackable> {
    return new Observable(observer => {
      this.checkTrackable(trackableId).subscribe({
        next: (trackable) => {
          if (!trackable) {
            // Create new trackable
            this.createTrackable(trackableId).subscribe({
              next: (newTrackable) => {
                observer.next(newTrackable);
                observer.complete();
              },
              error: (error) => observer.error(error)
            });
          } else if (trackable.providerId !== this.providerId) {
            // Update existing trackable to use our provider
            this.updateTrackable(trackableId).subscribe({
              next: (updatedTrackable) => {
                observer.next(updatedTrackable);
                observer.complete();
              },
              error: (error) => observer.error(error)
            });
          } else {
            // Trackable already exists and uses our provider
            observer.next(trackable);
            observer.complete();
          }
        },
        error: (error) => observer.error(error)
      });
    });
  }

  private uploadLocation(trackableId: string, position: Position): Observable<any> {
    const url = this.getApiUrl('/corivahub/v2/locations');
    const options = this.getHttpOptions();

    if (!url || !options) {
      return throwError(() => new Error('Configuration incomplete'));
    }

    const locationUpdate = {
      trackableId,
      timestamp: new Date(position.timestamp).toISOString(),
      position: {
        latitude: position.latitude,
        longitude: position.longitude,
        accuracy: position.accuracy,
        speed: position.speed,
        heading: position.heading
      },
      coordinate_reference_system: 'EPSG:4326'
    };

    return this.http.post(url, locationUpdate, options).pipe(
      catchError(this.handleError)
    );
  }

  private handleUploadError(error: string): void {
    this.uploadError.set(error);
    this.isUploading.set(false);
  }

  private handleError = (error: HttpErrorResponse): Observable<never> => {
    let errorMessage = 'Unknown error occurred';
    
    if (error.error instanceof ErrorEvent) {
      // Client-side error (including CORS)
      errorMessage = error.error.message;
      
      // Check for CORS-specific error
      if (error.error.message.includes('CORS') || error.status === 0) {
        errorMessage = 'CORS Error: This app must run as a native mobile app to connect to the omlox Hub. Web browsers block cross-origin requests for security reasons.';
      }
    } else {
      // Server-side error
      switch (error.status) {
        case 0:
          errorMessage = 'Network Error: Unable to connect to server. Check your URL and network connection, or run as native app to avoid CORS restrictions.';
          break;
        case 401:
          errorMessage = 'Authentication failed. Please check your token.';
          break;
        case 403:
          errorMessage = 'Access forbidden. Please check your permissions.';
          break;
        case 404:
          errorMessage = 'Resource not found. Please verify the Hub Base URL and trackable configuration.';
          break;
        case 500:
          errorMessage = 'Server error. Please try again later.';
          break;
        default:
          errorMessage = `Server returned error code ${error.status}: ${error.message}`;
      }
    }
    
    return throwError(() => new Error(errorMessage));
  };

  // Public getters
  getProviderId(): string {
    return this.providerId;
  }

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