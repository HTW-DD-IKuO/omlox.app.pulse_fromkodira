import { Injectable, signal } from '@angular/core'
import { OmloxConfig } from '../models'
import { AuthService } from './auth.service'

@Injectable({
    providedIn: 'root',
})
export class ConfigService {
    private readonly STORAGE_KEY = 'omlox_config'

    // Signals for reactive config state
    readonly config = signal<OmloxConfig | null>(null)
    readonly isConfigured = signal(false)

    constructor(private authService: AuthService) {
        this.loadConfig()
        this.ensureProviderId()
    }

    private loadConfig(): void {
        try {
            const stored = localStorage.getItem(this.STORAGE_KEY)
            if (stored) {
                const config = JSON.parse(stored) as OmloxConfig
                this.updateCredentials(config)
                this.config.set(config)
                this.isConfigured.set(this.validateConfig(config))
            }
        } catch (error) {
            console.error('Error loading config from localStorage:', error)
        }
    }

    saveConfig(config: OmloxConfig): void {
        try {
            const configToSave: OmloxConfig = {
                ...config,
            }

            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(configToSave))
            this.updateCredentials(config)
            this.config.set(configToSave)
            this.isConfigured.set(this.validateConfig(configToSave))
        } catch (error) {
            console.error('Error saving config to localStorage:', error)
            throw new Error('Failed to save configuration')
        }
    }

    private updateCredentials(config: OmloxConfig): void {
        if (config.oauthEnabled === false) {
            this.authService.clearCredentials()
        } else {
            this.authService.saveCredentials({
                client_id: config.clientId,
                client_secret: config.clientSecret,
                token_endpoint: config.tokenEndpoint,
            })
        }
    }

    updateConfig(partial: Partial<OmloxConfig>): void {
        const current = this.config()
        if (current) {
            const updated = { ...current, ...partial }
            this.saveConfig(updated)
        }
    }

    clearConfig(): void {
        try {
            localStorage.removeItem(this.STORAGE_KEY)
            this.config.set(null)
            this.isConfigured.set(false)
            this.authService.clearCredentials()
        } catch (error) {
            console.error('Error clearing config from localStorage:', error)
        }
    }

    private validateConfig(config: OmloxConfig): boolean {
        return !!(
            config.hubBaseUrl?.trim() &&
            config.websocketUrl?.trim() &&
            (config.oauthEnabled === false ||
                (config.clientId?.trim() && config.clientSecret?.trim() && config.tokenEndpoint?.trim())) &&
            config.providerId?.trim()
        )
    }

    private ensureProviderId(): void {
        const config = this.config()
        if (config && !config.providerId) {
            const providerId = this.generateProviderId()
            const trackableId = this.generateTrackableId()
            const providerName = config.providerName || 'omloxPulse provider'
            const trackableName = config.trackableName || 'omloxPulse trackable'

            this.updateConfig({
                providerId,
                trackableId,
                providerName,
                trackableName,
            })
        } else if (!config) {
            // Create initial config with provider ID and trackable ID
            const providerId = this.generateProviderId()
            const trackableId = this.generateTrackableId()
            const defaultConfig: Partial<OmloxConfig> = {
                providerId,
                trackableId,
                providerName: 'omloxPulse provider',
                trackableName: 'omloxPulse trackable',
            }

            // Store the default config
            try {
                localStorage.setItem(this.STORAGE_KEY, JSON.stringify(defaultConfig))
                this.config.set(defaultConfig as OmloxConfig)
            } catch (error) {
                console.error('Error saving initial config:', error)
            }
        } else if (config && !config.trackableId) {
            // Add trackable ID to existing config if missing
            const trackableId = this.generateTrackableId()
            this.updateConfig({ trackableId })
        }
    }

    private generateProviderId(): string {
        const randomDigits = () =>
            Math.floor(Math.random() * 1000)
                .toString()
                .padStart(3, '0')
        return `${randomDigits()}-${randomDigits()}`
    }

    private generateTrackableId(): string {
        return crypto.randomUUID()
    }

    getWebSocketUrl(): string | null {
        const config = this.config()
        return config?.websocketUrl || null
    }

    getAuthService(): AuthService {
        return this.authService
    }

    getHubBaseUrl(): string | null {
        const config = this.config()
        return config?.hubBaseUrl || null
    }

    getProviderId(): string | null {
        const config = this.config()
        return config?.providerId || null
    }

    getProviderName(): string | null {
        const config = this.config()
        return config?.providerName || null
    }

    getTrackableId(): string | null {
        const config = this.config()
        return config?.trackableId || null
    }

    getTrackableName(): string | null {
        const config = this.config()
        return config?.trackableName || null
    }
}
