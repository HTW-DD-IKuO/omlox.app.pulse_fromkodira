import { Component, signal } from '@angular/core'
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
    IonSelect,
    IonSelectOption,
} from '@ionic/angular/standalone'
import { AlertController, ToastController } from '@ionic/angular'
import {
    ConfigService,
    HeaderService,
    AuthService,
    SettingsProfileService,
    WebSocketService,
    LocationTrackingService,
} from '../../services'
import { OmloxConfig, SettingsProfile } from '../../models'
import { addIcons } from 'ionicons'
import { Capacitor } from '@capacitor/core'
import {
    save,
    refresh,
    flask,
    informationCircle,
    closeCircleOutline,
    createOutline,
    add,
    trash,
} from 'ionicons/icons'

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
        IonSelect,
        IonSelectOption,
        ReactiveFormsModule,
    ],
})
export class SettingsPage {
    readonly isAndroid = Capacitor.getPlatform() === 'android'
    readonly configForm: FormGroup
    readonly isSaving = signal(false)
    readonly isTesting = signal(false)
    readonly formValid = signal(false)

    readonly profiles = this.profileService.profiles
    readonly selectedProfileId = signal<string | null>(null)
    readonly hasUnsavedChanges = signal(false)

    constructor(
        private configService: ConfigService,
        private formBuilder: FormBuilder,
        private alertController: AlertController,
        private toastController: ToastController,
        public headerService: HeaderService,
        private authService: AuthService,
        private router: Router,
        private profileService: SettingsProfileService,
        private webSocketService: WebSocketService,
        private locationTrackingService: LocationTrackingService,
    ) {
        addIcons({ save, refresh, flask, informationCircle, closeCircleOutline, createOutline, add, trash })

        this.configForm = this.createForm()
        this.configForm.get('oauthEnabled')?.valueChanges.subscribe((enabled) => this.updateAuthValidators(enabled))
        this.initializeSelectedProfile()

        // Subscribe to form validity changes
        this.configForm.statusChanges.subscribe((status) => {
            this.formValid.set(status === 'VALID')
        })

        // Subscribe to form value changes to track unsaved changes
        this.configForm.valueChanges.subscribe(() => {
            this.checkForUnsavedChanges()
        })

        // Set initial validity
        this.formValid.set(this.configForm.valid)
    }

    private createForm(): FormGroup {
        return this.formBuilder.group({
            hubBaseUrl: ['', [this.urlValidator]],
            websocketUrl: ['', [this.urlValidator]],
            oauthEnabled: [true],
            clientId: ['', [Validators.minLength(3)]],
            clientSecret: ['', [Validators.minLength(8)]],
            tokenEndpoint: ['', [this.urlValidator]],
            providerName: ['', [Validators.minLength(3)]],
            providerId: ['', [Validators.required, Validators.pattern(/\S/)]],
            trackableName: ['', [Validators.minLength(3)]],
            trackableId: ['', [Validators.required, Validators.pattern(/\S/)]],
        })
    }

    private updateAuthValidators(enabled: boolean): void {
        const fields = [
            { name: 'clientId', validators: [Validators.minLength(3)] },
            { name: 'clientSecret', validators: [Validators.minLength(8)] },
            { name: 'tokenEndpoint', validators: [this.urlValidator] },
        ]
        for (const field of fields) {
            const control = this.configForm.get(field.name)
            control?.setValidators(enabled ? [Validators.required, ...field.validators] : [])
            control?.updateValueAndValidity({ emitEvent: false })
        }
    }

    private initializeSelectedProfile(): void {
        const profiles = this.profiles()
        const currentProfile = this.profileService.currentProfile()

        if (currentProfile && profiles.some((p) => p.id === currentProfile.id)) {
            // Restore the last selected profile if it exists
            this.selectedProfileId.set(currentProfile.id)
            this.loadProfileData(currentProfile)
        } else {
            // Select the first profile by default if no current profile or it doesn't exist
            const firstProfile = profiles[0]
            this.selectedProfileId.set(firstProfile.id)
            this.profileService.setCurrentProfile(firstProfile.id)
            this.loadProfileData(firstProfile)
        }
    }

