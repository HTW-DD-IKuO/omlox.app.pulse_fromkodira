import { Injectable } from '@angular/core'
import { HttpBackend, HttpRequest, HttpResponse, HttpEvent, HttpHeaders } from '@angular/common/http'
import { Observable, from } from 'rxjs'
import { map } from 'rxjs/operators'
import { CapacitorHttp } from '@capacitor/core'

@Injectable()
export class CapacitorHttpBackend implements HttpBackend {
  handle(req: HttpRequest<any>): Observable<HttpEvent<any>> {
    // Convert Angular headers to a plain object
    const headers: Record<string, string> = {}
    req.headers.keys().forEach((key) => {
      headers[key] = req.headers.get(key) || ''
    })

    // Execute via Capacitor Native HTTP directly
    const nativeRequest = CapacitorHttp.request({
      method: req.method,
      url: req.urlWithParams,
      headers: headers,
      data: req.body,
    })

    return from(nativeRequest).pipe(
      map((res) => {
        return new HttpResponse({
          body: res.data,
          status: res.status,
          headers: new HttpHeaders(res.headers),
          url: res.url,
        })
      }),
    )
  }
}
