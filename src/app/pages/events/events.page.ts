import { Component, computed, signal, effect } from '@angular/core'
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

  private newEventIds = signal<Set<string>>(new Set())
  private previousEventCount = signal(0)

  constructor(
    private websocketService: WebSocketService,
    private router: Router,
    public headerService: HeaderService,
  ) {
    addIcons({ list, settings, refresh, trash })

    effect(() => {
      const currentEvents = this.eventLog()
      const currentCount = currentEvents.length
      const prevCount = this.previousEventCount()

      if (currentCount > prevCount && currentCount > 0) {
        const newEvents = currentEvents.slice(0, currentCount - prevCount)
        const newIds = new Set(this.newEventIds())

        newEvents.forEach((event) => newIds.add(event.id))
        this.newEventIds.set(newIds)

        setTimeout(() => {
          const updatedIds = new Set(this.newEventIds())
          newEvents.forEach((event) => updatedIds.delete(event.id))
          this.newEventIds.set(updatedIds)
        }, 500)
      }

      this.previousEventCount.set(currentCount)
    })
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

  isNewEvent(eventId: string): boolean {
    return this.newEventIds().has(eventId)
  }

  isErrorEvent(event: EventLogEntry): boolean {
    return event.event === 'error'
  }

  getErrorCode(event: EventLogEntry): number | null {
    if (this.isErrorEvent(event) && 'code' in event.rawMessage) {
      return (event.rawMessage as any).code
    }
    return null
  }

  getErrorDescription(event: EventLogEntry): string | null {
    if (this.isErrorEvent(event) && 'description' in event.rawMessage) {
      return (event.rawMessage as any).description
    }
    return null
  }
}
