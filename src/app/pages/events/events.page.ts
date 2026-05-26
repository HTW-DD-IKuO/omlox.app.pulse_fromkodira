import { Component, computed } from '@angular/core'
import { Router } from '@angular/router'
import {
  IonHeader,
  IonToolbar,
  IonTitle,
  IonContent,
  IonList,
  IonItem,
  IonLabel,
  IonButton,
  IonIcon,
  IonText,
  IonFab,
  IonFabButton,
} from '@ionic/angular/standalone'
import { WebSocketService, HeaderService } from '../../services'
import { EventLogEntry } from '../../models'
import { addIcons } from 'ionicons'
import { list, settings, refresh, trash } from 'ionicons/icons'

@Component({
  selector: 'app-events',
  templateUrl: './events.page.html',
  styleUrls: ['./events.page.scss'],
  standalone: true,
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonList,
    IonItem,
    IonLabel,
    IonButton,
    IonIcon,
    IonText,
    IonFab,
    IonFabButton,
  ],
})
export class EventsPage {
  readonly eventLog = this.websocketService.eventLog
  readonly connectionStatus = this.websocketService.connectionState

  readonly hasEvents = computed(() => this.eventLog().length > 0)

  constructor(
    private websocketService: WebSocketService,
    private router: Router,
    public headerService: HeaderService,
  ) {
    addIcons({ list, settings, refresh, trash })
  }

  navigateToSubscriptions(): void {
    this.router.navigate(['/subscriptions'])
  }

  viewEventDetail(event: EventLogEntry): void {
    this.router.navigate(['/event-detail'], {
      state: { event },
    })
  }

  clearEventLog(): void {
    this.websocketService.clearEventLog()
  }

  formatTimestamp(timestamp: Date): string {
    return timestamp.toLocaleTimeString()
  }

  formatTimestamp24h(timestamp: Date): string {
    return timestamp.toLocaleTimeString('en-GB', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  }

  getTopicDisplay(event: EventLogEntry): string {
    return event.topic || 'unknown'
  }
}
