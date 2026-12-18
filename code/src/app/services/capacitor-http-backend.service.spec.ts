import { HttpErrorResponse, HttpRequest } from '@angular/common/http'
import { HttpResponse } from '@capacitor/core'
import { CapacitorHttpBackend } from './capacitor-http-backend.service'

describe('CapacitorHttpBackend', () => {
    it('converts native network failures into informative HTTP errors', (done) => {
        class Backend extends CapacitorHttpBackend {
            protected override nativeRequest(): Promise<HttpResponse> {
                return Promise.reject(new Error('Connection refused'))
            }
        }
        const request = new HttpRequest('GET', 'http://hub.example/providers')

        new Backend().handle(request).subscribe({
            error: (error: HttpErrorResponse) => {
                expect(error.status).toBe(0)
                expect(error.statusText).toBe('Network Error')
                expect(error.error.message).toContain('Connection refused')
                done()
            },
        })
    })

    it('preserves HTTP error status codes', (done) => {
        class Backend extends CapacitorHttpBackend {
            protected override nativeRequest(): Promise<HttpResponse> {
                return Promise.resolve({
                    status: 404,
                    data: 'Not found',
                    headers: {},
                    url: 'http://hub.example/providers',
                })
            }
        }
        const request = new HttpRequest('GET', 'http://hub.example/providers')
        new Backend().handle(request).subscribe({
            error: (error: HttpErrorResponse) => {
                expect(error.status).toBe(404)
                done()
            },
        })
    })
})
