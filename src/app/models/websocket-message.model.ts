export interface WebSocketSubscribeRequest {
  event: 'subscribe';
  topic: string;
  params?: {
    crs?: string;
    token?: string;
    [key: string]: any;
  };
}

export interface WebSocketUnsubscribeRequest {
  event: 'unsubscribe';
  subscription_id: number;
  params?: {
    token?: string;
    [key: string]: any;
  };
}

export interface WebSocketSubscribedResponse {
  event: 'subscribed';
  topic: string;
  subscription_id: number;
}

export interface WebSocketUnsubscribedResponse {
  event: 'unsubscribed';
  topic: string;
  subscription_id: number;
}

export interface WebSocketErrorResponse {
  event: 'error';
  description: string;
  code: number;
}

export interface WebSocketMessageResponse {
  event: 'message';
  topic: string;
  subscription_id: number;
  payload: any[];
  timestamp?: string;
}

export type WebSocketMessage = 
  | WebSocketSubscribeRequest 
  | WebSocketUnsubscribeRequest 
  | WebSocketSubscribedResponse 
  | WebSocketUnsubscribedResponse 
  | WebSocketErrorResponse 
  | WebSocketMessageResponse;

export interface Subscription {
  id: number;
  topic: string;
  params?: any;
  color: string;
  active: boolean;
}

export interface EventLogEntry {
  id: string;
  timestamp: Date;
  event: string;
  topic?: string;
  subscription_id?: number;
  rawMessage: WebSocketMessage;
  color?: string;
}