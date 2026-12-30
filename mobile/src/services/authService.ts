import { api } from "./api";
import { AuthSession } from "@/types";

export interface RegisterPayload {
  phone_number: string;
  first_name: string;
  last_name: string;
  email: string;
  role: "customer" | "rider";
  password: string;
  bike_number?: string;
}

export const register = async (payload: RegisterPayload): Promise<AuthSession> => {
  const response = await api.post("/auth/register/", payload);
  return response.data;
};

export const requestOtp = async (phone_number: string) => {
  const response = await api.post("/auth/otp/request/", { phone_number });
  return response.data as { phone_number: string; otp_code: string; message: string };
};

export const verifyOtp = async (phone_number: string, otp_code: string): Promise<AuthSession> => {
  const response = await api.post("/auth/otp/verify/", { phone_number, otp_code });
  return response.data;
};

export const getProfile = async () => {
  const response = await api.get("/auth/me/");
  return response.data;
};

export const toggleRiderStatus = async (payload: {
  is_online: boolean;
  current_lat: number;
  current_lng: number;
}) => {
  const response = await api.post("/auth/rider/toggle-status/", payload);
  return response.data;
};

export interface RiderDocument {
  id: number; kind: "identity" | "bike"; file: string; status: "pending" | "approved" | "rejected"; review_notes: string; uploaded_at: string;
}

export const listRiderDocuments = async () => (await api.get("/auth/rider/documents/")).data as RiderDocument[];
export const uploadRiderDocument = async (kind: RiderDocument["kind"], file: { uri: string; name: string; mimeType?: string }) => {
  const data = new FormData();
  data.append("kind", kind);
  data.append("file", { uri: file.uri, name: file.name, type: file.mimeType || "application/octet-stream" } as unknown as Blob);
  return (await api.post("/auth/rider/documents/", data, { headers: { "Content-Type": "multipart/form-data" } })).data as RiderDocument;
};

export const registerPushToken = async (token: string) => api.post("/auth/push-token/", { token });
