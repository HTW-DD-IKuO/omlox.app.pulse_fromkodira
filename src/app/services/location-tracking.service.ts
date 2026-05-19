import { Injectable, signal, effect } from '@angular/core';
import { interval, Subscription, Observable } from 'rxjs';
import { filter, switchMap } from 'rxjs/operators';
import { Position } from '../models';
import { GpsService } from './gps.service';
import { OmloxRestService } from './omlox-rest.service';
import { ConfigService } from './config.service';
import { NetworkService } from './network.service';

@Injectable({
  providedIn: 'root'
})
export class LocationTrackingService {
  private uploadSubscription: Subscription | null = null;

  // Signals for reactive state
  readonly isTracking = signal(false);
  readonly lastUploadTime = signal<Date | null>(null);
  readonly uploadError = signal<string | null>(null);
  readonly secondsSinceLastUpload = signal<number>(0);
  private readonly uploadInterval = signal<number>(5); // Default 5 seconds

  constructor(
    private gpsService: GpsService,
    private omloxRestService: OmloxRestService,
    private configService: ConfigService,
    private networkService: NetworkService
  ) {
    // Update seconds since last upload every second
    interval(1000).subscribe(() => {
      const lastUpload = this.lastUploadTime();
      if (lastUpload && this.isTracking()) {
        const seconds = Math.floor((Date.now() - lastUpload.getTime()) / 1000);
        this.secondsSinceLastUpload.set(seconds);
      }
    });

    // React to REST service upload updates
    effect(() => {
      const lastUpload = this.omloxRestService.lastUploadTime();
      if (lastUpload) {
        this.lastUploadTime.set(lastUpload);
      }
    });

    effect(() => {
      const error = this.omloxRestService.uploadError();
      this.uploadError.set(error);
    });
  }

  async startTracking(): Promise<boolean> {
    if (this.isTracking()) {
      return true; // Already tracking
    }

    // Check if configuration is complete
    if (!this.configService.isConfigured()) {
      this.uploadError.set('Configuration incomplete. Please check settings.');
      return false;
    }

    // Start GPS tracking
    const gpsStarted = await this.gpsService.startTracking();
    if (!gpsStarted) {
      this.uploadError.set('Failed to start GPS tracking');
      return false;
    }

    this.isTracking.set(true);
    this.startPeriodicUploads();
    this.clearError();

    return true;
  }

  async stopTracking(): Promise<void> {
    if (!this.isTracking()) {
      return;
    }

    this.stopPeriodicUploads();
    await this.gpsService.stopTracking();
    this.isTracking.set(false);
    this.secondsSinceLastUpload.set(0);
  }

  private startPeriodicUploads(): void {
    const intervalSeconds = this.uploadInterval();
    
    this.uploadSubscription = interval(intervalSeconds * 1000).pipe(
      filter(() => this.isTracking() && this.networkService.isOnline()),
      switchMap(() => this.uploadCurrentPosition())
    ).subscribe({
      error: (error) => {
        console.error('Upload error:', error);
        this.uploadError.set(error.message || 'Upload failed');
      }
    });

    // Try to upload immediately when starting, but don't show errors if position not available yet
    this.uploadCurrentPosition().subscribe({
      next: () => {
        console.log('Initial upload successful');
      },
      error: (error) => {
        // Don't set upload error for initial upload failures - GPS might just need time to get a fix
        console.log('Initial upload skipped:', error.message);
      }
    });
  }

  private stopPeriodicUploads(): void {
    if (this.uploadSubscription) {
      this.uploadSubscription.unsubscribe();
      this.uploadSubscription = null;
    }
  }

  private uploadCurrentPosition(): Observable<void> {
    return new Observable<void>((observer) => {
      const currentPosition = this.gpsService.currentPosition();
      
      if (!currentPosition) {
        observer.error(new Error('No current position available'));
        return;
      }

      if (!this.networkService.isOnline()) {
        observer.error(new Error('No network connection'));
        return;
      }

      this.omloxRestService.sendLocationUpdate(currentPosition).subscribe({
        next: () => {
          this.clearError();
          observer.next();
          observer.complete();
        },
        error: (error: any) => {
          observer.error(error);
        }
      });
    });
  }

  updateUploadInterval(seconds: number): void {
    this.uploadInterval.set(seconds);
    
    // Restart periodic uploads with new interval if currently tracking
    if (this.isTracking()) {
      this.stopPeriodicUploads();
      this.startPeriodicUploads();
    }
  }

  getCurrentPosition(): Position | null {
    return this.gpsService.currentPosition();
  }

  hasLocationPermission(): boolean {
    return this.gpsService.hasLocationPermission();
  }

  async requestLocationPermission(): Promise<boolean> {
    return await this.gpsService.requestPermissions();
  }

  getTrackingError(): string | null {
    return this.uploadError() || this.gpsService.getTrackingError() || null;
  }

  clearError(): void {
    this.uploadError.set(null);
    this.omloxRestService.clearUploadError();
  }

  isNetworkAvailable(): boolean {
    return this.networkService.isOnline();
  }

  getUploadInterval(): number {
    return this.uploadInterval();
  }

  formatLastUploadTime(): string {
    const seconds = this.secondsSinceLastUpload();
    if (seconds < 60) {
      return `${seconds} second${seconds !== 1 ? 's' : ''} ago`;
    }
    const minutes = Math.floor(seconds / 60);
    return `${minutes} minute${minutes !== 1 ? 's' : ''} ago`;
  }
}