import { signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { of, Subject } from 'rxjs'
import { OmloxProvidersService, OmloxTrackablesService } from '@htw-dd-ikuo/omlox-client-typescript-angular'
import { AuthService } from './auth.service'
import { ConfigService } from './config.service'
import { OmloxRestService } from './omlox-rest.service'
import { WebSocketService } from './websocket.service'
import { OmloxConfig } from '../models'

describe('optional hub authentication', () => {
    const config: OmloxConfig = {
        hubBaseUrl: 'https://hub.example',
        websocketUrl: 'wss://hub.example/ws',
        clientId: 'client',
        clientSecret: 'secret',
        tokenEndpoint: 'https://hub.example/token',
        providerId: 'provider',
    }
    let activeConfig: ReturnType<typeof signal<OmloxConfig | null>>
    let auth: jasmine.SpyObj<AuthService>
    let providers: jasmine.SpyObj<OmloxProvidersService>
    let trackables: jasmine.SpyObj<OmloxTrackablesService>

    beforeEach(() => {
        activeConfig = signal<OmloxConfig | null>(config)
        auth = jasmine.createSpyObj<AuthService>('AuthService', ['getToken'])
        providers = jasmine.createSpyObj<OmloxProvidersService>('OmloxProvidersService', [
            'setBearerToken',
            'getProvider',
        ])
        trackables = jasmine.createSpyObj<OmloxTrackablesService>('OmloxTrackablesService', ['setBearerToken'])
        providers.getProvider.and.returnValue(of())
        auth.getToken.and.returnValue(of('access-token'))
        TestBed.configureTestingModule({
            providers: [
                { provide: AuthService, useValue: auth },
                {
                    provide: ConfigService,
                    useValue: {
                        config: activeConfig,
                        isConfigured: signal(false),
                        getWebSocketUrl: () => activeConfig()?.websocketUrl,
                    },
                },
                { provide: OmloxProvidersService, useValue: providers },
                { provide: OmloxTrackablesService, useValue: trackables },
            ],
        })
    })

    it('sets and clears REST bearer tokens when switching authentication modes', () => {
        const rest = TestBed.inject(OmloxRestService)
        rest.checkLocationProvider('provider').subscribe()
        expect(providers.setBearerToken).toHaveBeenCalledWith('access-token')

        activeConfig.set({ ...config, oauthEnabled: false })
        rest.checkLocationProvider('provider').subscribe()
        expect(auth.getToken).toHaveBeenCalledTimes(1)
        expect(providers.setBearerToken).toHaveBeenCalledWith(null)
        expect(trackables.setBearerToken).toHaveBeenCalledWith(null)
    })

    it('sends WebSocket operations with or without a token according to the profile', () => {
        const service = TestBed.inject(WebSocketService)
        const socket = jasmine.createSpyObj<WebSocket>('WebSocket', ['send', 'close'], {
            readyState: WebSocket.OPEN,
        })
        service['ws'] = socket

        service.subscribe('locations', { crs: 'EPSG:4326' })
        service.unsubscribe(1)
        expect(JSON.parse(socket.send.calls.argsFor(0)[0] as string).params.token).toBe('access-token')
        expect(JSON.parse(socket.send.calls.argsFor(1)[0] as string).params.token).toBe('access-token')

        activeConfig.set({ ...config, oauthEnabled: false })
        service.subscribe('locations', { crs: 'EPSG:4326' })
        service.unsubscribe(2)
        expect(JSON.parse(socket.send.calls.argsFor(2)[0] as string).params).toEqual({ crs: 'EPSG:4326' })
        expect(JSON.parse(socket.send.calls.argsFor(3)[0] as string).params).toBeUndefined()
        expect(auth.getToken).toHaveBeenCalledTimes(2)
    })

    it('does not send a WebSocket subscription when OAuth fails', () => {
        const result = new Subject<string>()
        auth.getToken.and.returnValue(result)
        const service = TestBed.inject(WebSocketService)
        const socket = jasmine.createSpyObj<WebSocket>('WebSocket', ['send', 'close'], {
            readyState: WebSocket.OPEN,
        })
        service['ws'] = socket
        const errors: string[] = []
        service.errors$.subscribe((error) => errors.push(error))
        service.subscribe('locations')
        result.error(new Error('invalid credentials'))
        expect(socket.send).not.toHaveBeenCalled()
        expect(errors[0]).toContain('invalid credentials')
    })

    it('replaces a connecting socket when the profile URL changes', () => {
        const socket = jasmine.createSpyObj<WebSocket>('WebSocket', ['send', 'close'], {
            readyState: WebSocket.CONNECTING,
        })
        const constructor = spyOn(window, 'WebSocket').and.returnValue(socket)
        Object.assign(constructor, { CONNECTING: 0, OPEN: 1 })
        TestBed.inject(ConfigService).isConfigured.set(true)
        TestBed.inject(WebSocketService)
        TestBed.tick()

        activeConfig.set({ ...config, websocketUrl: 'wss://other.example/ws' })
        TestBed.tick()

        expect(socket.close).toHaveBeenCalled()
        expect(constructor).toHaveBeenCalledWith('wss://other.example/ws')
    })
})
