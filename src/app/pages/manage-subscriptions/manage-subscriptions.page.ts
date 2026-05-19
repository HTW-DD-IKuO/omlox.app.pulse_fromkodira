import { Component, signal, computed, effect } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent, IonItem, IonLabel, IonButton, IonIcon, IonCard, IonCardHeader, IonCardTitle, IonCardContent, IonInput, IonTextarea, IonText, IonToggle, IonSelect, IonSelectOption } from '@ionic/angular/standalone';
import { AlertController, ToastController } from '@ionic/angular';
import { WebSocketService, HeaderService } from '../../services';
import { Subscription } from '../../models';
import { addIcons } from 'ionicons';
import { add, close, checkmark, settings, funnel } from 'ionicons/icons';
import { filter } from 'rxjs/operators';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

interface PredefinedTopic {
  name: string;
  params?: any;
  description: string;
  supportsFiltering?: boolean;
}

interface SubscriptionFilters {
  crs?: 'EPSG:4326' | 'local';
  zone_id?: string;
  provider_id?: string;
  accuracy?: number;
  floor?: number;
}

@Component({
  selector: 'app-manage-subscriptions',
  templateUrl: './manage-subscriptions.page.html',
  styleUrls: ['./manage-subscriptions.page.scss'],
  standalone: true,
  imports: [
    IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent, IonItem, IonLabel, IonButton, IonIcon, IonCard, 
    IonCardHeader, IonCardTitle, IonCardContent, IonInput, IonTextarea, 
    IonText, IonToggle, IonSelect, IonSelectOption, ReactiveFormsModule
  ]
})
export class ManageSubscriptionsPage {
  readonly subscriptions = this.websocketService.subscriptions;
  readonly connectionStatus = this.websocketService.connectionState;
  readonly showCustomForm = signal(false);
  readonly pendingSubscriptions = signal<Set<string>>(new Set());
  readonly showFiltersFor = signal<string | null>(null);
  readonly currentFilters = signal<SubscriptionFilters>({});
  
  readonly customSubscriptionForm: FormGroup;
  readonly filtersForm: FormGroup;
  
  readonly isConnected = computed(() => 
    this.connectionStatus().status === 'connected'
  );

  readonly hasSubscriptions = computed(() => 
    this.subscriptions().length > 0
  );

  readonly predefinedTopics: PredefinedTopic[] = [
    {
      name: 'location_updates',
      params: { crs: 'EPSG:4326' },
      description: 'Real-time location updates from all trackables',
      supportsFiltering: true
    },
    {
      name: 'location_updates:geojson',
      params: { crs: 'EPSG:4326' },
      description: 'Location updates in GeoJSON format',
      supportsFiltering: true
    },
    {
      name: 'fence_events',
      description: 'Geofence enter/exit events'
    },
    {
      name: 'fence_events:geojson',
      description: 'Geofence events in GeoJSON format'
    },
    {
      name: 'trackable_motions',
      description: 'Trackable motion state changes'
    },
    {
      name: 'collision_events',
      description: 'Collision detection events'
    }
  ];

  constructor(
    private websocketService: WebSocketService,
    private formBuilder: FormBuilder,
    private alertController: AlertController,
    private toastController: ToastController,
    public headerService: HeaderService
  ) {
    addIcons({ add, close, checkmark, settings, funnel });

    this.customSubscriptionForm = this.formBuilder.group({
      topic: ['', [Validators.required]],
      params: ['{}']
    });

    this.filtersForm = this.formBuilder.group({
      crs: ['EPSG:4326'],
      zone_id: [''],
      provider_id: [''],
      accuracy: [''],
      floor: ['']
    });

    // Listen to WebSocket messages to track subscription success/failure
    this.websocketService.messages$.pipe(
      takeUntilDestroyed(),
      filter(message => message.event === 'subscribed' || message.event === 'error')
    ).subscribe(message => {
      if (message.event === 'subscribed') {
        // Remove from pending when subscription succeeds
        this.pendingSubscriptions.update(pending => {
          const newPending = new Set(pending);
          newPending.delete(message.topic);
          return newPending;
        });
        // Show success message only when actually subscribed
        this.showSuccessToast(`Subscribed to ${message.topic}`);
      } else if (message.event === 'error') {
        // Handle subscription errors - we need to identify which topic failed
        // This is tricky because error messages don't contain topic info
        // We'll clear all pending subscriptions and show error
        this.handleSubscriptionError(message.description);
      }
    });
  }

