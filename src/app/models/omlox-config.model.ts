export interface OmloxConfig {
  hubBaseUrl: string;
  websocketUrl: string;
  authToken: string;
  trackableId: string;
  gpsIntervalSeconds: number;
}

export const DEFAULT_CONFIG: Partial<OmloxConfig> = {
  gpsIntervalSeconds: 5
};