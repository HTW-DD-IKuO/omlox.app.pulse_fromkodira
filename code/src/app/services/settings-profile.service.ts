import { Injectable, signal } from '@angular/core'
import { SettingsProfile, SettingsProfileCreateRequest } from '../models/settings-profile.model'
import { OmloxConfig } from '../models'

@Injectable({
    providedIn: 'root',
})
export class SettingsProfileService {
    private readonly STORAGE_KEY = 'omlox_settings_profiles'
    private readonly CURRENT_PROFILE_KEY = 'omlox_current_profile'

    readonly profiles = signal<SettingsProfile[]>([])
    readonly currentProfile = signal<SettingsProfile | null>(null)

    constructor() {
        this.loadProfiles()
        this.ensurePredefinedProfiles()
        this.loadCurrentProfile()
    }

    private loadProfiles(): void {
        try {
            const stored = localStorage.getItem(this.STORAGE_KEY)
            if (stored) {
                const profiles = JSON.parse(stored) as SettingsProfile[]
                this.profiles.set(profiles.map(this.deserializeProfile))
            }
        } catch (error) {
            console.error('Error loading profiles from localStorage:', error)
        }
    }

    private loadCurrentProfile(): void {
        try {
            const storedId = localStorage.getItem(this.CURRENT_PROFILE_KEY)
            if (storedId) {
                const profile = this.profiles().find((p) => p.id === storedId)
                if (profile) {
                    this.currentProfile.set(profile)
                } else {
                    // Profile doesn't exist anymore, clear the stored reference
                    localStorage.removeItem(this.CURRENT_PROFILE_KEY)
                    this.currentProfile.set(null)
                }
            } else if (this.profiles().length > 0) {
                // No stored profile but profiles exist, prefer "Coriva Demo" as default
                const corivaDemoProfile = this.profiles().find((p) => p.id === 'coriva-demo')
                const defaultProfile = corivaDemoProfile || this.profiles()[0]
                this.currentProfile.set(defaultProfile)
                this.saveCurrentProfile()
            }
        } catch (error) {
            console.error('Error loading current profile from localStorage:', error)
        }
    }

    private ensurePredefinedProfiles(): void {
        const existingProfiles = this.profiles()
        const localWebDevExists = existingProfiles.some((p) => p.id === 'local-web-dev')
        const corivaDemoExists = existingProfiles.some((p) => p.id === 'coriva-demo')
        const htwExists = existingProfiles.some((p) => p.id === 'htw-dresden')

        const profilesToAdd: SettingsProfile[] = []

        if (!localWebDevExists) {
            profilesToAdd.push({
                id: 'local-web-dev',
                name: 'Local Web Dev (Proxy)',
                config: {
                    hubBaseUrl: 'http://localhost:4200/api',
                    websocketUrl: 'wss://demo.coriva.io/corivahub/v2/ws/socket',
                    clientId: 'demo-hub-client',
                    clientSecret: '',
                    tokenEndpoint: 'http://localhost:4200/auth/token',
                    providerName: 'omloxPulse provider',
                    trackableName: 'omloxPulse trackable',
                    providerId: this.generateProviderId(),
                    trackableId: this.generateTrackableId(),
                },
                createdAt: new Date(),
                updatedAt: new Date(),
            })
        }

        if (!corivaDemoExists) {
            profilesToAdd.push({
                id: 'coriva-demo',
                name: 'Coriva Demo Instance',
                config: {
                    hubBaseUrl: 'https://demo.coriva.io/corivahub/v2',
                    websocketUrl: 'wss://demo.coriva.io/corivahub/v2/ws/socket',
                    clientId: 'demo-hub-client',
                    clientSecret: '',
                    tokenEndpoint: 'https://demo.coriva.io/idp/realms/rtls/protocol/openid-connect/token',
                    providerName: 'omloxPulse provider',
                    trackableName: 'omloxPulse trackable',
                    providerId: this.generateProviderId(),
                    trackableId: this.generateTrackableId(),
                },
                createdAt: new Date(),
                updatedAt: new Date(),
            })
        }

        if (!htwExists) {
            profilesToAdd.push({
                id: 'htw-dresden',
                name: 'HTW Dresden',
                config: {
                    hubBaseUrl: 'http://141.56.115.140:8080/corivahub/v2',
                    websocketUrl: 'ws://141.56.115.140:8080/corivahub/v2/ws/socket',
                    clientId: '',
                    clientSecret: '',
                    tokenEndpoint: '',
                    providerName: 'omloxPulse HTW Test provider',
                    providerId: 'ba6d5ece-f145-40ab-b0c9-ebb1f4bfc4a3',
                    trackableName: 'omloxPulse HTW test trackable',
                    trackableId: this.generateTrackableId(),
                },
                createdAt: new Date(),
                updatedAt: new Date(),
            })
        }

        if (profilesToAdd.length > 0) {
            const updatedProfiles = [...existingProfiles, ...profilesToAdd]
            this.profiles.set(updatedProfiles)
            this.saveProfiles()
        }
    }

