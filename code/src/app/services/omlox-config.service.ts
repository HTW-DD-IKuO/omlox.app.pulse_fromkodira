import { Injectable, effect } from '@angular/core'
import { ConfigService } from './config.service'
import { OmloxConfig } from '../models'

@Injectable({
    providedIn: 'root',
})
export class OmloxConfigService {
    private currentBaseUrl = 'https://placeholder.example.com'

    constructor(private configService: ConfigService) {
        // Update base URL when configuration changes
        effect(() => {
            const config: OmloxConfig | null = this.configService.config()
            if (config?.hubBaseUrl) {
                this.currentBaseUrl = config.hubBaseUrl
            }
        })
    }

    getCurrentBaseUrl(): string {
        return this.currentBaseUrl
    }
}
