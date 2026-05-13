import { Component, signal, computed } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { IonHeader, IonToolbar, IonTitle, IonContent, IonCard, IonCardHeader, IonCardTitle, IonCardContent, IonItem, IonLabel, IonInput, IonButton, IonIcon, IonText } from '@ionic/angular/standalone';
import { AlertController, ToastController } from '@ionic/angular';
import { ConfigService, HeaderService } from '../../services';
import { OmloxConfig } from '../../models';
import { addIcons } from 'ionicons';
import { save, refresh } from 'ionicons/icons';

@Component({
  selector: 'app-settings',
  templateUrl: './settings.page.html',
  styleUrls: ['./settings.page.scss'],
  standalone: true,
  imports: [
    IonHeader, IonToolbar, IonTitle, IonContent, IonCard, IonCardHeader, IonCardTitle, IonCardContent, 
    IonItem, IonLabel, IonInput, IonButton, IonIcon, IonText, ReactiveFormsModule
  ]
})
export class SettingsPage {
  readonly configForm: FormGroup;
  readonly isConfigured = this.configService.isConfigured;
  readonly isSaving = signal(false);
  readonly formValid = signal(false);

  readonly canSave = computed(() => 
    this.formValid() && !this.isSaving()
  );

  constructor(
    private configService: ConfigService,
    private formBuilder: FormBuilder,
    private alertController: AlertController,
    private toastController: ToastController,
    public headerService: HeaderService
  ) {
    addIcons({ save, refresh });
    
    this.configForm = this.createForm();
    this.loadCurrentConfig();
    
    // Subscribe to form validity changes
    this.configForm.statusChanges.subscribe(status => {
      this.formValid.set(status === 'VALID');
    });
    
    // Set initial validity
    this.formValid.set(this.configForm.valid);
  }

  private createForm(): FormGroup {
    return this.formBuilder.group({
      hubBaseUrl: ['', [Validators.required, this.urlValidator]],
      websocketUrl: ['', [Validators.required, this.urlValidator]],
      authToken: ['', [Validators.required, Validators.minLength(10)]],
      trackableId: ['', [Validators.required, Validators.minLength(3)]]
    });
  }

  private loadCurrentConfig(): void {
    const currentConfig = this.configService.config();
    if (currentConfig) {
      this.configForm.patchValue(currentConfig);
      this.formValid.set(this.configForm.valid);
    }
  }

  async saveConfig(): Promise<void> {
    if (!this.configForm.valid) {
      await this.showInvalidFormAlert();
      return;
    }

    this.isSaving.set(true);

    try {
      const config: OmloxConfig = this.configForm.value;
      this.configService.saveConfig(config);
      
      await this.showSuccessToast('Configuration saved successfully');
    } catch (error) {
      await this.showErrorAlert('Failed to save configuration', error);
    } finally {
      this.isSaving.set(false);
    }
  }

  resetToDefaults(): void {
    this.configForm.reset({
      hubBaseUrl: '',
      websocketUrl: '',
      authToken: '',
      trackableId: ''
    });
  }

  async clearConfiguration(): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Clear Configuration',
      message: 'Are you sure you want to clear all configuration? This will disconnect any active connections.',
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Clear',
          role: 'destructive',
          handler: () => {
            this.configService.clearConfig();
            this.resetToDefaults();
          }
        }
      ]
    });

    await alert.present();
  }

  getFieldError(fieldName: string): string | null {
    const field = this.configForm.get(fieldName);
    if (!field || !field.errors || !field.touched) {
      return null;
    }

    if (field.errors['required']) {
      return `${this.getFieldDisplayName(fieldName)} is required`;
    }
    if (field.errors['minlength']) {
      return `${this.getFieldDisplayName(fieldName)} is too short`;
    }
    if (field.errors['min']) {
      return `${this.getFieldDisplayName(fieldName)} must be at least ${field.errors['min'].min}`;
    }
    if (field.errors['max']) {
      return `${this.getFieldDisplayName(fieldName)} must be at most ${field.errors['max'].max}`;
    }
    if (field.errors['invalidUrl']) {
      return `${this.getFieldDisplayName(fieldName)} must be a valid URL`;
    }

    return 'Invalid value';
  }

  private getFieldDisplayName(fieldName: string): string {
    const displayNames: Record<string, string> = {
      hubBaseUrl: 'Hub Base URL',
      websocketUrl: 'WebSocket URL',
      authToken: 'Auth Token',
      trackableId: 'Trackable ID'
    };
    return displayNames[fieldName] || fieldName;
  }

  private urlValidator(control: any) {
    if (!control.value) {
      return null;
    }
    
    try {
      new URL(control.value);
      return null;
    } catch {
      return { invalidUrl: true };
    }
  }

  private async showSuccessToast(message: string): Promise<void> {
    // Check if tab bar exists (only on main tab pages)
    const tabBarExists = document.getElementById('main-tab-bar');
    
    const toast = await this.toastController.create({
      message,
      duration: 3000,
      color: 'success',
      position: 'bottom',
      ...(tabBarExists && { positionAnchor: 'main-tab-bar' })
    });
    await toast.present();
  }

  private async showErrorAlert(title: string, error: any): Promise<void> {
    const alert = await this.alertController.create({
      header: title,
      message: typeof error === 'string' ? error : 'An unexpected error occurred',
      buttons: ['OK']
    });
    await alert.present();
  }

  private async showInvalidFormAlert(): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Invalid Configuration',
      message: 'Please correct the errors in the form before saving.',
      buttons: ['OK']
    });
    await alert.present();
  }
}