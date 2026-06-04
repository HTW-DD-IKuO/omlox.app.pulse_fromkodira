import { Component, signal, computed, effect } from '@angular/core'
import {
    FormBuilder,
    FormGroup,
    Validators,
    ReactiveFormsModule,
    AbstractControl,
    ValidationErrors,
} from '@angular/forms'
import {
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonContent,
    IonItem,
    IonLabel,
    IonButton,
    IonIcon,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardContent,
    IonInput,
    IonText,
    IonToggle,
    IonSelect,
    IonSelectOption,
    IonItemSliding,
    IonItemOptions,
    IonItemOption,
} from '@ionic/angular/standalone'
import { AlertController, ToastController } from '@ionic/angular'
import { WebSocketService, HeaderService } from '../../services'
import { Subscription } from '../../models'
import { addIcons } from 'ionicons'
import { add, close, checkmark, settings, funnel, trash } from 'ionicons/icons'
import { filter } from 'rxjs/operators'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'

interface PredefinedTopic {
    name: string
    params?: any
    description: string
    supportsFiltering?: boolean
}

interface SubscriptionFilters {
    crs?: 'EPSG:4326' | 'local'
    zone_id?: string
    provider_id?: string
    accuracy?: number
    floor?: number
}

// Custom validator for UUID format
function uuidValidator(control: AbstractControl): ValidationErrors | null {
    if (!control.value) {
        return null // Don't validate empty values here, let required validator handle that
    }

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    const isValid = uuidRegex.test(control.value)

    return isValid ? null : { invalidUuid: { value: control.value } }
}

interface FilteredSubscriptionConfig {
    id: string
    topic: string
    params: any
    format: string
    isActive: boolean
    color?: string
}

@Component({
    selector: 'app-manage-subscriptions',
    templateUrl: './manage-subscriptions.page.html',
    styleUrls: ['./manage-subscriptions.page.scss'],
    standalone: true,
    imports: [
        IonHeader,
        IonToolbar,
        IonTitle,
        IonButtons,
        IonBackButton,
        IonContent,
        IonItem,
        IonLabel,
        IonButton,
        IonIcon,
        IonCard,
        IonCardHeader,
        IonCardTitle,
        IonCardContent,
        IonInput,
        IonText,
        IonToggle,
        IonSelect,
        IonSelectOption,
        IonItemSliding,
        IonItemOptions,
        IonItemOption,
        ReactiveFormsModule,
    ],
})
export class ManageSubscriptionsPage {
    readonly subscriptions = this.websocketService.subscriptions
    readonly connectionStatus = this.websocketService.connectionState
    readonly showCustomForm = signal(false)
    readonly pendingSubscriptions = signal<Set<string>>(new Set())
    readonly showFilteredDialog = signal(false)
    readonly filteredSubscriptionConfigs = signal<FilteredSubscriptionConfig[]>([])

    readonly customSubscriptionForm: FormGroup
    readonly filteredSubscriptionForm: FormGroup

    readonly isConnected = computed(() => this.connectionStatus().status === 'connected')

    readonly hasSubscriptions = computed(() => this.subscriptions().length > 0)

    readonly simpleTopics: PredefinedTopic[] = [
        {
            name: 'location_updates',
            params: { crs: 'EPSG:4326' },
            description: 'Real-time location updates (GPS coordinates)',
        },
        {
            name: 'location_updates:geojson',
            params: { crs: 'EPSG:4326' },
            description: 'Location updates in GeoJSON format (GPS coordinates)',
        },
        {
            name: 'fence_events',
            description: 'Geofence enter/exit events',
        },
        {
            name: 'fence_events:geojson',
            description: 'Geofence events in GeoJSON format',
        },
        {
            name: 'trackable_motions',
            description: 'Trackable motion state changes',
        },
        {
            name: 'collision_events',
            description: 'Collision detection events',
        },
    ]

    readonly floorOptions = Array.from({ length: 16 }, (_, i) => ({
        value: (i - 5).toString(),
        label: `Floor ${i - 5}`,
    }))

