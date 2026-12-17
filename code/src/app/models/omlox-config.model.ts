export interface OmloxConfig {
    hubBaseUrl: string
    websocketUrl: string
    clientId: string
    clientSecret: string
    tokenEndpoint: string
    oauthEnabled?: boolean
    providerId?: string
    providerName?: string
    trackableId?: string
    trackableName?: string
}