  subscribeToPredefined(topic: PredefinedTopic): void {
    if (!this.isConnected()) {
      this.showNotConnectedAlert();
      return;
    }

    this.websocketService.subscribe(topic.name, topic.params);
    this.showSuccessToast(`Subscribed to ${topic.name}`);
  }

  getTopicSubscription(topicName: string): Subscription | null {
    return this.subscriptions().find(sub => sub.topic === topicName) || null;
  }

  toggleTopicSubscription(topic: PredefinedTopic, event: any): void {
    const isChecked = event.detail.checked;
    
    if (isChecked) {
      // Check if this topic supports filtering and show filter UI
      if (topic.supportsFiltering && !this.isPredefinedTopicSubscribed(topic.name)) {
        // Show filter options instead of subscribing immediately
        this.showFiltersFor.set(topic.name);
        this.resetFiltersForm();
        event.target.checked = false; // Reset toggle until filters are applied
        return;
      }
      
      // Subscribe with current topic params
      if (!this.isConnected()) {
        event.target.checked = false; // Reset toggle
        this.showNotConnectedAlert();
        return;
      }
      
      // Add to pending subscriptions
      this.pendingSubscriptions.update(pending => new Set([...pending, topic.name]));
      
      console.log(`Subscribing to topic: ${topic.name}`, topic.params);
      this.websocketService.subscribe(topic.name, topic.params);
      
      // Set a timeout to reset toggle if no response received
      setTimeout(() => {
        if (this.pendingSubscriptions().has(topic.name)) {
          // Still pending after timeout - reset toggle
          this.resetToggleForTopic(topic.name);
          this.showErrorToast(`Subscription to ${topic.name} timed out`);
        }
      }, 10000); // 10 second timeout
    } else {
      // Unsubscribe directly
      const subscription = this.getTopicSubscription(topic.name);
      if (subscription) {
        console.log(`Unsubscribing from topic: ${subscription.topic} (ID: ${subscription.id})`);
        this.websocketService.unsubscribe(subscription.id);
        this.showSuccessToast(`Unsubscribed from ${subscription.topic}`);
      }
    }
  }

  toggleCustomForm(): void {
    this.showCustomForm.update(show => !show);
    if (!this.showCustomForm()) {
      this.customSubscriptionForm.reset({
        topic: '',
        params: '{}'
      });
    }
  }

  subscribeToCustom(): void {
    if (!this.isConnected()) {
      this.showNotConnectedAlert();
      return;
    }

    if (!this.customSubscriptionForm.valid) {
      this.showInvalidFormAlert();
      return;
    }

    const { topic, params } = this.customSubscriptionForm.value;
    
    let parsedParams = {};
    try {
      if (params && params.trim()) {
        parsedParams = JSON.parse(params);
      }
    } catch (error) {
      this.showParamsErrorAlert();
      return;
    }

    this.websocketService.subscribe(topic, parsedParams);
    this.showSuccessToast(`Subscribed to ${topic}`);
    this.toggleCustomForm();
  }

  unsubscribe(subscription: Subscription): void {
    if (!this.isConnected()) {
      this.showNotConnectedAlert();
      return;
    }

    this.websocketService.unsubscribe(subscription.id);
    this.showSuccessToast(`Unsubscribed from ${subscription.topic}`);
  }

