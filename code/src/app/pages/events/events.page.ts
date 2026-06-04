import { Component, computed, signal, effect, ChangeDetectionStrategy } from '@angular/core'
import { Router } from '@angular/router'
import {
    IonHeader,
    IonToolbar,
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
import { EventLogEntry, isErrorEvent, hasTopicProperty } from '../../models'
import { addIcons } from 'ionicons'
import { list, settings, refresh, trash } from 'ionicons/icons'

@Component({
    selector: 'app-events',
    templateUrl: './events.page.html',
    styleUrls: ['./events.page.scss'],
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        IonHeader,
        IonToolbar,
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

    // Combined data structure for efficient template rendering
    readonly eventsWithMetadata = computed(() => {
        const events = this.eventLog()
        const newEventIds = this.newEventIds()

        return events.map((event) => ({
            event,
            id: event.id,
            isNew: newEventIds.has(event.id),
            isError: isErrorEvent(event),
            hasTopic: hasTopicProperty(event),
            errorCode: isErrorEvent(event) ? event.code : null,
            errorDescription: isErrorEvent(event) ? event.description : null,
            topicText: hasTopicProperty(event) ? `topic/${event.topic}` : 'topic/unknown',
            eventText: `event/${event.event}`,
            timestamp24h: event.timestamp.toLocaleTimeString('en-GB', {
                hour12: false,
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
            }),
        }))
    })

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
}
