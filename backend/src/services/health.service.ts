export interface HealthStatus {
  success: true;
  status: 'ok';
  service: string;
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
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    };
  }
}
