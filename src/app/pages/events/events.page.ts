import { Component, computed } from '@angular/core';
import { Router } from '@angular/router';
import { IonHeader, IonToolbar, IonTitle, IonContent, IonList, IonItem, IonLabel, IonButton, IonIcon, IonChip, IonText, IonFab, IonFabButton } from '@ionic/angular/standalone';
import { WebSocketService, HeaderService } from '../../services';
import { EventLogEntry } from '../../models';
import { addIcons } from 'ionicons';
import { list, settings, refresh, trash } from 'ionicons/icons';

@Component({
  selector: 'app-events',
  templateUrl: './events.page.html',
  styleUrls: ['./events.page.scss'],
  standalone: true,
  imports: [IonHeader, IonToolbar, IonTitle, IonContent, IonList, IonItem, IonLabel, IonButton, IonIcon, IonChip, IonText, IonFab, IonFabButton]
})
export class EventsPage {
  readonly eventLog = this.websocketService.eventLog;
  readonly connectionStatus = this.websocketService.connectionState;

  readonly hasEvents = computed(() => this.eventLog().length > 0);

  constructor(
    private websocketService: WebSocketService,
    private router: Router,
    public headerService: HeaderService
  ) {
    addIcons({ list, settings, refresh, trash });
  }

  navigateToSubscriptions(): void {
    this.router.navigate(['/subscriptions']);
  }

  viewEventDetail(event: EventLogEntry): void {
    this.router.navigate(['/event-detail'], { 
      state: { event } 
    });
  }

  clearEventLog(): void {
    this.websocketService.clearEventLog();
  }

  formatTimestamp(timestamp: Date): string {
    return timestamp.toLocaleTimeString();
  }

  getEventTypeColor(eventType: string): string {
    switch (eventType) {
      case 'message':
        return 'primary';
      case 'subscribed':
        return 'success';
      case 'unsubscribed':
        return 'medium';
      case 'error':
        return 'danger';
      default:
        return 'secondary';
    }
  }

  getTopicDisplay(event: EventLogEntry): string {
    if (event.topic && event.subscription_id) {
      return `${event.topic} (${event.subscription_id})`;
    }
    return event.topic || 'No topic';
  }
}