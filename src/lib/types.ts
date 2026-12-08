export type Role = "host" | "breakout";

export interface SessionRow {
  id: string;
  zoomMeetingId: string;
  joinUrl: string;
  passcode: string | null;
  startAt: number;
  endAt: number;
  status: "active" | "cancelled";
  createdAt: number;
}

export interface BookingRow {
  id: string;
  sessionId: string;
  title: string;
  organizerName: string;
  contact: string;
  participantEmails: string[];
  startAt: number;
  endAt: number;
  role: Role;
  status: "active" | "cancelled";
  createdAt: number;
}

/** Data yang aman ditampilkan ke publik (tanpa host key / token). */
export interface PublicBooking {
  id: string;
  title: string;
  organizerName: string;
  contact: string;
  startAt: number;
  endAt: number;
  role: Role;
  sessionId: string;
  joinUrl: string;
  hostTitle: string;
  hostContact: string;
}
