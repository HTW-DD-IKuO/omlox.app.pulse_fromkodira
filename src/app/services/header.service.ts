import { Injectable, signal, computed } from '@angular/core';
import { WebSocketService } from './websocket.service';
import { NetworkService } from './network.service';
import { ConfigService } from './config.service';
import { addIcons } from 'ionicons';
import { 
  cloudOffline, sync, refresh, alertCircle, radioButtonOff, 
  checkmarkCircle, settings 
} from 'ionicons/icons';

@Injectable({
  providedIn: 'root'
})
export class HeaderService {
  readonly currentTitle = signal('omlox Hub');
  readonly showBackButton = signal(false);
  
  // Computed connection status
  readonly connectionStatus = computed(() => {
    const wsState = this.websocketService.connectionState();
    const isOnline = this.networkService.networkStatus().connected;
    
    if (!isOnline) {
      return { color: 'medium', icon: 'cloud-offline' };
    }
    
    if (!this.configService.isConfigured()) {
      return { color: 'warning', icon: 'settings' };
    }
    
    switch (wsState.status) {
      case 'connected':
        return { color: 'success', icon: 'checkmark-circle' };
      case 'connecting':
        return { color: 'primary', icon: 'sync' };
      case 'reconnecting':
        return { color: 'warning', icon: 'refresh' };
      case 'error':
        return { color: 'danger', icon: 'alert-circle' };
      default:
        return { color: 'medium', icon: 'radio-button-off' };
    }
  });

  readonly connectionIcon = computed(() => this.connectionStatus().icon);

  constructor(
    private websocketService: WebSocketService,
    private networkService: NetworkService,
    private configService: ConfigService
  ) {
    // Register all header icons
    addIcons({ 
      cloudOffline, sync, refresh, alertCircle, radioButtonOff, 
      checkmarkCircle, settings 
    });
  }

  setTitle(title: string): void {
    this.currentTitle.set(title);
  }

  setBackButton(show: boolean): void {
    this.showBackButton.set(show);
  }
}