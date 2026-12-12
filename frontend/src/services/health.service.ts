import { apiClient } from './api';

export interface HealthResponse {
  success: boolean;
  status: string;
  service: string;
  timestamp: string;
  uptime: number;
}

export async function fetchHealthStatus(): Promise<HealthResponse> {
  const response = await apiClient.get<HealthResponse>('/health');
  return response.data;
}
