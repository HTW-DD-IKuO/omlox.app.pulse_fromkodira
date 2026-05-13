import { Component, computed, effect } from '@angular/core';
import { IonHeader, IonToolbar, IonTitle, IonContent, IonButton, IonIcon, IonCard, IonCardHeader, IonCardTitle, IonCardContent, IonItem, IonLabel, IonText } from '@ionic/angular/standalone';
import { AlertController } from '@ionic/angular';
import { LocationTrackingService, ConfigService, HeaderService } from '../../services';
import { addIcons } from 'ionicons';
import { play, pause, warning, location, checkmarkCircle, alertCircle, add, remove } from 'ionicons/icons';

@Component({
  selector: 'app-tracking',
  templateUrl: './tracking.page.html',
  styleUrls: ['./tracking.page.scss'],
  standalone: true,
  imports: [IonHeader, IonToolbar, IonTitle, IonContent, IonButton, IonIcon, IonCard, IonCardHeader, IonCardTitle, IonCardContent, IonItem, IonLabel, IonText]
})
export class TrackingPage {
  readonly isTracking = computed(() => this.locationTrackingService.isTracking());
  readonly currentPosition = computed(() => this.locationTrackingService.getCurrentPosition());
  readonly lastUploadTime = computed(() => this.locationTrackingService.lastUploadTime());
  readonly uploadError = computed(() => this.locationTrackingService.getTrackingError());
  readonly isNetworkAvailable = computed(() => this.locationTrackingService.isNetworkAvailable());
  readonly hasLocationPermission = computed(() => this.locationTrackingService.hasLocationPermission());
  readonly uploadInterval = computed(() => this.locationTrackingService.getUploadInterval());
  readonly secondsSinceLastUpload = computed(() => this.locationTrackingService.secondsSinceLastUpload());
  
  // Predefined interval values in seconds
  readonly intervalValues = [1, 5, 10, 30, 60, 300]; // 1s, 5s, 10s, 30s, 1min, 5min
  
  readonly shouldStartWithSettings = computed(() => 
    !this.configService.isConfigured()
  );

  readonly permissionWarning = computed(() => 
    !this.hasLocationPermission() && 'Location permissions required (click to grant)'
  );

  readonly coordinatesDisplay = computed(() => {
    const pos = this.currentPosition();
    if (!pos) return 'No position available';
    return `${pos.latitude.toFixed(6)} ${pos.longitude.toFixed(6)}`;
  });

  readonly lastUploadDisplay = computed(() => {
    if (!this.lastUploadTime()) return 'Never';
    return this.locationTrackingService.formatLastUploadTime();
  });

  constructor(
    private locationTrackingService: LocationTrackingService,
    private configService: ConfigService,
    private alertController: AlertController,
    public headerService: HeaderService
  ) {
    addIcons({ play, pause, warning, location, checkmarkCircle, alertCircle, add, remove });

    // Auto-open settings if not configured
    effect(() => {
      if (this.shouldStartWithSettings()) {
        // Will be handled by parent router
      }
    });
  }

  async toggleTracking(): Promise<void> {
    if (this.isTracking()) {
      await this.stopTracking();
    } else {
      await this.startTracking();
    }
  }

  private async startTracking(): Promise<void> {
    try {
      const success = await this.locationTrackingService.startTracking();
      if (!success) {
        const error = this.locationTrackingService.getTrackingError();
        await this.showError('Failed to Start Tracking', error || 'Unknown error occurred');
      }
    } catch (error) {
      await this.showError('Error', `Failed to start tracking: ${error}`);
    }
  }

  private async stopTracking(): Promise<void> {
    try {
      await this.locationTrackingService.stopTracking();
    } catch (error) {
      await this.showError('Error', `Failed to stop tracking: ${error}`);
    }
  }

  async requestLocationPermission(): Promise<void> {
    const granted = await this.locationTrackingService.requestLocationPermission();
    if (!granted) {
      await this.showError(
        'Permission Denied', 
        'Location permissions are required for GPS tracking. Please enable them in device settings.'
      );
    }
  }

  formatInterval(): string {
    const interval = this.uploadInterval();
    if (interval < 60) {
      return `${interval} ${interval === 1 ? 'second' : 'seconds'}`;
    } else {
      const minutes = interval / 60;
      return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
    }
  }

  private getCurrentIntervalIndex(): number {
    const currentInterval = this.uploadInterval();
    const exactIndex = this.intervalValues.indexOf(currentInterval);
    
    // If current value is one of our predefined values, return its index
    if (exactIndex !== -1) {
      return exactIndex;
    }
    
    // Find the closest predefined value and return its index
    let closestIndex = 0;
    let smallestDiff = Math.abs(this.intervalValues[0] - currentInterval);
    
    for (let i = 1; i < this.intervalValues.length; i++) {
      const diff = Math.abs(this.intervalValues[i] - currentInterval);
      if (diff < smallestDiff) {
        smallestDiff = diff;
        closestIndex = i;
      }
    }
    
    return closestIndex;
  }

  canDecreaseInterval(): boolean {
    return this.getCurrentIntervalIndex() > 0;
  }

  canIncreaseInterval(): boolean {
    return this.getCurrentIntervalIndex() < this.intervalValues.length - 1;
  }

  decreaseInterval(): void {
    const currentIndex = this.getCurrentIntervalIndex();
    if (currentIndex > 0) {
      this.locationTrackingService.updateUploadInterval(this.intervalValues[currentIndex - 1]);
    }
  }

  increaseInterval(): void {
    const currentIndex = this.getCurrentIntervalIndex();
    if (currentIndex < this.intervalValues.length - 1) {
      this.locationTrackingService.updateUploadInterval(this.intervalValues[currentIndex + 1]);
    }
  }

  clearError(): void {
    this.locationTrackingService.clearError();
  }

  private async showError(header: string, message: string): Promise<void> {
    const alert = await this.alertController.create({
      header,
      message,
      buttons: ['OK']
    });
    await alert.present();
  }
}