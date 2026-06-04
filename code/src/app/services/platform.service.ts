import { Injectable } from '@angular/core'
import { Capacitor } from '@capacitor/core'

@Injectable({
    providedIn: 'root',
})
export class PlatformService {
    isWeb(): boolean {
        return Capacitor.getPlatform() === 'web'
    }

    isNative(): boolean {
        return Capacitor.isNativePlatform()
    }

    getPlatform(): string {
        return Capacitor.getPlatform()
    }
}
