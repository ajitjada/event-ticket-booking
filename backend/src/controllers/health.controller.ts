import { Request, Response } from 'express';
import { HealthService } from '../services/health.service';

export class HealthController {
  private readonly healthService: HealthService;

  constructor(healthService: HealthService = new HealthService()) {
    this.healthService = healthService;
  }

  public getHealth = (_req: Request, res: Response): void => {
    const healthStatus = this.healthService.getHealthStatus();
    res.status(200).json(healthStatus);
  };
}