    readonly filteredSubscriptions = computed(() => {
        const activeSubscriptions = this.subscriptions().filter(
            (sub) => sub.topic === 'location_updates' || sub.topic === 'location_updates:geojson',
        )
        const configs = this.filteredSubscriptionConfigs()

        // Merge active subscriptions with stored configurations
        return configs.map((config) => {
            const activeSub = activeSubscriptions.find(
                (sub) =>
                    sub.topic === config.topic &&
                    JSON.stringify(sub.params) === JSON.stringify(config.params),
            )

            return {
                ...config,
                isActive: !!activeSub,
                color: activeSub?.color || config.color,
                subscriptionId: activeSub?.id,
            }
        })
    })

    constructor(
        private websocketService: WebSocketService,
        private formBuilder: FormBuilder,
        private alertController: AlertController,
        private toastController: ToastController,
        public headerService: HeaderService,
    ) {
        // Load saved filtered subscription configurations
        this.loadFilteredSubscriptionConfigs()
        addIcons({ add, close, checkmark, settings, funnel, trash })

        this.customSubscriptionForm = this.formBuilder.group({
            topic: ['', [Validators.required]],
            params: ['{}'],
        })

        this.filteredSubscriptionForm = this.formBuilder.group({
            format: ['OMLOX', [Validators.required]],
            crs: ['Any'],
            zone_id: [''],
            provider_id: [''],
            accuracy: [''],
            floor: [''],
        })

        // Add dynamic validation for zone_id when crs changes
        this.filteredSubscriptionForm.get('crs')?.valueChanges.subscribe((crsValue) => {
            const zoneIdControl = this.filteredSubscriptionForm.get('zone_id')
            if (crsValue === 'local') {
                zoneIdControl?.setValidators([Validators.required, uuidValidator])
            } else {
                zoneIdControl?.clearValidators()
            }
            zoneIdControl?.updateValueAndValidity()
        })

        // Listen to WebSocket messages to track subscription success/failure
        this.websocketService.messages$
            .pipe(
                takeUntilDestroyed(),
                filter((message) => message.event === 'subscribed' || message.event === 'error'),
            )
            .subscribe((message) => {
                if (message.event === 'subscribed') {
                    // Remove from pending when subscription succeeds
                    this.pendingSubscriptions.update((pending) => {
                        const newPending = new Set(pending)
                        newPending.delete(message.topic)
                        return newPending
                    })
                    // Show success message only when actually subscribed
                    this.showSuccessToast(`Subscribed to ${message.topic}`)
                } else if (message.event === 'error') {
                    // Handle subscription errors - we need to identify which topic failed
                    // This is tricky because error messages don't contain topic info
                    // We'll clear all pending subscriptions and show error
                    this.handleSubscriptionError(message.description)
                }
            })
    }

    subscribeToPredefined(topic: PredefinedTopic): void {
        if (!this.isConnected()) {
            this.showNotConnectedAlert()
            return
        }

        this.websocketService.subscribe(topic.name, topic.params)
        this.showSuccessToast(`Subscribed to ${topic.name}`)
    }

    getTopicSubscription(topicName: string): Subscription | null {
        return this.subscriptions().find((sub) => sub.topic === topicName) || null
    }

    toggleSimpleTopicSubscription(topic: PredefinedTopic, event: any): void {
        const isChecked = event.detail.checked

        if (isChecked) {
            // Subscribe with default params
            if (!this.isConnected()) {
                event.target.checked = false // Reset toggle
                this.showNotConnectedAlert()
                return
            }

            // Add to pending subscriptions
            this.pendingSubscriptions.update((pending) => new Set([...pending, topic.name]))

            console.log(`Subscribing to topic: ${topic.name}`, topic.params)
            this.websocketService.subscribe(topic.name, topic.params)

            // Set a timeout to reset toggle if no response received
            setTimeout(() => {
                if (this.pendingSubscriptions().has(topic.name)) {
                    // Still pending after timeout - reset toggle
                    this.resetToggleForTopic(topic.name)
                    this.showErrorToast(`Subscription to ${topic.name} timed out`)
                }
            }, 10000) // 10 second timeout
        } else {
            // Unsubscribe directly
            const subscription = this.getTopicSubscription(topic.name)
            if (subscription) {
                console.log(`Unsubscribing from topic: ${subscription.topic} (ID: ${subscription.id})`)
                this.websocketService.unsubscribe(subscription.id)
                this.showSuccessToast(`Unsubscribed from ${subscription.topic}`)
            }
        }
    }

