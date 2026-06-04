import { OmloxConfig } from './omlox-config.model'

export interface SettingsProfile {
    id: string
    name: string
    config: OmloxConfig
    createdAt: Date
    updatedAt: Date
}

export interface SettingsProfileCreateRequest {
    name: string
    config: OmloxConfig
}
