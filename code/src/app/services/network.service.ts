import { Injectable, signal } from '@angular/core'
import { Network } from '@capacitor/network'
import { NetworkStatus } from '../models'

@Injectable({
    providedIn: 'root',
})
export class NetworkService {
    readonly networkStatus = signal<NetworkStatus>({
        connected: true,
        connectionType: 'unknown',
    })

    constructor() {
        this.initializeNetworkListener()
    }

    private async initializeNetworkListener(): Promise<void> {
        // Get current network status
        const status = await Network.getStatus()
        this.updateNetworkStatus(status)

        // Listen for network changes
        Network.addListener('networkStatusChange', (status) => {
            this.updateNetworkStatus(status)
        })
    }

    private updateNetworkStatus(status: any): void {
        this.networkStatus.set({
            connected: status.connected,
            connectionType: status.connectionType,
        })
    }

    isOnline(): boolean {
        return this.networkStatus().connected
    }

    isOffline(): boolean {
        return !this.networkStatus().connected
    }

    getConnectionType(): string {
        return this.networkStatus().connectionType
    }
}
