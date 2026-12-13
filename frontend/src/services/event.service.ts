import {
  ApiResponse,
  CreateEventPayload,
  EventItem,
  EventQueryParams,
  PaginatedEventsData,
  UpdateEventPayload,
} from '../types';
import { apiClient } from './api';

function buildCleanQueryParams(params: EventQueryParams): Record<string, string | number> {
  const cleaned: Record<string, string | number> = {};

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) {
      continue;
    }
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed !== '') {
        cleaned[key] = trimmed;
      }
      continue;
    }
    if (typeof value === 'number' && !Number.isNaN(value)) {
      cleaned[key] = value;
    }
  }

  return cleaned;
}

export async function fetchEvents(params: EventQueryParams = {}): Promise<PaginatedEventsData> {
  const response = await apiClient.get<ApiResponse<PaginatedEventsData>>('/events', {
    params: buildCleanQueryParams(params),
  });
  return response.data.data;
}

export async function fetchEventById(id: string): Promise<EventItem> {
  const response = await apiClient.get<ApiResponse<{ event: EventItem }>>(`/events/${id}`);
  return response.data.data.event;
}

export async function createEvent(payload: CreateEventPayload): Promise<EventItem> {
  const response = await apiClient.post<ApiResponse<{ event: EventItem }>>('/events', payload);
  return response.data.data.event;
}

export async function updateEvent(id: string, payload: UpdateEventPayload): Promise<EventItem> {
  const response = await apiClient.put<ApiResponse<{ event: EventItem }>>(
    `/events/${id}`,
    payload,
  );
  return response.data.data.event;
}

export async function deleteEvent(id: string): Promise<void> {
  await apiClient.delete<ApiResponse<null>>(`/events/${id}`);
}

export async function addEventSeats(id: string, seats: number): Promise<EventItem> {
  const response = await apiClient.post<ApiResponse<{ event: EventItem }>>(
    `/events/${id}/add-seats`,
    { seats },
  );
  return response.data.data.event;
}
