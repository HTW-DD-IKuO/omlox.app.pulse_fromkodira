import { Injectable, signal } from '@angular/core';
import { OmloxConfig, DEFAULT_CONFIG } from '../models';

@Injectable({
  providedIn: 'root'
})
export class ConfigService {
  private readonly STORAGE_KEY = 'omlox_config';
  
  // Signals for reactive config state
  readonly config = signal<OmloxConfig | null>(null);
  readonly isConfigured = signal(false);

  constructor() {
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
      // Merge with defaults
      const fullConfig: OmloxConfig = {
        ...DEFAULT_CONFIG,
        ...config
      } as OmloxConfig;

      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(fullConfig));
      this.config.set(fullConfig);
      this.isConfigured.set(this.validateConfig(fullConfig));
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
    } catch (error) {
      console.error('Error clearing config from localStorage:', error);
    }
  }

  private validateConfig(config: OmloxConfig): boolean {
    return !!(
      config.hubBaseUrl?.trim() &&
      config.websocketUrl?.trim() &&
      config.authToken?.trim() &&
      config.trackableId?.trim() &&
      config.gpsIntervalSeconds > 0
    );
  }

  getWebSocketUrl(): string | null {
    const config = this.config();
    return config?.websocketUrl || null;
  }

  getAuthToken(): string | null {
    const config = this.config();
    return config?.authToken || null;
  }

  getTrackableId(): string | null {
    const config = this.config();
    return config?.trackableId || null;
  }

  getHubBaseUrl(): string | null {
    const config = this.config();
    return config?.hubBaseUrl || null;
  }

  getGpsInterval(): number {
    const config = this.config();
    return config?.gpsIntervalSeconds || DEFAULT_CONFIG.gpsIntervalSeconds!;
  }
}