  async confirmUnsubscribe(subscription: Subscription): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Confirm Unsubscribe',
      message: `Are you sure you want to unsubscribe from "${subscription.topic}"?`,
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Unsubscribe',
          role: 'destructive',
          handler: () => {
            this.unsubscribe(subscription);
          }
        }
      ]
    });

    await alert.present();
  }

  isPredefinedTopicSubscribed(topicName: string): boolean {
    return this.subscriptions().some(sub => sub.topic === topicName);
  }

  resetFiltersForm(): void {
    this.filtersForm.reset({
      crs: 'EPSG:4326',
      zone_id: '',
      provider_id: '',
      accuracy: '',
      floor: ''
    });
  }

  applyFilters(): void {
    const topicName = this.showFiltersFor();
    if (!topicName || !this.isConnected()) {
      this.showNotConnectedAlert();
      return;
    }

    const topic = this.predefinedTopics.find(t => t.name === topicName);
    if (!topic) return;

    // Build params from form values
    const formValues = this.filtersForm.value;
    const params: any = {};
    
    // Add CRS (always required for location topics)
    if (formValues.crs) {
      params.crs = formValues.crs;
    }
    
    // Add zone_id if using local coordinates
    if (formValues.crs === 'local' && formValues.zone_id) {
      params.zone_id = formValues.zone_id;
    }
    
    // Add filtering parameters if provided
    if (formValues.provider_id) {
      params.provider_id = formValues.provider_id;
    }
    
    if (formValues.accuracy && !isNaN(Number(formValues.accuracy))) {
      params.accuracy = Number(formValues.accuracy);
    }
    
    if (formValues.floor && !isNaN(Number(formValues.floor))) {
      params.floor = Number(formValues.floor);
    }

    // Add to pending subscriptions
    this.pendingSubscriptions.update(pending => new Set([...pending, topicName]));
    
    console.log(`Subscribing to topic: ${topicName}`, params);
    this.websocketService.subscribe(topicName, params);
    
    // Set a timeout to reset toggle if no response received
    setTimeout(() => {
      if (this.pendingSubscriptions().has(topicName)) {
        this.resetToggleForTopic(topicName);
        this.showErrorToast(`Subscription to ${topicName} timed out`);
      }
    }, 10000);

    // Hide filters UI
    this.showFiltersFor.set(null);
  }

  cancelFilters(): void {
    this.showFiltersFor.set(null);
    this.resetFiltersForm();
  }

  private handleSubscriptionError(errorDescription: string): void {
    // Clear all pending subscriptions and reset their toggles
    const pendingTopics = Array.from(this.pendingSubscriptions());
    this.pendingSubscriptions.set(new Set());
    
    pendingTopics.forEach(topicName => {
      this.resetToggleForTopic(topicName);
    });
    
    this.showErrorToast(`Subscription failed: ${errorDescription}`);
  }

  private resetToggleForTopic(topicName: string): void {
    // Find the toggle element and reset it
    const toggleElement = document.querySelector(`ion-toggle[data-topic="${topicName}"]`) as any;
    if (toggleElement) {
      toggleElement.checked = false;
    }
    
    // Remove from pending
    this.pendingSubscriptions.update(pending => {
      const newPending = new Set(pending);
      newPending.delete(topicName);
      return newPending;
    });
  }

  private async showNotConnectedAlert(): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Not Connected',
      message: 'Please connect to the WebSocket server before managing subscriptions.',
      buttons: ['OK']
    });
    await alert.present();
  }

  private async showInvalidFormAlert(): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Invalid Input',
      message: 'Please enter a valid topic name.',
      buttons: ['OK']
    });
    await alert.present();
  }

  private async showParamsErrorAlert(): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Invalid Parameters',
      message: 'Parameters must be valid JSON. Use {} for no parameters.',
      buttons: ['OK']
    });
    await alert.present();
  }

  private async showSuccessToast(message: string): Promise<void> {
    const toast = await this.toastController.create({
      message,
      duration: 2000,
      color: 'success',
      position: 'bottom'
    });
    await toast.present();
  }

  private async showErrorToast(message: string): Promise<void> {
    const toast = await this.toastController.create({
      message,
      duration: 3000,
      color: 'danger',
      position: 'bottom'
    });
    await toast.present();
  }
}