    private getCurrentProfile(): SettingsProfile | null {
        const profileId = this.selectedProfileId()
        return profileId ? this.profileService.getProfileById(profileId) || null : null
    }

    async onProfileChange(event: any): Promise<void> {
        const newProfileId = event.detail.value

        // Check for unsaved changes before switching
        if (this.hasUnsavedChanges()) {
            const shouldSave = await this.confirmSaveBeforeSwitch()
            if (shouldSave === 'save') {
                if (!(await this.saveProfile())) {
                    event.target.value = this.selectedProfileId()
                    return
                }
            } else if (shouldSave === 'cancel') {
                // Revert the select to current profile
                const currentProfile = this.getCurrentProfile()
                if (currentProfile) {
                    event.target.value = currentProfile.id
                }
                return
            }
            // If 'discard', continue with the switch
        }

        // Stop tracking if currently active before switching profiles
        if (this.locationTrackingService.isTracking()) {
            try {
                await this.locationTrackingService.stopTracking()
                await this.showSuccessToast('Tracking stopped due to profile change')
            } catch (error) {
                console.error('Error stopping tracking:', error)
                // Continue with profile switch even if stopping tracking fails
            }
        }

        this.selectedProfileId.set(newProfileId)
        this.profileService.setCurrentProfile(newProfileId)

        const profile = this.profileService.getProfileById(newProfileId)
        if (profile) {
            this.loadProfileData(profile)
            this.switchWebSocketConnection(profile.config)
        }
    }

    private loadProfileData(profile: SettingsProfile): void {
        this.configForm.patchValue({
            hubBaseUrl: profile.config.hubBaseUrl || '',
            websocketUrl: profile.config.websocketUrl || '',
            oauthEnabled: profile.config.oauthEnabled !== false,
            clientId: profile.config.clientId || '',
            clientSecret: profile.config.clientSecret || '',
            tokenEndpoint: profile.config.tokenEndpoint || '',
            providerName: profile.config.providerName || 'omloxPulse provider',
            providerId: profile.config.providerId || '',
            trackableName: profile.config.trackableName || 'omloxPulse trackable',
            trackableId: profile.config.trackableId || '',
        })
        this.updateAuthValidators(profile.config.oauthEnabled !== false)
        this.configForm.updateValueAndValidity()
        this.formValid.set(this.configForm.valid)
        this.hasUnsavedChanges.set(false) // Reset unsaved changes flag
    }

    private async switchWebSocketConnection(config: OmloxConfig): Promise<void> {
        const wasConnected = this.webSocketService.isWebSocketConnected()

        if (wasConnected) {
            this.webSocketService.disconnect()
        }

        // Update the config service
        this.configService.saveConfig(config)

        // Reconnect if it was previously connected
        if (wasConnected && config.websocketUrl) {
            this.webSocketService.connect()
        }
    }

    async showCreateProfileDialog(): Promise<void> {
        const alert = await this.alertController.create({
            header: 'Create New Profile',
            message: 'Enter a name for the new profile:',
            inputs: [
                {
                    name: 'profileName',
                    type: 'text',
                    placeholder: 'Profile name',
                    attributes: {
                        maxlength: 50,
                    },
                },
            ],
            buttons: [
                {
                    text: 'Cancel',
                    role: 'cancel',
                },
                {
                    text: 'Create',
                    handler: async (data) => {
                        const name = data.profileName?.trim()
                        if (!name) {
                            await this.showErrorAlert('Invalid Name', 'Please enter a valid profile name')
                            return false
                        }

                        try {
                            // Stop tracking if currently active before creating new profile
                            if (this.locationTrackingService.isTracking()) {
                                try {
                                    await this.locationTrackingService.stopTracking()
                                } catch (error) {
                                    console.error('Error stopping tracking:', error)
                                    // Continue with profile creation even if stopping tracking fails
                                }
                            }

                            const newProfile = this.profileService.createProfile(name)
                            this.selectedProfileId.set(newProfile.id)
                            // The profile service already sets it as current and persists it
                            this.loadProfileData(newProfile)

                            const message = this.locationTrackingService.isTracking()
                                ? `Profile "${name}" created successfully. Tracking was stopped.`
                                : `Profile "${name}" created successfully`

                            await this.showSuccessToast(message)
                            return true
                        } catch (error) {
                            await this.showErrorAlert('Failed to create profile', error)
                            return false
                        }
                    },
                },
            ],
        })

        await alert.present()
    }

