import { Component, signal, computed } from '@angular/core'
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms'
import { Router } from '@angular/router'
import { firstValueFrom } from 'rxjs'
import {
  IonHeader,
  IonToolbar,
  IonContent,
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonCardContent,
  IonItem,
  IonLabel,
  IonInput,
  IonButton,
  IonIcon,
  IonText,
} from '@ionic/angular/standalone'
import { AlertController, ToastController } from '@ionic/angular'
import { ConfigService, HeaderService, AuthService } from '../../services'
import { OmloxConfig } from '../../models'
import { addIcons } from 'ionicons'
import { save, refresh, flask, informationCircle, closeCircleOutline, createOutline } from 'ionicons/icons'

@Component({
  selector: 'app-settings',
  templateUrl: './settings.page.html',
  styleUrls: ['./settings.page.scss'],
  standalone: true,
  imports: [
    IonHeader,
    IonToolbar,
    IonContent,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardContent,
    IonItem,
    IonLabel,
    IonInput,
    IonButton,
    IonIcon,
    IonText,
    ReactiveFormsModule,
  ],
})
export class SettingsPage {
  readonly configForm: FormGroup
  readonly isConfigured = this.configService.isConfigured
  readonly isSaving = signal(false)
  readonly formValid = signal(false)

  readonly providerId = computed(() => this.configService.getProviderId())
  readonly trackableId = computed(() => this.configService.getTrackableId())

  readonly canSave = computed(() => this.formValid() && !this.isSaving())

  constructor(
    private configService: ConfigService,
    private formBuilder: FormBuilder,
    private alertController: AlertController,
    private toastController: ToastController,
    public headerService: HeaderService,
    private authService: AuthService,
    private router: Router,
  ) {
    addIcons({ save, refresh, flask, informationCircle, closeCircleOutline, createOutline })

    this.configForm = this.createForm()
    this.loadCurrentConfig()

    // Subscribe to form validity changes
    this.configForm.statusChanges.subscribe((status) => {
      this.formValid.set(status === 'VALID')
    })

    // Set initial validity
    this.formValid.set(this.configForm.valid)
  }

  private createForm(): FormGroup {
    return this.formBuilder.group({
      hubBaseUrl: ['', [Validators.required, this.urlValidator]],
      websocketUrl: ['', [Validators.required, this.urlValidator]],
      clientId: ['', [Validators.required, Validators.minLength(3)]],
      clientSecret: ['', [Validators.required, Validators.minLength(8)]],
      tokenEndpoint: ['', [Validators.required, this.urlValidator]],
      providerName: ['', [Validators.minLength(3)]],
      trackableName: ['', [Validators.minLength(3)]],
    })
  }

  private loadCurrentConfig(): void {
    const currentConfig = this.configService.config()
    if (currentConfig) {
      this.configForm.patchValue({
        hubBaseUrl: currentConfig.hubBaseUrl || '',
        websocketUrl: currentConfig.websocketUrl || '',
        clientId: currentConfig.clientId || '',
        clientSecret: currentConfig.clientSecret || '',
        tokenEndpoint: currentConfig.tokenEndpoint || '',
        providerName: currentConfig.providerName || 'omloxPulse provider',
        trackableName: currentConfig.trackableName || 'omloxPulse trackable',
      })
      this.formValid.set(this.configForm.valid)
    }
  }

  async saveConfig(): Promise<void> {
    if (!this.configForm.valid) {
      await this.showInvalidFormAlert()
      return
    }

    this.isSaving.set(true)

    try {
      const formValue = this.configForm.value
      const currentConfig = this.configService.config()
      const providerId = currentConfig?.providerId || this.configService.getProviderId()
      
      const config: OmloxConfig = {
        ...currentConfig,
        ...formValue,
        providerId
      }
      
      this.configService.saveConfig(config)

      // Test token validation after saving config
      try {
        await firstValueFrom(this.authService.getToken())
        await this.showSuccessToast('Configuration saved and validated successfully')
      } catch (tokenError) {
        console.error('Token validation failed:', tokenError)
        await this.showTokenValidationError(tokenError)
      }
    } catch (error) {
      await this.showErrorAlert('Failed to save configuration', error)
    } finally {
      this.isSaving.set(false)
    }
  }

  resetToDefaults(): void {
    this.configForm.reset({
      hubBaseUrl: '',
      websocketUrl: '',
      clientId: '',
      clientSecret: '',
      tokenEndpoint: '',
      providerName: 'omloxPulse provider',
      trackableName: 'omloxPulse trackable',
    })
  }

