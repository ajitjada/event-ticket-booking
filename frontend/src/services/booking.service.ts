import { ApiResponse, BookingActionData, BookingItem } from '../types';
import { apiClient } from './api';

export async function createBooking(
  eventId: string,
  tickets: number,
): Promise<BookingActionData> {
  const response = await apiClient.post<ApiResponse<BookingActionData>>('/bookings', {
    eventId,
    tickets,
  });
  return response.data.data;
}

export async function fetchMyBookings(): Promise<BookingItem[]> {
  const response = await apiClient.get<ApiResponse<{ bookings: BookingItem[] }>>('/bookings');
  return response.data.data.bookings;
}

export async function fetchBookingById(id: string): Promise<BookingItem> {
  const response = await apiClient.get<ApiResponse<{ booking: BookingItem }>>(`/bookings/${id}`);
  return response.data.data.booking;
}

export async function cancelBooking(id: string): Promise<BookingActionData> {
  const response = await apiClient.patch<ApiResponse<BookingActionData>>(
    `/bookings/${id}/cancel`,
  );
  return response.data.data;
}
