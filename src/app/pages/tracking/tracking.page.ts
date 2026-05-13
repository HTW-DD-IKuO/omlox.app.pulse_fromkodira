import { Component, computed, effect } from '@angular/core';
import { IonHeader, IonToolbar, IonTitle, IonContent, IonButton, IonIcon, IonCard, IonCardHeader, IonCardTitle, IonCardContent, IonItem, IonLabel, IonRange, IonText } from '@ionic/angular/standalone';
import { AlertController, RangeCustomEvent } from '@ionic/angular';
import { LocationTrackingService, ConfigService, HeaderService } from '../../services';
import { addIcons } from 'ionicons';
import { play, pause, warning, location, checkmarkCircle, alertCircle } from 'ionicons/icons';

@Component({
  selector: 'app-tracking',
  templateUrl: './tracking.page.html',
  styleUrls: ['./tracking.page.scss'],
  standalone: true,
  imports: [IonHeader, IonToolbar, IonTitle, IonContent, IonButton, IonIcon, IonCard, IonCardHeader, IonCardTitle, IonCardContent, IonItem, IonLabel, IonRange, IonText]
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
    addIcons({ play, pause, warning, location, checkmarkCircle, alertCircle });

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

  onIntervalChange(event: Event): void {
    const customEvent = event as RangeCustomEvent;
    const value = customEvent.detail.value as number;
    this.locationTrackingService.updateUploadInterval(value);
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