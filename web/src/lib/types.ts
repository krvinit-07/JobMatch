export type ApplicationStatus =
  | "saved"
  | "applied"
  | "interview"
  | "offer"
  | "rejected";

export interface AppUser {
  id: number;
  full_name: string;
  email: string;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: AppUser;
}

export interface ResumeData {
  id: number;
  filename: string;
  extracted_skills: string[];
  text_preview: string;
  uploaded_at: string;
}

export interface JobApplication {
  id: number;
  company: string;
  role_title: string;
  source_url: string | null;
  mongo_doc_id: string | null;
  required_skills: string[];
  matched_skills: string[];
  missing_skills: string[];
  match_score: number;
  match_status: string;
  feedback: string | null;
  status: ApplicationStatus;
  created_at: string;
  updated_at: string;
}

export interface AnalyticsSummary {
  total_jobs: number;
  average_match_score: number;
  status_counts: Record<string, number>;
  top_missing_skills: { skill: string; count: number }[];
}
