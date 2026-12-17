import { bootstrapApplication } from '@angular/platform-browser'
import { RouteReuseStrategy, provideRouter, withPreloading, PreloadAllModules } from '@angular/router'
import { IonicRouteStrategy, provideIonicAngular } from '@ionic/angular/standalone'
import { HttpBackend, provideHttpClient, withInterceptors } from '@angular/common/http'
import { provideOmloxClient } from '@htw-dd-ikuo/omlox-client-typescript-angular'

import { routes } from './app/app.routes'
import { AppComponent } from './app/app.component'
import { Capacitor } from '@capacitor/core'
import { CapacitorHttpBackend } from './app/services/capacitor-http-backend.service'

bootstrapApplication(AppComponent, {
    providers: [
        { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
        provideIonicAngular(),
        provideRouter(routes, withPreloading(PreloadAllModules)),
        provideHttpClient(
            withInterceptors([
                (request, next) =>
                    next(
                        request.headers.get('Authorization') === ''
                            ? request.clone({ headers: request.headers.delete('Authorization') })
                            : request,
                    ),
            ]),
        ),
        provideOmloxClient({
            baseUrl: 'https://placeholder.example.com', // Placeholder URL, will be updated from config
        }),
        // Replace default backend with Capacitor Native HTTP only when on native iOS/Android
        Capacitor.isNativePlatform() ? { provide: HttpBackend, useClass: CapacitorHttpBackend } : [],
    ],
}).catch((err) => console.log(err))
