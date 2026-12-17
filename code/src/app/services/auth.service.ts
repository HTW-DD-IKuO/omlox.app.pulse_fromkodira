import { Injectable, signal } from '@angular/core'
import { HttpClient, HttpHeaders } from '@angular/common/http'
import { Observable, of, throwError, timer } from 'rxjs'
import { catchError, finalize, map, shareReplay, tap } from 'rxjs/operators'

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
    private refreshInFlight: Observable<string> | null = null
    private credentialsVersion = 0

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
            if (
                this.credentials?.client_id !== credentials.client_id ||
                this.credentials?.client_secret !== credentials.client_secret ||
                this.credentials?.token_endpoint !== credentials.token_endpoint
            ) {
                this.credentialsVersion++
                this.refreshInFlight = null
                this.clearToken()
            }
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(credentials))
            this.credentials = credentials
        } catch (error) {
            console.error('Error saving credentials to localStorage:', error)
            throw new Error('Failed to save credentials')
        }
    }

    clearCredentials(): void {
        try {
            if (this.credentials || this.currentToken() || this.refreshInFlight) {
                this.credentialsVersion++
                this.refreshInFlight = null
            }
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
        if (!this.isConfigured()) {
            return throwError(() => new Error('Complete client credentials are required when OAuth is enabled'))
        }
        const token = this.currentToken()
        const expiry = this.tokenExpiry()

        // If we have a valid token, return it
        if (token && expiry && new Date() < expiry) {
            return of(token)
        }

        // If we're already refreshing, wait for that to complete
        return this.refreshInFlight || this.refreshToken()
    }

    private refreshToken(): Observable<string> {
        if (!this.credentials) {
            return throwError(() => new Error('No client credentials configured'))
        }

        const version = this.credentialsVersion

        const body = new URLSearchParams()
        body.set('grant_type', 'client_credentials')
        body.set('client_id', this.credentials.client_id)
        body.set('client_secret', this.credentials.client_secret)

        const headers = new HttpHeaders({
            'Content-Type': 'application/x-www-form-urlencoded',
        })

        const request = this.http
            .post<TokenResponse>(this.credentials.token_endpoint, body.toString(), { headers })
            .pipe(
                tap((response) => {
                    if (version !== this.credentialsVersion) {
                        throw new Error('Authentication settings changed while requesting a token')
                    }
                    const expiryTime = new Date(Date.now() + response.expires_in * 1000)

                    this.currentToken.set(response.access_token)
                    this.tokenExpiry.set(expiryTime)

                    // Store token info
                    const tokenInfo = {
                        token: response.access_token,
                        expiry: expiryTime.toISOString(),
                    }
                    localStorage.setItem(this.TOKEN_STORAGE_KEY, JSON.stringify(tokenInfo))
                }),
                map((response) => response.access_token),
                catchError((error) => {
                    console.error('Error refreshing token:', error)
                    if (version === this.credentialsVersion) this.clearToken()
                    return throwError(() => error)
                }),
                finalize(() => {
                    if (this.refreshInFlight === request) this.refreshInFlight = null
                }),
                shareReplay({ bufferSize: 1, refCount: false }),
            )
        this.refreshInFlight = request
        return request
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
            !!this.credentials?.client_id?.trim() &&
            !!this.credentials?.client_secret?.trim() &&
            !!this.credentials?.token_endpoint?.trim()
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
