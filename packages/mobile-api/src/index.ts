export type UserRole = "tenant" | "property_admin" | "admin" | "corporate" | "partner" | "client";

export interface UserPublic {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface AuthResponse {
  token: string;
  user: UserPublic;
}

export interface TenantInvoice {
  id: string;
  invoice_number: string;
  purpose: string;
  property_name: string;
  issued_date: string;
  due_date: string;
  amount_due: string;
  amount_paid: string;
  outstanding: string;
  status: string;
  online_payment_configured: boolean;
  latest_gateway_status: string | null;
  receipt_number: string | null;
}

export interface EligibleStay {
  tenancy_id: string;
  property_name: string;
  stay_start: string;
  stay_end: string;
  review_id: string | null;
  rating: number | null;
  review_text: string | null;
  moderation_status: string | null;
}

export interface CheckoutOrder {
  configured: boolean;
  message: string;
  gateway_order_id: string | null;
  provider_order_id: string | null;
  key_id: string | null;
  amount_subunits: number | null;
  currency: string | null;
  invoice_number: string | null;
  purpose: string | null;
  provider: string;
}

export interface CheckoutVerification {
  gateway_order_id: string;
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface PaymentVerificationResult {
  status: string;
  message: string;
  receipt_number: string | null;
}

export interface BookingHistoryItem { status: string; at: string; note?: string | null }
export interface BookingApplication {
  id: string;
  reference: string;
  property_name: string;
  ownership_type: string;
  offering_name: string;
  intended_check_in: string;
  expected_checkout: string | null;
  full_name: string;
  email: string;
  mobile: string;
  message: string | null;
  status: string;
  created_at: string;
  history: BookingHistoryItem[];
}

export type ReportValue = string | number | boolean | null;
export interface ReportColumn { key: string; label: string; kind: string }
export interface ReportSection { title: string; columns: ReportColumn[]; rows: Record<string, ReportValue>[]; total_rows: number }
export interface ReportPreview {
  type: string;
  title: string;
  context: string;
  period: { from: string; to: string };
  currency: string;
  generated_at: string;
  summary: Record<string, string | number>;
  sections: ReportSection[];
}

export class ApiError extends Error {
  constructor(message: string, public readonly status: number, public readonly details?: unknown) {
    super(message);
    this.name = "ApiError";
  }
}

export interface ApiClientOptions {
  baseUrl: string;
  getAccessToken: () => string | null | Promise<string | null>;
  onUnauthorized?: () => void | Promise<void>;
  timeoutMs?: number;
}

function errorMessage(detail: unknown): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((item) => errorMessage(item)).join(" ");
  if (detail && typeof detail === "object" && "msg" in detail && typeof detail.msg === "string") return detail.msg;
  return "The server could not complete this request.";
}

export function resolveApiBaseUrl(options: { configured?: string; development: boolean; platform: "android" | "ios" | "web" }): string {
  const configured = options.configured?.trim().replace(/\/$/, "");
  if (!options.development) {
    if (!configured || !configured.startsWith("https://")) throw new Error("Production mobile builds require an HTTPS EXPO_PUBLIC_API_URL.");
    return configured.endsWith("/api") ? configured : `${configured}/api`;
  }
  if (configured) return configured.endsWith("/api") ? configured : `${configured}/api`;
  return options.platform === "android" ? "http://10.0.2.2:8000/api" : "http://127.0.0.1:8000/api";
}

export class ApiClient {
  private readonly baseUrl: string;
  private readonly getAccessToken: ApiClientOptions["getAccessToken"];
  private readonly onUnauthorized?: ApiClientOptions["onUnauthorized"];
  private readonly timeoutMs: number;

  constructor(options: ApiClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/$/, "");
    this.getAccessToken = options.getAccessToken;
    this.onUnauthorized = options.onUnauthorized;
    this.timeoutMs = options.timeoutMs ?? 15000;
  }

  async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
    const token = await this.getAccessToken();
    try {
      const response = await fetch(`${this.baseUrl}${path.startsWith("/") ? path : `/${path}`}`, {
        ...init,
        signal: controller.signal,
        headers: {
          Accept: "application/json",
          ...(init.body ? { "Content-Type": "application/json" } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...init.headers,
        },
      });
      const contentType = response.headers.get("content-type") || "";
      const payload: unknown = contentType.includes("application/json") ? await response.json() : await response.text();
      if (!response.ok) {
        if (response.status === 401) await this.onUnauthorized?.();
        const detail = payload && typeof payload === "object" && "detail" in payload ? payload.detail : payload;
        throw new ApiError(errorMessage(detail), response.status, detail);
      }
      return payload as T;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (error instanceof Error && error.name === "AbortError") throw new ApiError("The request timed out. Pull to refresh and try again.", 0);
      throw new ApiError("You appear to be offline. Check your connection and try again.", 0, error);
    } finally { clearTimeout(timeout); }
  }

  async download<T>(path: string, destination: string, downloader: (url: string, destination: string, options: { headers: Record<string, string> }) => Promise<T>): Promise<T> {
    const token = await this.getAccessToken();
    if (!token) throw new ApiError("Your session has expired. Sign in again.", 401);
    return downloader(`${this.baseUrl}${path.startsWith("/") ? path : `/${path}`}`, destination, { headers: { Authorization: `Bearer ${token}` } });
  }

  login(email: string, password: string) { return this.request<AuthResponse>("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }); }
  me() { return this.request<UserPublic>("/auth/me"); }
  tenantInvoices() { return this.request<TenantInvoice[]>("/tenant/invoices"); }
  tenantStays() { return this.request<EligibleStay[]>("/tenant/review-eligibility"); }
  createTenantCheckout(invoiceId: string) { return this.request<CheckoutOrder>(`/tenant/invoices/${encodeURIComponent(invoiceId)}/checkout`, { method: "POST" }); }
  verifyCheckout(body: CheckoutVerification) { return this.request<PaymentVerificationResult>("/payments/razorpay/verify", { method: "POST", body: JSON.stringify(body) }); }
  bookings() { return this.request<BookingApplication[]>("/operations/booking-applications"); }
  updateBooking(id: string, action: "UNDER_REVIEW" | "ACCEPT" | "REJECT" | "CANCEL", note?: string) { return this.request<BookingApplication>(`/operations/booking-applications/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ action, note }) }); }
  report(type: "occupancy" | "tenant-stays" | "rent-collection" | "payments" | "booking-requests") { return this.request<ReportPreview>(`/reports/${type}/preview`); }
}

export function formatMoney(value: string | number | null | undefined, currency = "INR"): string {
  const raw = String(value ?? "0").trim();
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(raw);
  if (!match) return currency === "INR" ? "INR 0.00" : `${currency} 0.00`;
  const sign = match[1] ?? "";
  const digits = (match[2] ?? "0").replace(/^0+(?=\d)/, "");
  const fraction = (match[3] ?? "").padEnd(2, "0");
  const lastThree = digits.slice(-3);
  const leading = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  const grouped = leading ? `${leading},${lastThree}` : lastThree;
  return `${currency === "INR" ? "₹" : currency} ${sign}${grouped}.${fraction}`;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "Not recorded";
  const parsed = new Date(value.includes("T") ? value : `${value}T00:00:00`);
  return Number.isNaN(parsed.valueOf()) ? value : parsed.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function sentenceCase(value: string | null | undefined): string {
  const text = (value || "").replaceAll("_", " ").toLowerCase();
  return text ? text[0]!.toUpperCase() + text.slice(1) : "Unknown";
}
