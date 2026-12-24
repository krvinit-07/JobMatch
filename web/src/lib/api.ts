import type {
  AnalyticsSummary,
  ApplicationStatus,
  AppUser,
  AuthResponse,
  JobApplication,
  ResumeData,
} from "./types";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const detail =
      data && typeof data === "object" && "detail" in data
        ? String(data.detail)
        : `Request failed (${res.status})`;
    throw new Error(detail);
  }
  return data as T;
}

export const api = {
  register(payload: {
    full_name: string;
    email: string;
    password: string;
  }): Promise<AuthResponse> {
    return request<AuthResponse>("/api/v1/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }): Promise<AuthResponse> {
    return request<AuthResponse>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  getMe(token: string): Promise<AppUser> {
    return request<AppUser>("/api/v1/auth/me", {}, token);
  },

  uploadResume(token: string, file: File): Promise<ResumeData> {
    const form = new FormData();
    form.append("file", file);
    return request<ResumeData>(
      "/api/v1/resumes/upload",
      { method: "POST", body: form },
      token,
    );
  },

  getLatestResume(token: string): Promise<ResumeData | null> {
    return request<ResumeData | null>("/api/v1/resumes/latest", {}, token);
  },

  listJobs(token: string): Promise<JobApplication[]> {
    return request<JobApplication[]>("/api/v1/jobs", {}, token);
  },

  createJob(
    token: string,
    payload: {
      company: string;
      role_title: string;
      source_url?: string;
      raw_posting: string;
      status: ApplicationStatus;
    },
  ): Promise<JobApplication> {
    return request<JobApplication>(
      "/api/v1/jobs",
      { method: "POST", body: JSON.stringify(payload) },
      token,
    );
  },

  updateJobStatus(
    token: string,
    jobId: number,
    status: ApplicationStatus,
  ): Promise<JobApplication> {
    return request<JobApplication>(
      `/api/v1/jobs/${jobId}/status`,
      { method: "PATCH", body: JSON.stringify({ status }) },
      token,
    );
  },

  getAnalytics(token: string): Promise<AnalyticsSummary> {
    return request<AnalyticsSummary>("/api/v1/analytics/summary", {}, token);
  },
};