    async saveProfile(): Promise<boolean> {
        const profileId = this.selectedProfileId()
        if (!profileId) {
            await this.showErrorAlert('No Profile Selected', 'Please select a profile to save')
            return false
        }
        if (this.configForm.get('providerId')?.invalid) {
            this.configForm.get('providerId')?.markAsTouched()
            await this.showErrorAlert('Invalid Provider ID', 'Please enter a location provider ID')
            return false
        }
        if (this.configForm.get('trackableId')?.invalid) {
            this.configForm.get('trackableId')?.markAsTouched()
            await this.showErrorAlert('Invalid Trackable ID', 'Please enter a trackable ID')
            return false
        }
        if (
            this.locationTrackingService.isTracking() &&
            this.configForm.value.providerId.trim() !== this.getCurrentProfile()?.config.providerId
        ) {
            await this.showErrorAlert('Tracking Active', 'Stop tracking before changing the location provider ID')
            return false
        }
        if (
            this.locationTrackingService.isTracking() &&
            this.configForm.value.trackableId.trim() !== this.getCurrentProfile()?.config.trackableId
        ) {
            await this.showErrorAlert('Tracking Active', 'Stop tracking before changing the trackable ID')
            return false
        }

        this.isSaving.set(true)

        try {
            const formValue = this.configForm.value
            const config: OmloxConfig = {
                hubBaseUrl: formValue.hubBaseUrl || '',
                websocketUrl: formValue.websocketUrl || '',
                oauthEnabled: formValue.oauthEnabled,
                clientId: formValue.clientId || '',
                clientSecret: formValue.clientSecret || '',
                tokenEndpoint: formValue.tokenEndpoint || '',
                providerName: formValue.providerName || 'omloxPulse provider',
                trackableName: formValue.trackableName || 'omloxPulse trackable',
                providerId: formValue.providerId.trim(),
                trackableId: formValue.trackableId.trim(),
            }

            // Update the profile
            this.profileService.updateProfile(profileId, config)

            // Update the config service
            this.configService.saveConfig(config)

            this.configForm.patchValue({ trackableId: config.trackableId })

            // Reset unsaved changes flag
            this.hasUnsavedChanges.set(false)

            await this.showSuccessToast('Profile saved successfully')
            return true
        } catch (error) {
            await this.showErrorAlert('Failed to save profile', error)
            return false
        } finally {
            this.isSaving.set(false)
        }
    }

    private checkForUnsavedChanges(): void {
        const currentProfile = this.getCurrentProfile()
        if (!currentProfile) {
            this.hasUnsavedChanges.set(false)
            return
        }

        const formValue = this.configForm.value
        const profileConfig = currentProfile.config

        const hasChanges =
            formValue.hubBaseUrl !== (profileConfig.hubBaseUrl || '') ||
            formValue.websocketUrl !== (profileConfig.websocketUrl || '') ||
            formValue.oauthEnabled !== (profileConfig.oauthEnabled !== false) ||
            formValue.clientId !== (profileConfig.clientId || '') ||
            formValue.clientSecret !== (profileConfig.clientSecret || '') ||
            formValue.tokenEndpoint !== (profileConfig.tokenEndpoint || '') ||
            formValue.providerName !== (profileConfig.providerName || 'omloxPulse provider') ||
            formValue.providerId !== (profileConfig.providerId || '') ||
            formValue.trackableName !== (profileConfig.trackableName || 'omloxPulse trackable') ||
            formValue.trackableId !== (profileConfig.trackableId || '')

        this.hasUnsavedChanges.set(hasChanges)
    }