    toggleCustomForm(): void {
        this.showCustomForm.update((show) => !show)
        if (!this.showCustomForm()) {
            this.customSubscriptionForm.reset({
                topic: '',
                params: '{}',
            })
        }
    }

    subscribeToCustom(): void {
        if (!this.isConnected()) {
            this.showNotConnectedAlert()
            return
        }

        if (!this.customSubscriptionForm.valid) {
            this.showInvalidFormAlert()
            return
        }

        const { topic, params } = this.customSubscriptionForm.value

        let parsedParams = {}
        try {
            if (params && params.trim()) {
                parsedParams = JSON.parse(params)
            }
        } catch (error) {
            this.showParamsErrorAlert()
            return
        }

        this.websocketService.subscribe(topic, parsedParams)
        this.showSuccessToast(`Subscribed to ${topic}`)
        this.toggleCustomForm()
    }

    unsubscribe(subscription: Subscription): void {
        if (!this.isConnected()) {
            this.showNotConnectedAlert()
            return
        }

        this.websocketService.unsubscribe(subscription.id)
        this.showSuccessToast(`Unsubscribed from ${subscription.topic}`)
    }

    async confirmUnsubscribe(subscription: Subscription): Promise<void> {
        const alert = await this.alertController.create({
            header: 'Confirm Unsubscribe',
            message: `Are you sure you want to unsubscribe from "${subscription.topic}"?`,
            buttons: [
                {
                    text: 'Cancel',
                    role: 'cancel',
                },
                {
                    text: 'Unsubscribe',
                    role: 'destructive',
                    handler: () => {
                        this.unsubscribe(subscription)
                    },
                },
            ],
        })

        await alert.present()
    }

    isPredefinedTopicSubscribed(topicName: string): boolean {
        return this.subscriptions().some((sub) => sub.topic === topicName)
    }

    openFilteredSubscriptionDialog(): void {
        this.showFilteredDialog.set(true)
        this.resetFilteredSubscriptionForm()
    }

    closeFilteredSubscriptionDialog(): void {
        this.showFilteredDialog.set(false)
        this.resetFilteredSubscriptionForm()
    }

    resetFilteredSubscriptionForm(): void {
        this.filteredSubscriptionForm.reset({
            format: 'OMLOX',
            crs: 'Any',
            zone_id: '',
            provider_id: '',
            accuracy: '',
            floor: '',
        })

        // Clear zone_id validation when resetting (since default is 'Any')
        const zoneIdControl = this.filteredSubscriptionForm.get('zone_id')
        zoneIdControl?.clearValidators()
        zoneIdControl?.updateValueAndValidity()
    }

    addFilteredSubscription(): void {
        if (!this.isConnected()) {
            this.showNotConnectedAlert()
            return
        }

        if (!this.filteredSubscriptionForm.valid) {
            this.showInvalidFormAlert()
            return
        }

        const formValues = this.filteredSubscriptionForm.value
        const params: any = {}

        // Determine topic based on format
        const topic = formValues.format === 'GeoJson' ? 'location_updates:geojson' : 'location_updates'

        // Add CRS if not 'Any'
        if (formValues.crs && formValues.crs !== 'Any') {
            params.crs = formValues.crs
        }

        // Add zone_id if using local coordinates
        if (formValues.crs === 'local' && formValues.zone_id) {
            params.zone_id = formValues.zone_id
        }

        // Add filtering parameters if provided
        if (formValues.provider_id) {
            params.provider_id = formValues.provider_id
        }

        if (formValues.accuracy) {
            params.accuracy = Number(formValues.accuracy)
        }

        if (formValues.floor) {
            params.floor = Number(formValues.floor)
        }

        // Create configuration and store it
        const config: FilteredSubscriptionConfig = {
            id: `${Date.now()}_${Math.random()}`,
            topic,
            params,
            format: formValues.format,
            isActive: false,
            color: this.getNextFilterColor(),
        }

        this.filteredSubscriptionConfigs.update((configs) => [...configs, config])
        this.saveFilteredSubscriptionConfigs()

        // Subscribe to the topic
        this.subscribeToFilteredConfig(config)

        // Close dialog
        this.closeFilteredSubscriptionDialog()
    }

