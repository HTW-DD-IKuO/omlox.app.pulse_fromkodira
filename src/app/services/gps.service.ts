import { Injectable, signal } from '@angular/core';
import { Geolocation, Position as CapacitorPosition } from '@capacitor/geolocation';
import { Position, TrackingStatus } from '../models';
import { ConfigService } from './config.service';
import { PlatformService } from './platform.service';

@Injectable({
  providedIn: 'root'
})
export class GpsService {
  private watchId: string | null = null;
  private intervalId: any;
  private dummyPosition: Position;

  // Signals for reactive state
  readonly trackingStatus = signal<TrackingStatus>({
    isTracking: false
  });

  readonly currentPosition = signal<Position | null>(null);
  readonly permissionStatus = signal<'prompt' | 'granted' | 'denied'>('prompt');

  constructor(
    private configService: ConfigService,
    private platformService: PlatformService
  ) {
    // Initialize dummy position for web development (Berlin coordinates)
    this.dummyPosition = {
      latitude: 52.5200,
      longitude: 13.4050,
      accuracy: 10,
      speed: 0,
      heading: 0,
      timestamp: Date.now()
    };
  }

  async requestPermissions(): Promise<boolean> {
    try {
      if (this.platformService.isWeb()) {
        // For web, simulate permission grant
        this.permissionStatus.set('granted');
        return true;
      }
      
      const permission = await Geolocation.requestPermissions();
      const granted = permission.location === 'granted';
      this.permissionStatus.set(granted ? 'granted' : 'denied');
      return granted;
    } catch (error) {
      console.error('Error requesting location permissions:', error);
      this.permissionStatus.set('denied');
      return false;
    }
  }

  async checkPermissions(): Promise<boolean> {
    try {
      if (this.platformService.isWeb()) {
        // For web, assume granted if previously set
        const current = this.permissionStatus();
        return current === 'granted';
      }
      
      const permission = await Geolocation.checkPermissions();
      const granted = permission.location === 'granted';
      this.permissionStatus.set(granted ? 'granted' : 'denied');
      return granted;
    } catch (error) {
      console.error('Error checking location permissions:', error);
      this.permissionStatus.set('denied');
      return false;
    }
  }

  async getCurrentPosition(): Promise<Position | null> {
    try {
      const hasPermission = await this.checkPermissions();
      if (!hasPermission) {
        throw new Error('Location permissions not granted');
      }

      if (this.platformService.isWeb()) {
        // Return dummy position for web with slight variation
        const position = { 
          ...this.dummyPosition,
          latitude: this.dummyPosition.latitude + (Math.random() - 0.5) * 0.001,
          longitude: this.dummyPosition.longitude + (Math.random() - 0.5) * 0.001,
          timestamp: Date.now()
        };
        this.currentPosition.set(position);
        return position;
      }

      const coordinates = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 30000
      });

      const position = this.convertCapacitorPosition(coordinates);
      this.currentPosition.set(position);
      return position;
    } catch (error) {
      const errorMessage = `Failed to get current position: ${error}`;
      console.error(errorMessage);
      this.updateTrackingStatus({ error: errorMessage });
      return null;
    }
  }

  async startTracking(): Promise<boolean> {
    try {
      const hasPermission = await this.checkPermissions();
      if (!hasPermission) {
        const granted = await this.requestPermissions();
        if (!granted) {
          this.updateTrackingStatus({ 
            error: 'Location permissions required for tracking' 
          });
          return false;
        }
      }

      if (this.trackingStatus().isTracking) {
        return true; // Already tracking
      }

      if (this.platformService.isWeb()) {
        // For web, simulate position updates with timer
        this.intervalId = setInterval(() => {
          const position = { 
            ...this.dummyPosition,
            latitude: this.dummyPosition.latitude + (Math.random() - 0.5) * 0.001,
            longitude: this.dummyPosition.longitude + (Math.random() - 0.5) * 0.001,
            timestamp: Date.now()
          };
          this.currentPosition.set(position);
          this.updateTrackingStatus({ 
            lastPosition: position,
            error: undefined 
          });
        }, 2000); // Update every 2 seconds
      } else {
        // Start position watching for native platforms
        this.watchId = await Geolocation.watchPosition(
          {
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 30000
          },
          (position, err) => {
            if (err) {
              console.error('Position watch error:', err);
              this.updateTrackingStatus({ 
                error: `Position watch error: ${err.message}` 
              });
              return;
            }

            if (position) {
              const convertedPosition = this.convertCapacitorPosition(position);
              this.currentPosition.set(convertedPosition);
              this.updateTrackingStatus({ 
                lastPosition: convertedPosition,
                error: undefined 
              });
            }
          }
        );
      }

      this.updateTrackingStatus({ 
        isTracking: true, 
        error: undefined 
      });

      return true;
    } catch (error) {
      const errorMessage = `Failed to start tracking: ${error}`;
      console.error(errorMessage);
      this.updateTrackingStatus({ error: errorMessage });
      return false;
    }
  }

  async stopTracking(): Promise<void> {
    try {
      if (this.platformService.isWeb()) {
        // Clear web interval
        if (this.intervalId) {
          clearInterval(this.intervalId);
          this.intervalId = null;
        }
      } else {
        // Clear native watch
        if (this.watchId) {
          await Geolocation.clearWatch({ id: this.watchId });
          this.watchId = null;
        }
      }

      this.updateTrackingStatus({ 
        isTracking: false,
        error: undefined 
      });
    } catch (error) {
      console.error('Error stopping tracking:', error);
      this.updateTrackingStatus({ 
        error: `Failed to stop tracking: ${error}` 
      });
    }
  }

  private convertCapacitorPosition(capacitorPosition: CapacitorPosition): Position {
    return {
      latitude: capacitorPosition.coords.latitude,
      longitude: capacitorPosition.coords.longitude,
      accuracy: capacitorPosition.coords.accuracy || undefined,
      speed: capacitorPosition.coords.speed || undefined,
      heading: capacitorPosition.coords.heading || undefined,
      timestamp: capacitorPosition.timestamp
    };
  }

  private updateTrackingStatus(updates: Partial<TrackingStatus>): void {
    this.trackingStatus.update(current => ({
      ...current,
      ...updates
    }));
  }

  // Public getters for reactive access
  isTracking(): boolean {
    return this.trackingStatus().isTracking;
  }

  hasLocationPermission(): boolean {
    return this.permissionStatus() === 'granted';
  }

  getLastPosition(): Position | null {
    return this.trackingStatus().lastPosition || null;
  }

  getTrackingError(): string | undefined {
    return this.trackingStatus().error;
  }
}