    private async confirmSaveBeforeSwitch(): Promise<'save' | 'discard' | 'cancel'> {
        return new Promise((resolve) => {
            this.alertController
                .create({
                    header: 'Unsaved Changes',
                    message: 'You have unsaved changes in the current profile. What would you like to do?',
                    buttons: [
                        {
                            text: 'Cancel',
                            role: 'cancel',
                            handler: () => resolve('cancel'),
                        },
                        {
                            text: 'Discard Changes',
                            role: 'destructive',
                            handler: () => resolve('discard'),
                        },
                        {
                            text: 'Save Changes',
                            handler: () => resolve('save'),
                        },
                    ],
                })
                .then((alert) => alert.present())
        })
    }

    async testProfile(): Promise<void> {
        const profileId = this.selectedProfileId()
        if (!profileId) {
            await this.showErrorAlert('No Profile Selected', 'Please select a profile to test')
            return
        }

        this.isTesting.set(true)

        try {
            const formValue = this.configForm.value
            const config: OmloxConfig = {
                hubBaseUrl: formValue.hubBaseUrl || '',
                websocketUrl: formValue.websocketUrl || '',
                oauthEnabled: formValue.oauthEnabled,
                clientId: formValue.clientId || '',
                clientSecret: formValue.clientSecret || '',
                tokenEndpoint: formValue.tokenEndpoint || '',
                providerName: formValue.providerName || '',
                trackableName: formValue.trackableName || '',
                providerId: formValue.providerId?.trim() || '',
                trackableId: formValue.trackableId?.trim() || '',
            }

            // Step 1: Test authentication with progress feedback
            if (config.oauthEnabled !== false) {
                await this.showToast('Testing authentication...', 'tertiary')
                await this.testAuthentication(config)
            }

            // Step 2: Test WebSocket connection with progress feedback
            await this.showToast('Testing WebSocket connection...', 'tertiary')
            await this.testWebSocketConnection(config)

            await this.showToast('✓ Profile test completed successfully!', 'success')
        } catch (error) {
            console.error('Profile test failed:', error)
            await this.showToast(`✗ Test failed: ${this.getErrorMessage(error)}`, 'danger')
            await this.showTokenValidationError(error)
        } finally {
            this.isTesting.set(false)
        }
    }

    private async testAuthentication(config: OmloxConfig): Promise<void> {
        // Temporarily save the config for testing
        const originalConfig = this.configService.config()
        this.configService.saveConfig(config)

        try {
            await firstValueFrom(this.authService.getToken())
        } finally {
            // Restore original config
            if (originalConfig) {
                this.configService.saveConfig(originalConfig)
            }
        }
    }

    private async testWebSocketConnection(config: OmloxConfig): Promise<void> {
        return new Promise((resolve, reject) => {
            const wasConnected = this.webSocketService.isWebSocketConnected()
            const originalConfig = this.configService.config()
            let timeoutId: any
            let isResolved = false

            let cleanup = () => {
                if (timeoutId) {
                    clearTimeout(timeoutId)
                }
                // Disconnect test connection
                this.webSocketService.disconnect()

                // Restore original config and connection state
                if (originalConfig) {
                    this.configService.saveConfig(originalConfig)
                    if (wasConnected) {
                        this.webSocketService.connect()
                    }
                }
            }

            const handleResult = (success: boolean, error?: string) => {
                if (isResolved) return
                isResolved = true

                cleanup()

                if (success) {
                    resolve()
                } else {
                    reject(new Error(error || 'WebSocket connection test failed'))
                }
            }

            // Set up timeout (10 seconds max)
            timeoutId = setTimeout(() => {
                handleResult(false, 'WebSocket connection test timed out after 10 seconds')
            }, 10000)

            try {
                // Disconnect existing connection
                if (wasConnected) {
                    this.webSocketService.disconnect()
                }

                // Temporarily update config
                this.configService.saveConfig(config)

                // Monitor connection state changes
                const checkConnection = () => {
                    const connectionState = this.webSocketService.connectionState()

                    if (connectionState.status === 'connected') {
                        handleResult(true)
                    } else if (connectionState.status === 'error') {
                        handleResult(false, connectionState.error || 'WebSocket connection error')
                    } else if (connectionState.status === 'disconnected' && connectionState.error) {
                        handleResult(false, connectionState.error)
                    }
                }

                // Check initial state and set up polling
                const pollInterval = setInterval(() => {
                    if (isResolved) {
                        clearInterval(pollInterval)
                        return
                    }
                    checkConnection()
                }, 200) // Check every 200ms

                // Cleanup polling when done
                const originalCleanup = cleanup
                cleanup = () => {
                    clearInterval(pollInterval)
                    originalCleanup()
                }

                // Try to connect
                this.webSocketService.connect()

                // Initial check
                setTimeout(checkConnection, 100)
            } catch (error) {
                handleResult(false, `Failed to start WebSocket test: ${error}`)
            }
        })
    }