  loadDemoConfiguration(): void {
    this.configForm.patchValue({
      hubBaseUrl: 'https://demo.coriva.io/corivahub/v2',
      websocketUrl: 'wss://demo.coriva.io/corivahub/v2/ws/socket',
      clientId: 'demo-hub-client',
      clientSecret: '',
      tokenEndpoint: 'https://demo.coriva.io/idp/realms/rtls/protocol/openid-connect/token',
      providerName: 'omloxPulse provider',
      trackableName: 'omloxPulse trackable',
    })
    this.formValid.set(this.configForm.valid)
  }

  async clearConfiguration(): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Clear Configuration',
      message:
        'Are you sure you want to clear all configuration? This will disconnect any active connections.',
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel',
        },
        {
          text: 'Clear',
          role: 'destructive',
          handler: () => {
            this.configService.clearConfig()
            this.resetToDefaults()
          },
        },
      ],
    })

    await alert.present()
  }

  navigateToAbout(): void {
    this.router.navigate(['/about'])
  }

  getFieldError(fieldName: string): string | null {
    const field = this.configForm.get(fieldName)
    if (!field || !field.errors || !field.touched) {
      return null
    }

    if (field.errors['required']) {
      return `${this.getFieldDisplayName(fieldName)} is required`
    }
    if (field.errors['minlength']) {
      return `${this.getFieldDisplayName(fieldName)} is too short`
    }
    if (field.errors['min']) {
      return `${this.getFieldDisplayName(fieldName)} must be at least ${field.errors['min'].min}`
    }
    if (field.errors['max']) {
      return `${this.getFieldDisplayName(fieldName)} must be at most ${field.errors['max'].max}`
    }
    if (field.errors['invalidUrl']) {
      return `${this.getFieldDisplayName(fieldName)} must be a valid URL`
    }

    return 'Invalid value'
  }

  private getFieldDisplayName(fieldName: string): string {
    const displayNames: Record<string, string> = {
      hubBaseUrl: 'Hub Base URL',
      websocketUrl: 'WebSocket URL',
      clientId: 'Client ID',
      clientSecret: 'Client Secret',
      tokenEndpoint: 'Token Endpoint',
      providerName: 'Provider Name',
      trackableName: 'Trackable Name',
    }
    return displayNames[fieldName] || fieldName
  }

  private urlValidator(control: any) {
    if (!control.value) {
      return null
    }

    try {
      new URL(control.value)
      return null
    } catch {
      return { invalidUrl: true }
    }
  }

  private async showSuccessToast(message: string): Promise<void> {
    // Check if tab bar exists (only on main tab pages)
    const tabBarExists = document.getElementById('main-tab-bar')

    const toast = await this.toastController.create({
      message,
      duration: 3000,
      color: 'success',
      position: 'bottom',
      ...(tabBarExists && { positionAnchor: 'main-tab-bar' }),
    })
    await toast.present()
  }

  private async showErrorAlert(title: string, error: any): Promise<void> {
    const alert = await this.alertController.create({
      header: title,
      message: typeof error === 'string' ? error : 'An unexpected error occurred',
      buttons: ['OK'],
    })
    await alert.present()
  }

  private async showTokenValidationError(error: any): Promise<void> {
    let message = 'Failed to authenticate with the provided credentials. Please check your settings.'

    // Provide more specific error messages based on the error
    if (error?.status === 401 || error?.status === 403) {
      message = 'Authentication failed. Please verify your Client ID and Client Secret are correct.'
    } else if (error?.status === 404) {
      message = 'Token endpoint not found. Please check your Token Endpoint URL.'
    } else if (error?.message?.includes('network') || error?.status === 0) {
      message = 'Network error. Please check your internet connection and Token Endpoint URL.'
    } else if (error?.error?.error === 'invalid_client') {
      message = 'Invalid client credentials. Please verify your Client ID and Client Secret.'
    } else if (error?.error?.error === 'invalid_grant') {
      message = 'Invalid grant type or credentials. Please check your authentication settings.'
    }

    const alert = await this.alertController.create({
      header: 'Authentication Failed',
      message,
      buttons: [
        {
          text: 'OK',
          role: 'cancel',
        },
      ],
    })
    await alert.present()
  }

  private async showInvalidFormAlert(): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Invalid Configuration',
      message: 'Please correct the errors in the form before saving.',
      buttons: ['OK'],
    })
    await alert.present()
  }
}
