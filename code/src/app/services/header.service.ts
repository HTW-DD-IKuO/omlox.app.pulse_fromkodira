import { Injectable, signal, computed } from '@angular/core'
import { ToastController } from '@ionic/angular'
import { WebSocketService } from './websocket.service'
import { NetworkService } from './network.service'
import { ConfigService } from './config.service'
import { addIcons } from 'ionicons'
import { cloudOffline, sync, refresh, alertCircle, wifi, checkmarkCircle, settings } from 'ionicons/icons'

@Injectable({
    providedIn: 'root',
})
export class HeaderService {
    readonly currentTitle = signal('omlox Hub')
    readonly showBackButton = signal(false)

    // Computed connection status
    readonly connectionStatus = computed(() => {
        const wsState = this.websocketService.connectionState()
        const isOnline = this.networkService.networkStatus().connected

        if (!isOnline) {
            return { color: 'medium', icon: 'cloud-offline' }
        }

        if (!this.configService.isConfigured()) {
            return { color: 'warning', icon: 'settings' }
        }

        switch (wsState.status) {
            case 'connected':
                return { color: 'success', icon: 'wifi' }
            case 'connecting':
                return { color: 'primary', icon: 'sync' }
            case 'reconnecting':
                return { color: 'warning', icon: 'refresh' }
            case 'error':
                return { color: 'danger', icon: 'alert-circle' }
            default:
                return { color: 'medium', icon: 'wifi' }
        }
    })

    readonly connectionIcon = computed(() => this.connectionStatus().icon)

    constructor(
        private websocketService: WebSocketService,
        private networkService: NetworkService,
        private configService: ConfigService,
        private toastController: ToastController,
    ) {
        // Register all header icons
        addIcons({
            cloudOffline,
            sync,
            refresh,
            alertCircle,
            wifi,
            checkmarkCircle,
            settings,
        })
    }

    setTitle(title: string): void {
        this.currentTitle.set(title)
    }

    setBackButton(show: boolean): void {
        this.showBackButton.set(show)
    }

    async showConnectionStatus(): Promise<void> {
        const status = this.connectionStatus()
        const wsState = this.websocketService.connectionState()
        const websocketUrl = this.configService.getWebSocketUrl()
        const isOnline = this.networkService.networkStatus().connected

        let message = ''

        if (!isOnline) {
            message = 'Device is offline'
        } else if (!this.configService.isConfigured()) {
            message = 'Not configured - please complete setup in Settings'
        } else if (websocketUrl) {
            const baseUrl = websocketUrl.replace('/corivahub/v2/ws/socket', '')

            switch (wsState.status) {
                case 'connected':
                    message = `WebSocket connected to ${baseUrl}`
                    break
                case 'connecting':
                    message = `WebSocket connecting to ${baseUrl}`
                    break
                case 'reconnecting':
                    message = `WebSocket reconnecting to ${baseUrl}`
                    break
                case 'error':
                    message = `WebSocket error: ${wsState.error || 'Connection failed'}`
                    break
                default:
                    message = `WebSocket disconnected from ${baseUrl}`
            }
        } else {
            message = 'WebSocket URL not configured'
        }

        // Check if tab bar exists (only on main tab pages)
        const tabBarExists = document.getElementById('main-tab-bar')

        const toast = await this.toastController.create({
            message,
            duration: 5000,
            position: 'bottom',
            ...(tabBarExists && { positionAnchor: 'main-tab-bar' }),
            color:
                status.color === 'success'
                    ? 'success'
                    : status.color === 'danger'
                      ? 'danger'
                      : status.color === 'warning'
                        ? 'warning'
                        : 'medium',
        })

        await toast.present()
    }
}