    async deleteCurrentProfile(): Promise<void> {
        const profileId = this.selectedProfileId()
        const currentProfile = this.getCurrentProfile()

        if (!profileId || !currentProfile) {
            return
        }

        if (this.profiles().length <= 1) {
            await this.showErrorAlert('Cannot Delete', 'Cannot delete the last profile')
            return
        }

        const alert = await this.alertController.create({
            header: 'Delete Profile',
            message: `Are you sure you want to delete the profile "${currentProfile.name}"? This action cannot be undone.`,
            buttons: [
                {
                    text: 'Cancel',
                    role: 'cancel',
                },
                {
                    text: 'Delete',
                    role: 'destructive',
                    handler: () => {
                        try {
                            this.profileService.deleteProfile(profileId)

                            // Select the first remaining profile
                            const remainingProfiles = this.profiles()
                            const nextProfile = remainingProfiles[0]
                            this.selectedProfileId.set(nextProfile.id)
                            this.profileService.setCurrentProfile(nextProfile.id)
                            this.loadProfileData(nextProfile)

                            this.showSuccessToast(`Profile "${currentProfile.name}" deleted`)
                        } catch (error) {
                            this.showErrorAlert('Failed to delete profile', error)
                        }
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
            providerId: 'Location Provider ID',
            trackableName: 'Trackable Name',
            trackableId: 'Trackable ID',
        }
        return displayNames[fieldName] || fieldName
    }

    private urlValidator(control: any) {
        if (!control.value) {
            return null // Allow empty URLs
        }

        try {
            new URL(control.value)
            return null
        } catch {
            return { invalidUrl: true }
        }
    }

    private async showSuccessToast(message: string): Promise<void> {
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

    private async showToast(
        message: string,
        color: 'success' | 'danger' | 'warning' | 'tertiary' = 'success',
    ): Promise<void> {
        const tabBarExists = document.getElementById('main-tab-bar')

        const toast = await this.toastController.create({
            message,
            duration: color === 'tertiary' ? 1500 : 3000, // Shorter duration for progress messages
            color,
            position: 'bottom',
            ...(tabBarExists && { positionAnchor: 'main-tab-bar' }),
        })
        await toast.present()
    }

    private getErrorMessage(error: any): string {
        if (typeof error === 'string') {
            return error
        }

        if (error?.message) {
            return error.message
        }

        if (error?.error?.error_description) {
            return error.error.error_description
        }

        if (error?.error?.message) {
            return error.error.message
        }

        if (error?.status) {
            return `HTTP ${error.status} error`
        }

        return 'An unexpected error occurred'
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
        } else if (error?.message?.includes('WebSocket')) {
            message = 'WebSocket connection failed. Please check your WebSocket URL and network connectivity.'
        }

        const alert = await this.alertController.create({
            header: 'Test Failed',
            message,
            buttons: ['OK'],
        })
        await alert.present()
    }
}
