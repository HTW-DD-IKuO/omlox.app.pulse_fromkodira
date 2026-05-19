import { Injectable, signal } from '@angular/core';
import { OmloxConfig } from '../models';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class ConfigService {
  private readonly STORAGE_KEY = 'omlox_config';
  
  // Signals for reactive config state
  readonly config = signal<OmloxConfig | null>(null);
  readonly isConfigured = signal(false);

  constructor(private authService: AuthService) {
    this.loadConfig();
  }

  private loadConfig(): void {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        const config = JSON.parse(stored) as OmloxConfig;
        this.config.set(config);
        this.isConfigured.set(this.validateConfig(config));
      }
    } catch (error) {
      console.error('Error loading config from localStorage:', error);
    }
  }

  saveConfig(config: OmloxConfig): void {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(config));
      this.config.set(config);
      this.isConfigured.set(this.validateConfig(config));
      
      // Save credentials to auth service
      this.authService.saveCredentials({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        token_endpoint: config.tokenEndpoint
      });
    } catch (error) {
      console.error('Error saving config to localStorage:', error);
      throw new Error('Failed to save configuration');
    }
  }

  updateConfig(partial: Partial<OmloxConfig>): void {
    const current = this.config();
    if (current) {
      const updated = { ...current, ...partial };
      this.saveConfig(updated);
    }
  }

  clearConfig(): void {
    try {
      localStorage.removeItem(this.STORAGE_KEY);
      this.config.set(null);
      this.isConfigured.set(false);
      this.authService.clearCredentials();
    } catch (error) {
      console.error('Error clearing config from localStorage:', error);
    }
  }

  private validateConfig(config: OmloxConfig): boolean {
    return !!(
      config.hubBaseUrl?.trim() &&
      config.websocketUrl?.trim() &&
      config.clientId?.trim() &&
      config.clientSecret?.trim() &&
      config.tokenEndpoint?.trim() &&
      config.locationProviderId?.trim()
    );
  }

  getWebSocketUrl(): string | null {
    const config = this.config();
    return config?.websocketUrl || null;
  }

  getAuthService(): AuthService {
    return this.authService;
  }

  getLocationProviderId(): string | null {
    const config = this.config();
    return config?.locationProviderId || null;
  }

  getHubBaseUrl(): string | null {
    const config = this.config();
    return config?.hubBaseUrl || null;
  }

}