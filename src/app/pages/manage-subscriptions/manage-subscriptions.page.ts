import { Component, signal, computed } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent, IonItem, IonLabel, IonButton, IonIcon, IonCard, IonCardHeader, IonCardTitle, IonCardContent, IonInput, IonTextarea, IonText, IonToggle } from '@ionic/angular/standalone';
import { AlertController, ToastController } from '@ionic/angular';
import { WebSocketService, HeaderService } from '../../services';
import { Subscription } from '../../models';
import { addIcons } from 'ionicons';
import { add, close, checkmark, settings } from 'ionicons/icons';

interface PredefinedTopic {
  name: string;
  params?: any;
  description: string;
}

@Component({
  selector: 'app-manage-subscriptions',
  templateUrl: './manage-subscriptions.page.html',
  styleUrls: ['./manage-subscriptions.page.scss'],
  standalone: true,
  imports: [
    IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent, IonItem, IonLabel, IonButton, IonIcon, IonCard, 
    IonCardHeader, IonCardTitle, IonCardContent, IonInput, IonTextarea, 
    IonText, IonToggle, ReactiveFormsModule
  ]
})
export class ManageSubscriptionsPage {
  readonly subscriptions = this.websocketService.subscriptions;
  readonly connectionStatus = this.websocketService.connectionState;
  readonly showCustomForm = signal(false);
  
  readonly customSubscriptionForm: FormGroup;
  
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
      description: 'Real-time location updates from all trackables'
    },
    {
      name: 'location_updates:geojson',
      params: { crs: 'EPSG:4326' },
      description: 'Location updates in GeoJSON format'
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
    addIcons({ add, close, checkmark, settings });

    this.customSubscriptionForm = this.formBuilder.group({
      topic: ['', [Validators.required]],
      params: ['{}']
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
      // Subscribe
      if (!this.isConnected()) {
        event.target.checked = false; // Reset toggle
        this.showNotConnectedAlert();
        return;
      }
      console.log(`Subscribing to topic: ${topic.name}`, topic.params);
      this.websocketService.subscribe(topic.name, topic.params);
      this.showSuccessToast(`Subscribed to ${topic.name}`);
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
    // Check if tab bar exists (only on main tab pages)
    const tabBarExists = document.getElementById('main-tab-bar');
    
    const toast = await this.toastController.create({
      message,
      duration: 2000,
      color: 'success',
      position: 'bottom',
      ...(tabBarExists && { positionAnchor: 'main-tab-bar' })
    });
    await toast.present();
  }
}