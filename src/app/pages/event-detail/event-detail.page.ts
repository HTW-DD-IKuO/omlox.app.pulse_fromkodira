import { Component, signal } from '@angular/core'
import { Router } from '@angular/router'
import { Location } from '@angular/common'
import {
  IonHeader,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonBackButton,
  IonContent,
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonCardContent,
  IonItem,
  IonLabel,
  IonButton,
  IonIcon,
  IonSegment,
  IonSegmentButton,
  IonText,
} from '@ionic/angular/standalone'
import { EventLogEntry, hasTopicProperty, hasSubscriptionIdProperty } from '../../models'
import { HeaderService } from '../../services'
import { addIcons } from 'ionicons'
import { arrowBack, copy } from 'ionicons/icons'

@Component({
  selector: 'app-event-detail',
  templateUrl: './event-detail.page.html',
  styleUrls: ['./event-detail.page.scss'],
  standalone: true,
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonContent,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardContent,
    IonItem,
    IonLabel,
    IonButton,
    IonIcon,
    IonSegment,
    IonSegmentButton,
    IonText,
  ],
})
export class EventDetailPage {
  readonly event = signal<EventLogEntry | null>(null)
  readonly viewMode = signal<'structured' | 'raw'>('structured')

  constructor(
    private router: Router,
    private location: Location,
    public headerService: HeaderService,
  ) {
    addIcons({ arrowBack, copy })

    // Get event from router state
    const navigation = this.router.getCurrentNavigation()
    if (navigation?.extras?.state?.['event']) {
      this.event.set(navigation.extras.state['event'] as EventLogEntry)
    }

    // If no event data, navigate back
    if (!this.event()) {
      this.goBack()
    }
  }

  goBack(): void {
    this.location.back()
  }

  switchView(event: any): void {
    const mode = event.detail.value as 'structured' | 'raw'
    this.viewMode.set(mode)
  }

  async copyToClipboard(): Promise<void> {
    const event = this.event()
    if (!event) return

    try {
      const text = JSON.stringify(event.rawMessage, null, 2)
      await navigator.clipboard.writeText(text)

      // Could show a toast here
      console.log('Copied to clipboard')
    } catch (error) {
      console.error('Failed to copy to clipboard:', error)
    }
  }

  formatTimestamp(timestamp: Date): string {
    return timestamp.toLocaleString()
  }

  formatJson(obj: any): string {
    return JSON.stringify(obj, null, 2)
  }

  getEventTypeColor(eventType: string): string {
    switch (eventType) {
      case 'message':
        return 'primary'
      case 'subscribed':
        return 'success'
      case 'unsubscribed':
        return 'medium'
      case 'error':
        return 'danger'
      default:
        return 'secondary'
    }
  }

  // Re-export type guards for template use
  hasTopicProperty = hasTopicProperty
  hasSubscriptionIdProperty = hasSubscriptionIdProperty
}
