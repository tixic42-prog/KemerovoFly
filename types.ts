export enum FlightStatus {
  SCHEDULED = 'По расписанию',
  DELAYED = 'Задерживается',
  LANDED = 'Прибыл',
  CANCELLED = 'Отменен',
  APPROACHING = 'На подлете'
}

export interface Flight {
  id: string;
  flightNumber: string;
  airline: string;
  origin: string;
  scheduledTime: Date; // The original scheduled time
  estimatedTime: Date; // The updated time (changes if delayed)
  status: FlightStatus;
  terminal: string;
  gate?: string;
}

export interface Notification {
  id: string;
  message: string;
  type: 'warning' | 'info' | 'success';
  timestamp: Date;
}

export interface AIAnalysis {
  isLoading: boolean;
  content: string | null;
}