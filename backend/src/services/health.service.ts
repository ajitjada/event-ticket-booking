import mongoose from 'mongoose';

export interface HealthStatus {
  success: true;
  status: 'ok';
  service: string;
  database: 'connected' | 'disconnected';
  timestamp: string;
  uptime: number;
}

export class HealthService {
  private readonly serviceName: string;

  constructor(serviceName = 'event-ticket-booking-api') {
    this.serviceName = serviceName;
  }

  public getHealthStatus(): HealthStatus {
    return {
      success: true,
      status: 'ok',
      service: this.serviceName,
      database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    };
  }
}
