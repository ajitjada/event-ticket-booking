import { ApiResponse, AuthData, LoginPayload, RegisterPayload, User } from '../types';
import { apiClient } from './api';

export async function loginUser(payload: LoginPayload): Promise<AuthData> {
  const response = await apiClient.post<ApiResponse<AuthData>>('/auth/login', payload);
  return response.data.data;
}

export async function registerUser(payload: RegisterPayload): Promise<AuthData> {
  const response = await apiClient.post<ApiResponse<AuthData>>('/auth/register', payload);
  return response.data.data;
}

export async function fetchCurrentUser(): Promise<User> {
  const response = await apiClient.get<ApiResponse<{ user: User }>>('/auth/me');
  return response.data.data.user;
}
