"use client";

import { io, type Socket } from "socket.io-client";

function getRealtimeUrl() {
  if (process.env.NEXT_PUBLIC_REALTIME_URL) {
    return process.env.NEXT_PUBLIC_REALTIME_URL;
  }

  if (process.env.NEXT_PUBLIC_API_ORIGIN) {
    return `${process.env.NEXT_PUBLIC_API_ORIGIN.replace(/\/+$/, "")}/realtime`;
  }

  const apiUrl =
    process.env.NEXT_PUBLIC_API_URL ??
    process.env.NEXT_PUBLIC_API_BASE_URL ??
    "http://localhost:3000/api";

  return `${apiUrl.replace(/\/api\/?$/, "").replace(/\/+$/, "")}/realtime`;
}

export type BookingRealtimeEvent = {
  bookingId: string;
  venueId?: string;
  fieldId?: string | null;
  userId?: string | null;
  ownerIds?: string[];
  status: string;
  totalPrice?: number;
  expiresAt?: string | null;
  updatedAt?: string;
};

export type SlotRealtimeEvent = {
  bookingId?: string;
  venueId?: string;
  fieldId?: string | null;
  userId?: string | null;
  ownerIds?: string[];
  slotId: string;
  status: string;
  updatedAt?: string;
};

export type PaymentRealtimeEvent = {
  bookingId: string;
  paymentId: string;
  attemptId?: string;
  venueId?: string;
  userId?: string | null;
  ownerIds?: string[];
  status: string;
  provider: string;
  paidAt?: string | null;
  updatedAt?: string;
};

let socket: Socket | null = null;

export function getRealtimeSocket() {
  if (!socket) {
    socket = io(getRealtimeUrl(), {
      transports: ["websocket"],
      withCredentials: true,
      autoConnect: true,
    });
  }

  return socket;
}

export function joinVenueRoom(venueId: string) {
  getRealtimeSocket().emit("joinVenue", { venueId });
}

export function joinFieldRoom(fieldId: string) {
  getRealtimeSocket().emit("joinField", { fieldId });
}

export function joinUserRoom(userId: string, token: string) {
  getRealtimeSocket().emit("joinUser", { userId, token });
}

export function joinOwnerRoom(ownerId: string, token: string) {
  getRealtimeSocket().emit("joinOwner", { ownerId, token });
}
