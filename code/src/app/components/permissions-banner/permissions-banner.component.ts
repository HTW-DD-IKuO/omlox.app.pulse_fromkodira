import { Component, computed } from '@angular/core'
import {
    IonCard,
    IonCardContent,
    IonText,
    IonButton,
    IonIcon,
    IonSpinner,
    ToastController,
} from '@ionic/angular/standalone'
import { LocationService } from '../../services/location.service'
import { addIcons } from 'ionicons'
import { locationOutline, checkmarkCircle, closeCircle } from 'ionicons/icons'

@Component({
    selector: 'app-permissions-banner',
    template: `
        @if (shouldShowBanner()) {
            <ion-card color="warning" class="permissions-banner">
                <ion-card-content>
                    <div class="banner-content">
                        <div class="icon-section">
                            <ion-icon name="location-outline" size="large"></ion-icon>
                        </div>
                        <div class="text-section">
                            <ion-text color="dark">
                                <h3>Location Access Required</h3>
                                <p>
                                    This app needs access to your location to provide accurate position
                                    tracking and location-based features.
                                </p>
                            </ion-text>
                        </div>
                        <div class="action-section">
                            @if (isRequestingPermissions()) {
                                <ion-spinner name="crescent"></ion-spinner>
                            } @else {
                                <ion-button
                                    (click)="requestPermissions()"
                                    color="primary"
                                    fill="solid"
                                    size="small">
                                    Grant Access
                                </ion-button>
                            }
                        </div>
                    </div>

                    @if (
                        locationService.permissionStatus().denied &&
                        !locationService.permissionStatus().canRequest
                    ) {
                        <div class="settings-hint">
                            <ion-text color="medium">
                                <small>
                                    <ion-icon name="close-circle" color="danger"></ion-icon>
                                    Location access was denied. Please enable it in your device settings.
                                </small>
                            </ion-text>
                        </div>
                    }
                </ion-card-content>
            </ion-card>
        }
    `,
    styles: [
        `
            .permissions-banner {
                margin: 16px;
                --ion-card-background: var(--ion-color-warning);
            }

            .banner-content {
                display: flex;
                align-items: center;
                gap: 16px;
            }

            .icon-section {
                flex-shrink: 0;
            }

            .text-section {
                flex-grow: 1;
            }

            .text-section h3 {
                margin: 0 0 8px 0;
                font-weight: 600;
                font-size: 1rem;
            }

            .text-section p {
                margin: 0;
                font-size: 0.875rem;
                opacity: 0.9;
            }

            .action-section {
                flex-shrink: 0;
                display: flex;
                align-items: center;
            }

            .settings-hint {
                margin-top: 12px;
                padding-top: 12px;
                border-top: 1px solid rgba(var(--ion-color-dark-rgb), 0.2);
                display: flex;
                align-items: center;
                gap: 8px;
            }

            .settings-hint small {
                display: flex;
                align-items: center;
                gap: 4px;
                font-size: 0.75rem;
            }

            @media (max-width: 768px) {
                .banner-content {
                    flex-direction: column;
                    text-align: center;
                    gap: 12px;
                }

                .action-section {
                    align-self: stretch;
                }

                .action-section ion-button {
                    width: 100%;
                }
            }
        `,
    ],
    standalone: true,
    imports: [IonCard, IonCardContent, IonText, IonButton, IonIcon, IonSpinner],
})
export class PermissionsBannerComponent {
    private isRequesting = false

    readonly shouldShowBanner = computed(() => {
        const permissionStatus = this.locationService.permissionStatus()

        // Don't show on web platform during development
        if (!this.locationService.isNativePlatform) {
            return false
        }

        // Show if permissions are not granted and not permanently denied
        return !permissionStatus.granted && !permissionStatus.restricted
    })

    constructor(
        public locationService: LocationService,
        private toastController: ToastController,
    ) {
        addIcons({ locationOutline, checkmarkCircle, closeCircle })
    }

    isRequestingPermissions(): boolean {
        return this.isRequesting
    }

    async requestPermissions(): Promise<void> {
        if (this.isRequesting) return

        this.isRequesting = true

        try {
            const result = await this.locationService.requestPermissions()

            if (result.granted) {
                await this.showSuccessToast('Location access granted!')
            } else if (result.denied) {
                await this.showErrorToast('Location access denied. Please enable it in settings.')
            } else {
                await this.showErrorToast('Location permission request failed.')
            }
        } catch (error) {
            console.error('Error requesting location permissions:', error)
            await this.showErrorToast('Failed to request location permissions.')
        } finally {
            this.isRequesting = false
        }
    }

    private async showSuccessToast(message: string): Promise<void> {
        const toast = await this.toastController.create({
            message,
            duration: 3000,
            color: 'success',
            position: 'bottom',
            icon: 'checkmark-circle',
        })
        await toast.present()
    }

    private async showErrorToast(message: string): Promise<void> {
        const toast = await this.toastController.create({
            message,
            duration: 4000,
            color: 'danger',
            position: 'bottom',
            icon: 'close-circle',
        })
        await toast.present()
    }
}