    subscribeToFilteredConfig(config: FilteredSubscriptionConfig): void {
        if (!this.isConnected()) {
            this.showNotConnectedAlert()
            return
        }

        // Add to pending subscriptions
        this.pendingSubscriptions.update((pending) => new Set([...pending, config.topic]))

        console.log(`Subscribing to filtered topic: ${config.topic}`, config.params)
        this.websocketService.subscribe(config.topic, config.params)

        // Set a timeout to reset if no response received
        setTimeout(() => {
            if (this.pendingSubscriptions().has(config.topic)) {
                this.pendingSubscriptions.update((pending) => {
                    const newPending = new Set(pending)
                    newPending.delete(config.topic)
                    return newPending
                })
                this.showErrorToast(`Subscription to ${config.topic} timed out`)
            }
        }, 10000)
    }

    getFilterDescription(subscription: Subscription): string {
        const params = subscription.params || {}
        const parts: string[] = []

        if (subscription.topic === 'location_updates:geojson') {
            parts.push('GeoJson')
        } else {
            parts.push('OMLOX')
        }

        if (params.crs && params.crs !== 'Any') {
            parts.push(`${params.crs}`)
        }

        if (params.provider_id) {
            parts.push(`Provider: ${params.provider_id}`)
        }

        if (params.accuracy) {
            parts.push(`${params.accuracy}m`)
        }

        if (params.floor !== undefined && params.floor !== '') {
            parts.push(`Floor: ${params.floor}`)
        }

        if (params.zone_id) {
            parts.push(`Zone: ${params.zone_id.substring(0, 8)}...`)
        }

        return parts.length > 0 ? parts.join(', ') : 'Default settings'
    }

    getFilteredDescription(config: any): string {
        const params = config.params || {}
        const parts: string[] = []

        if (config.topic === 'location_updates:geojson') {
            parts.push('GeoJson')
        } else {
            parts.push('OMLOX')
        }

        if (params.crs && params.crs !== 'Any') {
            parts.push(`${params.crs}`)
        }

        if (params.provider_id) {
            parts.push(`Provider: ${params.provider_id}`)
        }

        if (params.accuracy) {
            parts.push(`${params.accuracy}m`)
        }

        if (params.floor !== undefined && params.floor !== '') {
            parts.push(`Floor: ${params.floor}`)
        }

        if (params.zone_id) {
            parts.push(`Zone: ${params.zone_id.substring(0, 8)}...`)
        }

        return parts.length > 0 ? parts.join(', ') : 'Default settings'
    }

    toggleFilteredSubscription(config: any, event: any): void {
        const isChecked = event.detail.checked

        if (isChecked) {
            this.subscribeToFilteredConfig(config)
        } else {
            // Find the active subscription and unsubscribe
            const activeSub = this.subscriptions().find(
                (sub) =>
                    sub.topic === config.topic &&
                    JSON.stringify(sub.params) === JSON.stringify(config.params),
            )

            if (activeSub) {
                console.log(`Unsubscribing from filtered topic: ${activeSub.topic} (ID: ${activeSub.id})`)
                this.websocketService.unsubscribe(activeSub.id)
                this.showSuccessToast(`Unsubscribed from ${activeSub.topic}`)
            }
        }
    }

    deleteFilteredSubscription(config: any): void {
        // First unsubscribe if active
        const activeSub = this.subscriptions().find(
            (sub) =>
                sub.topic === config.topic && JSON.stringify(sub.params) === JSON.stringify(config.params),
        )

        if (activeSub) {
            this.websocketService.unsubscribe(activeSub.id)
        }

        // Remove from configurations
        this.filteredSubscriptionConfigs.update((configs) => configs.filter((c) => c.id !== config.id))
        this.saveFilteredSubscriptionConfigs()

        this.showSuccessToast(`Deleted filtered subscription`)
    }

