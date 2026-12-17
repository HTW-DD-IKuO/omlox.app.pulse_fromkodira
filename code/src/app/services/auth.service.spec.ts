import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import { AuthService } from './auth.service'
import { ConfigService } from './config.service'
import { OmloxConfig } from '../models'

describe('hub authentication configuration', () => {
    let storage: Record<string, string>
    let auth: AuthService
    let http: HttpTestingController

    beforeEach(() => {
        storage = {}
        spyOn(Storage.prototype, 'getItem').and.callFake((key) => storage[key] ?? null)
        spyOn(Storage.prototype, 'setItem').and.callFake((key, value) => (storage[key] = value))
        spyOn(Storage.prototype, 'removeItem').and.callFake((key) => delete storage[key])
        TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] })
        auth = TestBed.inject(AuthService)
        http = TestBed.inject(HttpTestingController)
    })

    afterEach(() => http.verify())

    it('requires credentials for legacy profiles but not explicitly anonymous profiles', () => {
        const service = TestBed.inject(ConfigService)
        const config: OmloxConfig = {
            hubBaseUrl: 'https://hub.example',
            websocketUrl: 'wss://hub.example/ws',
            providerId: 'provider',
            clientId: '',
            clientSecret: '',
            tokenEndpoint: '',
        }
        service.saveConfig(config)
        expect(service.isConfigured()).toBeFalse()
        service.saveConfig({ ...config, oauthEnabled: false })
        expect(service.isConfigured()).toBeTrue()
        expect(auth.isConfigured()).toBeFalse()
    })

    it('does not reuse or store a token from a previous profile', () => {
        auth.saveCredentials({ client_id: 'first', client_secret: 'secret', token_endpoint: '/first' })
        let oldError: Error | undefined
        auth.getToken().subscribe({ error: (error) => (oldError = error) })
        const oldRequest = http.expectOne('/first')
        auth.saveCredentials({ client_id: 'second', client_secret: 'secret', token_endpoint: '/second' })
        oldRequest.flush({ access_token: 'old-token', expires_in: 3600, token_type: 'Bearer' })
        expect(oldError?.message).toContain('settings changed')
        expect(auth.hasValidToken()).toBeFalse()

        let token = ''
        auth.getToken().subscribe((value) => (token = value))
        http.expectOne('/second').flush({ access_token: 'new-token', expires_in: 3600, token_type: 'Bearer' })
        expect(token).toBe('new-token')
    })

    it('allows a retry after a failed token request', () => {
        auth.saveCredentials({ client_id: 'client', client_secret: 'secret', token_endpoint: '/token' })
        auth.getToken().subscribe({ error: () => undefined })
        http.expectOne('/token').flush('failed', { status: 401, statusText: 'Unauthorized' })
        let token = ''
        auth.getToken().subscribe((value) => (token = value))
        http.expectOne('/token').flush({ access_token: 'token', expires_in: 3600, token_type: 'Bearer' })
        expect(token).toBe('token')
    })
})
