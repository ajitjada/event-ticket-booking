export type UserRole = 'user' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthData {
  user: User;
  token: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  totalSeats: number;
  availableSeats: number;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginatedEventsData {
  events: EventItem[];
  pagination: PaginationMeta;
}

export type EventSortField = 'dateTime' | 'ticketPrice' | 'name' | 'createdAt' | 'availableSeats';
export type SortOrder = 'asc' | 'desc';

export interface EventQueryParams {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: number;
  maxPrice?: number;
  page?: number;
  limit?: number;
  sortBy?: EventSortField;
  sortOrder?: SortOrder;
}

export interface CreateEventPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  totalSeats: number;
  availableSeats?: number;
}

export type UpdateEventPayload = Partial<CreateEventPayload>;

export interface PopulatedBookingEvent {
  _id: string;
  id?: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  totalSeats?: number;
  availableSeats?: number;
}

export type BookingStatus = 'confirmed' | 'cancelled';

export interface BookingItem {
  id: string;
  user: string;
  event: PopulatedBookingEvent | string | null;
  tickets: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt?: string;
}

export interface BookingActionData {
  booking: BookingItem;
  availableSeats: number;
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}