    private saveProfiles(): void {
        try {
            const serialized = this.profiles().map(this.serializeProfile)
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(serialized))
        } catch (error) {
            console.error('Error saving profiles to localStorage:', error)
            throw new Error('Failed to save profiles')
        }
    }

    private saveCurrentProfile(): void {
        try {
            const current = this.currentProfile()
            if (current) {
                localStorage.setItem(this.CURRENT_PROFILE_KEY, current.id)
            } else {
                localStorage.removeItem(this.CURRENT_PROFILE_KEY)
            }
        } catch (error) {
            console.error('Error saving current profile to localStorage:', error)
        }
    }

    private serializeProfile(profile: SettingsProfile): any {
        return {
            ...profile,
            createdAt: profile.createdAt.toISOString(),
            updatedAt: profile.updatedAt.toISOString(),
        }
    }

    private deserializeProfile(data: any): SettingsProfile {
        return {
            ...data,
            createdAt: new Date(data.createdAt),
            updatedAt: new Date(data.updatedAt),
        }
    }

    createProfile(name: string): SettingsProfile {
        const profile: SettingsProfile = {
            id: crypto.randomUUID(),
            name: name,
            config: {
                hubBaseUrl: '',
                websocketUrl: '',
                clientId: '',
                clientSecret: '',
                tokenEndpoint: '',
                providerName: 'omloxPulse provider',
                trackableName: 'omloxPulse trackable',
                providerId: this.generateProviderId(),
                trackableId: this.generateTrackableId(),
            },
            createdAt: new Date(),
            updatedAt: new Date(),
        }

        const updatedProfiles = [...this.profiles(), profile]
        this.profiles.set(updatedProfiles)
        this.saveProfiles()

        // Auto-select the newly created profile
        this.currentProfile.set(profile)
        this.saveCurrentProfile()

        return profile
    }

    updateProfile(id: string, config: OmloxConfig): SettingsProfile {
        const existingProfile = this.profiles().find((p) => p.id === id)
        if (!existingProfile) {
            throw new Error('Profile not found')
        }

        const updatedProfile: SettingsProfile = {
            ...existingProfile,
            config: {
                ...config,
                providerId: config.providerId?.trim() || existingProfile.config.providerId || this.generateProviderId(),
                trackableId: config.trackableId?.trim() || existingProfile.config.trackableId || this.generateTrackableId(),
            },
            updatedAt: new Date(),
        }

        const updatedProfiles = this.profiles().map((p) => (p.id === id ? updatedProfile : p))
        this.profiles.set(updatedProfiles)
        this.saveProfiles()

        if (this.currentProfile()?.id === id) {
            this.currentProfile.set(updatedProfile)
        }

        return updatedProfile
    }

    deleteProfile(id: string): void {
        const profile = this.profiles().find((p) => p.id === id)
        if (!profile) {
            throw new Error('Profile not found')
        }

        const updatedProfiles = this.profiles().filter((p) => p.id !== id)
        this.profiles.set(updatedProfiles)
        this.saveProfiles()

        // If deleting current profile, switch to first available or null
        if (this.currentProfile()?.id === id) {
            const firstProfile = updatedProfiles.length > 0 ? updatedProfiles[0] : null
            this.currentProfile.set(firstProfile)
            this.saveCurrentProfile()
        }
    }

    setCurrentProfile(id: string | null): void {
        if (id === null) {
            this.currentProfile.set(null)
        } else {
            const profile = this.profiles().find((p) => p.id === id)
            if (!profile) {
                throw new Error('Profile not found')
            }
            this.currentProfile.set(profile)
        }
        this.saveCurrentProfile()
    }

    getProfileById(id: string): SettingsProfile | undefined {
        return this.profiles().find((p) => p.id === id)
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
}
