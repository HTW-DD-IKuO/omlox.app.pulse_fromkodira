import { Injectable, signal } from '@angular/core'
import { HttpClient, HttpHeaders } from '@angular/common/http'
import { Observable, BehaviorSubject, throwError, timer } from 'rxjs'
import { catchError, switchMap, tap, filter } from 'rxjs/operators'

export interface TokenResponse {
    access_token: string
    token_type: string
    expires_in: number
    scope?: string
}

export interface ClientCredentials {
    client_id: string
    client_secret: string
    token_endpoint: string
}

@Injectable({
    providedIn: 'root',
})
export class AuthService {
    private readonly STORAGE_KEY = 'omlox_credentials'
    private readonly TOKEN_STORAGE_KEY = 'omlox_token_info'

    private currentToken = signal<string | null>(null)
    private tokenExpiry = signal<Date | null>(null)
    private isRefreshing = false
    private refreshSubject = new BehaviorSubject<string | null>(null)

    private credentials: ClientCredentials | null = null

    constructor(private http: HttpClient) {
        this.loadStoredCredentials()
        this.loadStoredToken()
        this.startTokenExpiryCheck()
    }

    private loadStoredCredentials(): void {
        try {
            const stored = localStorage.getItem(this.STORAGE_KEY)
            if (stored) {
                this.credentials = JSON.parse(stored)
            }
        } catch (error) {
            console.error('Error loading credentials from localStorage:', error)
        }
    }

    private loadStoredToken(): void {
        try {
            const stored = localStorage.getItem(this.TOKEN_STORAGE_KEY)
            if (stored) {
                const tokenInfo = JSON.parse(stored)
                this.currentToken.set(tokenInfo.token)
                this.tokenExpiry.set(new Date(tokenInfo.expiry))

                // Check if token is still valid
                if (new Date() >= new Date(tokenInfo.expiry)) {
                    this.clearToken()
                }
            }
        } catch (error) {
            console.error('Error loading token from localStorage:', error)
        }
    }

    saveCredentials(credentials: ClientCredentials): void {
        try {
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(credentials))
            this.credentials = credentials
        } catch (error) {
            console.error('Error saving credentials to localStorage:', error)
            throw new Error('Failed to save credentials')
        }
    }

    clearCredentials(): void {
        try {
            localStorage.removeItem(this.STORAGE_KEY)
            localStorage.removeItem(this.TOKEN_STORAGE_KEY)
            this.credentials = null
            this.currentToken.set(null)
            this.tokenExpiry.set(null)
        } catch (error) {
            console.error('Error clearing credentials from localStorage:', error)
        }
    }

    getToken(): Observable<string> {
        const token = this.currentToken()
        const expiry = this.tokenExpiry()

        // If we have a valid token, return it
        if (token && expiry && new Date() < expiry) {
            return new Observable((observer) => {
                observer.next(token)
                observer.complete()
            })
        }

        // If we're already refreshing, wait for that to complete
        if (this.isRefreshing) {
            return this.refreshSubject
                .asObservable()
                .pipe(filter((token) => token !== null)) as Observable<string>
        }

        // Otherwise, get a new token
        return this.refreshToken()
    }

    private refreshToken(): Observable<string> {
        if (!this.credentials) {
            return throwError(() => new Error('No client credentials configured'))
        }

        this.isRefreshing = true

        const body = new URLSearchParams()
        body.set('grant_type', 'client_credentials')
        body.set('client_id', this.credentials.client_id)
        body.set('client_secret', this.credentials.client_secret)

        const headers = new HttpHeaders({
            'Content-Type': 'application/x-www-form-urlencoded',
        })

        return this.http
            .post<TokenResponse>(this.credentials.token_endpoint, body.toString(), { headers })
            .pipe(
                tap((response) => {
                    const expiryTime = new Date(Date.now() + response.expires_in * 1000)

                    this.currentToken.set(response.access_token)
                    this.tokenExpiry.set(expiryTime)

                    // Store token info
                    const tokenInfo = {
                        token: response.access_token,
                        expiry: expiryTime.toISOString(),
                    }
                    localStorage.setItem(this.TOKEN_STORAGE_KEY, JSON.stringify(tokenInfo))

                    this.refreshSubject.next(response.access_token)
                }),
                switchMap(
                    (response) =>
                        new Observable<string>((observer) => {
                            observer.next(response.access_token)
                            observer.complete()
                        }),
                ),
                catchError((error) => {
                    console.error('Error refreshing token:', error)
                    this.clearToken()
                    return throwError(() => error)
                }),
                tap(() => {
                    this.isRefreshing = false
                }),
            )
    }

    private clearToken(): void {
        this.currentToken.set(null)
        this.tokenExpiry.set(null)
        localStorage.removeItem(this.TOKEN_STORAGE_KEY)
    }

    private startTokenExpiryCheck(): void {
        // Check token expiry every 30 seconds
        timer(30000, 30000).subscribe(() => {
            const expiry = this.tokenExpiry()
            if (expiry && new Date() >= expiry) {
                this.clearToken()
            }
        })
    }

    isConfigured(): boolean {
        return (
            !!this.credentials?.client_id &&
            !!this.credentials?.client_secret &&
            !!this.credentials?.token_endpoint
        )
    }

    getCredentials(): ClientCredentials | null {
        return this.credentials
    }

    hasValidToken(): boolean {
        const token = this.currentToken()
        const expiry = this.tokenExpiry()
        return !!token && !!expiry && new Date() < expiry
    }
}
