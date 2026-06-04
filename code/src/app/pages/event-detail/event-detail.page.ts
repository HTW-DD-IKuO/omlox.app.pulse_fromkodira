import { Component, signal, computed } from '@angular/core'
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
import {
    EventLogEntry,
    hasTopicProperty,
    hasSubscriptionIdProperty,
    isMessageEvent,
    StructuredEventField,
    EventParsers,
} from '../../models'
import { HeaderService, ClipboardService } from '../../services'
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

    readonly structuredFields = computed(() => {
        const event = this.event()
        if (!event || !isMessageEvent(event)) {
            return []
        }
        return EventParsers.parseMessageEvent(event.topic, event.payload)
    })

    constructor(
        private router: Router,
        private location: Location,
        public headerService: HeaderService,
        public clipboardService: ClipboardService,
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
        const year = timestamp.getFullYear()
        const month = String(timestamp.getMonth() + 1).padStart(2, '0')
        const day = String(timestamp.getDate()).padStart(2, '0')
        const hours = String(timestamp.getHours()).padStart(2, '0')
        const minutes = String(timestamp.getMinutes()).padStart(2, '0')
        const seconds = String(timestamp.getSeconds()).padStart(2, '0')

        return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`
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

    async copyFieldToClipboard(field: StructuredEventField): Promise<void> {
        const valueToCopy = field.fullValue || field.value
        await this.clipboardService.copyToClipboard(valueToCopy, field.key)
    }

    truncateValue(value: string, maxLength: number = 40): string {
        if (value.length <= maxLength) {
            return value
        }
        return value.substring(0, maxLength - 3) + '...'
    }

    // Re-export type guards for template use
    hasTopicProperty = hasTopicProperty
    hasSubscriptionIdProperty = hasSubscriptionIdProperty
    isMessageEvent = isMessageEvent
}