    async confirmDeleteFilteredSubscription(config: any): Promise<void> {
        const alert = await this.alertController.create({
            header: 'Delete Subscription',
            message: `Are you sure you want to delete this filtered subscription? This will permanently remove the configuration.`,
            buttons: [
                {
                    text: 'Cancel',
                    role: 'cancel',
                },
                {
                    text: 'Delete',
                    role: 'destructive',
                    handler: () => {
                        this.deleteFilteredSubscription(config)
                    },
                },
            ],
        })

        await alert.present()
    }

    private filterColorIndex = 0
    private readonly FILTER_COLORS = [
        '#e74c3c',
        '#3498db',
        '#2ecc71',
        '#f39c12',
        '#9b59b6',
        '#1abc9c',
        '#34495e',
        '#e67e22',
    ]

    private getNextFilterColor(): string {
        const color = this.FILTER_COLORS[this.filterColorIndex]
        this.filterColorIndex = (this.filterColorIndex + 1) % this.FILTER_COLORS.length
        return color
    }

    private loadFilteredSubscriptionConfigs(): void {
        try {
            const saved = localStorage.getItem('filteredSubscriptionConfigs')
            if (saved) {
                const configs: FilteredSubscriptionConfig[] = JSON.parse(saved)
                this.filteredSubscriptionConfigs.set(configs)

                // Restore color index to continue from where we left off
                this.filterColorIndex = configs.length % this.FILTER_COLORS.length
            }
        } catch (error) {
            console.error('Error loading filtered subscription configs:', error)
            this.filteredSubscriptionConfigs.set([])
        }
    }

    private saveFilteredSubscriptionConfigs(): void {
        try {
            const configs = this.filteredSubscriptionConfigs()
            localStorage.setItem('filteredSubscriptionConfigs', JSON.stringify(configs))
        } catch (error) {
            console.error('Error saving filtered subscription configs:', error)
        }
    }

    private handleSubscriptionError(errorDescription: string): void {
        // Clear all pending subscriptions and reset their toggles
        const pendingTopics = Array.from(this.pendingSubscriptions())
        this.pendingSubscriptions.set(new Set())

        pendingTopics.forEach((topicName) => {
            this.resetToggleForTopic(topicName)
        })

        this.showErrorToast(`Subscription failed: ${errorDescription}`)
    }

    private resetToggleForTopic(topicName: string): void {
        // Find the toggle element and reset it
        const toggleElement = document.querySelector(`ion-toggle[data-topic="${topicName}"]`) as any
        if (toggleElement) {
            toggleElement.checked = false
        }

        // Remove from pending
        this.pendingSubscriptions.update((pending) => {
            const newPending = new Set(pending)
            newPending.delete(topicName)
            return newPending
        })
    }

    private async showNotConnectedAlert(): Promise<void> {
        const alert = await this.alertController.create({
            header: 'Not Connected',
            message: 'Please connect to the WebSocket server before managing subscriptions.',
            buttons: ['OK'],
        })
        await alert.present()
    }

    private async showInvalidFormAlert(): Promise<void> {
        const alert = await this.alertController.create({
            header: 'Invalid Input',
            message: 'Please enter a valid topic name.',
            buttons: ['OK'],
        })
        await alert.present()
    }

    private async showParamsErrorAlert(): Promise<void> {
        const alert = await this.alertController.create({
            header: 'Invalid Parameters',
            message: 'Parameters must be valid JSON. Use {} for no parameters.',
            buttons: ['OK'],
        })
        await alert.present()
    }

    private async showSuccessToast(message: string): Promise<void> {
        const toast = await this.toastController.create({
            message,
            duration: 2000,
            color: 'success',
            position: 'bottom',
        })
        await toast.present()
    }

    private async showErrorToast(message: string): Promise<void> {
        const toast = await this.toastController.create({
            message,
            duration: 3000,
            color: 'danger',
            position: 'bottom',
        })
        await toast.present()
    }
}
