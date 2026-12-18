import { Injectable } from '@angular/core'
import {
    HttpBackend,
    HttpRequest,
    HttpResponse,
    HttpEvent,
    HttpHeaders,
    HttpErrorResponse,
} from '@angular/common/http'
import { Observable, from, throwError } from 'rxjs'
import { catchError, switchMap } from 'rxjs/operators'
import { CapacitorHttp, HttpOptions, HttpResponse as CapacitorHttpResponse } from '@capacitor/core'

@Injectable()
export class CapacitorHttpBackend implements HttpBackend {
    handle(req: HttpRequest<any>): Observable<HttpEvent<any>> {
        // Convert Angular headers to a plain object
        const headers: Record<string, string> = {}
        req.headers.keys().forEach((key) => {
            headers[key] = req.headers.get(key) || ''
        })

        // Execute via Capacitor Native HTTP directly
        const nativeRequest = this.nativeRequest({
            method: req.method,
            url: req.urlWithParams,
            headers: headers,
            data: req.body,
        })

        return from(nativeRequest).pipe(
            catchError((error: unknown) =>
                throwError(
                    () =>
                        new HttpErrorResponse({
                            status: 0,
                            statusText: 'Network Error',
                            url: req.urlWithParams,
                            error: new Error(
                                `Network request failed: ${error instanceof Error ? error.message : String(error)}`,
                            ),
                        }),
                ),
            ),
            switchMap((res) => {
                // Check if the status code indicates an error
                if (res.status >= 400) {
                    console.log(`CapacitorHttpBackend: HTTP error ${res.status} for ${req.url}`)

                    // Create and throw an HttpErrorResponse for error status codes
                    const error = new HttpErrorResponse({
                        error: res.data,
                        headers: new HttpHeaders(res.headers),
                        status: res.status,
                        statusText: this.getStatusText(res.status),
                        url: res.url,
                    })

                    return throwError(() => error)
                }

                // Return successful response
                return [
                    new HttpResponse({
                        body: res.data,
                        status: res.status,
                        headers: new HttpHeaders(res.headers),
                        url: res.url,
                    }),
                ]
            }),
        )
    }

    protected nativeRequest(options: HttpOptions): Promise<CapacitorHttpResponse> {
        return CapacitorHttp.request(options)
    }

    private getStatusText(status: number): string {
        const statusTexts: Record<number, string> = {
            200: 'OK',
            201: 'Created',
            204: 'No Content',
            400: 'Bad Request',
            401: 'Unauthorized',
            403: 'Forbidden',
            404: 'Not Found',
            405: 'Method Not Allowed',
            409: 'Conflict',
            422: 'Unprocessable Entity',
            500: 'Internal Server Error',
            502: 'Bad Gateway',
            503: 'Service Unavailable',
            504: 'Gateway Timeout',
        }
        return statusTexts[status] || `HTTP ${status}`
    }
}
