import { TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { AlertController, ToastController } from '@ionic/angular'
import { SettingsPage } from './settings.page'
import {
    AuthService,
    ConfigService,
    HeaderService,
    LocationTrackingService,
    SettingsProfileService,
    WebSocketService,
} from '../../services'

describe('SettingsPage trackable ID', () => {
    const keys = ['omlox_settings_profiles', 'omlox_current_profile']
    let saved: (string | null)[]
    let page: SettingsPage
    let profiles: SettingsProfileService
    let config: jasmine.SpyObj<ConfigService>
    let tracking: jasmine.SpyObj<LocationTrackingService>
    let alerts: jasmine.SpyObj<AlertController>

    beforeEach(() => {
        saved = keys.map((key) => localStorage.getItem(key))
        keys.forEach((key) => localStorage.removeItem(key))
        config = jasmine.createSpyObj<ConfigService>('ConfigService', ['saveConfig'])
        tracking = jasmine.createSpyObj<LocationTrackingService>('LocationTrackingService', ['isTracking', 'stopTracking'])
        tracking.isTracking.and.returnValue(false)
        alerts = jasmine.createSpyObj<AlertController>('AlertController', ['create'])
        alerts.create.and.resolveTo({ present: async () => {} } as HTMLIonAlertElement)
        const toasts = jasmine.createSpyObj<ToastController>('ToastController', ['create'])
        toasts.create.and.resolveTo({ present: async () => {} } as HTMLIonToastElement)
        TestBed.configureTestingModule({
            imports: [SettingsPage],
            providers: [
                { provide: ConfigService, useValue: config },
                { provide: LocationTrackingService, useValue: tracking },
                { provide: AlertController, useValue: alerts },
                { provide: ToastController, useValue: toasts },
                { provide: AuthService, useValue: {} },
                { provide: HeaderService, useValue: { connectionIcon: () => '' } },
                { provide: WebSocketService, useValue: { isWebSocketConnected: () => false } },
                provideRouter([]),
            ],
        })
        profiles = TestBed.inject(SettingsProfileService)
        const fixture = TestBed.createComponent(SettingsPage)
        page = fixture.componentInstance
        fixture.detectChanges()
        expect(fixture.nativeElement.querySelector('ion-input[formControlName="trackableId"]')).not.toBeNull()
    })

    afterEach(() => {
        keys.forEach((key, index) => {
            const value = saved[index]
            if (value === null) localStorage.removeItem(key)
            else localStorage.setItem(key, value)
        })
    })

    it('loads, tracks changes to, and saves an existing trackable ID', async () => {
        const profile = profiles.currentProfile()!
        expect(page.configForm.value.trackableId).toBe(profile.config.trackableId)

        page.configForm.patchValue({ trackableId: '  existing-trackable  ' })
        expect(page.hasUnsavedChanges()).toBeTrue()
        expect(await page.saveProfile()).toBeTrue()
        expect(profiles.currentProfile()?.config.trackableId).toBe('existing-trackable')
        expect(config.saveConfig.calls.mostRecent().args[0].trackableId).toBe('existing-trackable')
        expect(page.configForm.value.trackableId).toBe('existing-trackable')
        expect(page.hasUnsavedChanges()).toBeFalse()

        const target = profiles.profiles().find((item) => item.id !== profile.id)!
        await page.onProfileChange({ detail: { value: target.id }, target: {} })
        expect(page.configForm.value.trackableId).toBe(target.config.trackableId)
    })

    it('rejects blank IDs and changes while tracking', async () => {
        page.configForm.patchValue({ trackableId: '   ' })
        expect(await page.saveProfile()).toBeFalse()
        expect(page.getFieldError('trackableId')).not.toBeNull()

        page.configForm.patchValue({ trackableId: 'existing-trackable' })
        tracking.isTracking.and.returnValue(true)
        expect(await page.saveProfile()).toBeFalse()
        expect(alerts.create.calls.mostRecent().args[0]?.message).toContain('Stop tracking')
        expect(config.saveConfig).not.toHaveBeenCalled()
    })
})
