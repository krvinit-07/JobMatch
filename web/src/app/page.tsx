"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type {
  AnalyticsSummary,
  ApplicationStatus,
  AppUser,
  JobApplication,
  ResumeData,
} from "@/lib/types";

const TOKEN_KEY = "jobmatch_web_jwt";

function MatchRing({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const r = 21;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;
  const stroke = clamped >= 70 ? "#059669" : clamped >= 40 ? "#2563eb" : "#e11d48";
  return (
    <div className="jm-ring">
      <svg width="54" height="54" viewBox="0 0 54 54">
        <circle cx="27" cy="27" r={r} fill="none" stroke="#e2e8f0" strokeWidth="5" />
        <circle
          cx="27"
          cy="27"
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth="5"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <span className="jm-ring-text">{Math.round(clamped)}%</span>
    </div>
  );
}

export default function HomePage() {
  const [jwt, setJwt] = useState<string | null>(null);
  const [user, setUser] = useState<AppUser | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [resume, setResume] = useState<ResumeData | null>(null);
  const [jobs, setJobs] = useState<JobApplication[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Pipeline UI controls
  const [statusFilter, setStatusFilter] = useState<"all" | ApplicationStatus>("all");
  const [showAddJob, setShowAddJob] = useState(false);

  const [company, setCompany] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [rawPosting, setRawPosting] = useState("");

  const refreshAll = useCallback(async (token: string) => {
    const [latestResume, jobList, summary] = await Promise.all([
      api.getLatestResume(token),
      api.listJobs(token),
      api.getAnalytics(token),
    ]);
    setResume(latestResume);
    setJobs(jobList);
    setAnalytics(summary);
  }, []);

  useEffect(() => {
    const saved = window.localStorage.getItem(TOKEN_KEY);
    if (!saved) return;
    api
      .getMe(saved)
      .then((me) => {
        setJwt(saved);
        setUser(me);
      })
      .catch(() => window.localStorage.removeItem(TOKEN_KEY));
  }, []);

  useEffect(() => {
    if (!jwt) return;
    refreshAll(jwt).catch((err: Error) => setError(err.message));
  }, [jwt, refreshAll]);

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthLoading(true);
    setError(null);
    try {
      const res =
        authMode === "register"
          ? await api.register({ full_name: fullName, email, password })
          : await api.login({ email, password });
      window.localStorage.setItem(TOKEN_KEY, res.access_token);
      setJwt(res.access_token);
      setUser(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setAuthLoading(false);
    }
  }

  function handleLogout() {
    window.localStorage.removeItem(TOKEN_KEY);
    setJwt(null);
    setUser(null);
    setResume(null);
    setJobs([]);
    setAnalytics(null);
  }

  async function runAction(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Operation failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleResumeUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !jwt) return;
    await runAction(async () => {
      await api.uploadResume(jwt, file);
      await refreshAll(jwt);
      setTimeout(() => {
        refreshAll(jwt).catch(() => undefined);
      }, 600);
    });
  }

  async function handleAddJob(e: React.FormEvent) {
    e.preventDefault();
    if (!jwt) return;
    await runAction(async () => {
      await api.createJob(jwt, {
        company,
        role_title: roleTitle,
        source_url: sourceUrl || undefined,
        raw_posting: rawPosting,
        status: "saved",
      });
      setCompany("");
      setRoleTitle("");
      setSourceUrl("");
      setRawPosting("");
      setShowAddJob(false);
      await refreshAll(jwt);
      setTimeout(() => {
        refreshAll(jwt).catch(() => undefined);
      }, 600);
    });
  }

  if (!user) {
    return (
      <div className="jm-auth-wrap">
        <div className="jm-auth-left">
          <div className="jm-chip blue" style={{ width: "fit-content" }}>
            ATS Pipeline · Resume Skill Matcher
          </div>
          <h1 style={{ fontSize: "2.25rem", margin: "18px 0 10px", lineHeight: 1.15 }}>
            JobMatch
          </h1>
          <p style={{ color: "#cbd5e1", maxWidth: 420, fontSize: "1.02rem" }}>
            Upload your resume once, save target roles, and see exact skill-gap telemetry computed
            asynchronously via FastAPI background workers.
          </p>
          <div className="jm-auth-sample">
            <div style={{ fontSize: "0.78rem", color: "#93c5fd", fontWeight: 700 }}>
              SAMPLE SKILL-GAP AUDIT
            </div>
            <div style={{ fontWeight: 700, marginTop: 6 }}>
              Full-Stack Developer Intern · 67% Match
            </div>
            <div className="jm-chips" style={{ marginTop: 10 }}>
              <span className="jm-chip ok">✓ Python</span>
              <span className="jm-chip ok">✓ FastAPI</span>
              <span className="jm-chip ok">✓ React</span>
              <span className="jm-chip miss">Missing: Docker</span>
            </div>
          </div>
        </div>

        <div className="jm-auth-right">
          <section className="jm-auth-card">
            <h2 style={{ margin: "0 0 6px" }}>
              {authMode === "login" ? "Sign in to Workspace" : "Create JobMatch Account"}
            </h2>
            <p className="jm-muted" style={{ marginTop: 0, marginBottom: 20 }}>
              Organize applications and benchmark your resume against job postings.
            </p>
            {error && <div className="jm-error">{error}</div>}
            <form onSubmit={handleAuth}>
              {authMode === "register" && (
                <div className="jm-field">
                  <label htmlFor="full-name">Full name</label>
                  <input
                    id="full-name"
                    className="jm-input"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Vinit Kumar"
                  />
                </div>
              )}
              <div className="jm-field">
                <label htmlFor="email">Email</label>
                <input
                  id="email"
                  className="jm-input"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="jm-field">
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  className="jm-input"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <div className="jm-flex" style={{ marginTop: 8 }}>
                <button type="submit" className="jm-btn" disabled={authLoading}>
                  {authLoading ? "Please wait..." : authMode === "login" ? "Sign In" : "Register"}
                </button>
                <button
                  type="button"
                  className="jm-btn jm-btn-outline"
                  onClick={() => setAuthMode((m) => (m === "login" ? "register" : "login"))}
                >
                  {authMode === "login" ? "Create account" : "Back to sign in"}
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>
    );
  }

  const filteredJobs =
    statusFilter === "all" ? jobs : jobs.filter((j) => j.status === statusFilter);
  const maxMissingCount =
    analytics && analytics.top_missing_skills.length > 0
      ? Math.max(...analytics.top_missing_skills.map((x) => x.count))
      : 1;

  return (
    <>
      <header className="jm-topbar">
        <div className="jm-brand">
          <div className="jm-brand-badge">JM</div>
          <span>JobMatch</span>
        </div>

        <div className="jm-filter-pills">
          {(["all", "saved", "applied", "interview", "offer", "rejected"] as const).map((st) => (
            <button
              key={st}
              type="button"
              className={`jm-filter-btn ${statusFilter === st ? "active" : ""}`}
              onClick={() => setStatusFilter(st)}
            >
              {st === "all" ? `All (${jobs.length})` : st[0].toUpperCase() + st.slice(1)}
            </button>
          ))}
        </div>

        <div className="jm-flex">
          <button
            type="button"
            className="jm-btn jm-btn-sm"
            onClick={() => setShowAddJob((v) => !v)}
          >
            {showAddJob ? "Close Form" : "+ Track Job"}
          </button>
          <span className="jm-muted">{user.full_name}</span>
          <button type="button" className="jm-btn jm-btn-outline jm-btn-sm" onClick={handleLogout}>
            Sign out
          </button>
        </div>
      </header>

      <main className="jm-container">
        {error && <div className="jm-error">{error}</div>}

        {showAddJob && (
          <div className="jm-card" style={{ marginBottom: 20 }}>
            <h3 style={{ marginTop: 0 }}>Save New Job Posting</h3>
            <form onSubmit={handleAddJob}>
              <div className="jm-flex">
                <div className="jm-field" style={{ flex: 1, minWidth: 180 }}>
                  <label htmlFor="j-comp">Company</label>
                  <input
                    id="j-comp"
                    className="jm-input"
                    required
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                  />
                </div>
                <div className="jm-field" style={{ flex: 1, minWidth: 180 }}>
                  <label htmlFor="j-role">Role title</label>
                  <input
                    id="j-role"
                    className="jm-input"
                    required
                    value={roleTitle}
                    onChange={(e) => setRoleTitle(e.target.value)}
                  />
                </div>
                <div className="jm-field" style={{ flex: 1, minWidth: 180 }}>
                  <label htmlFor="j-url">Job link (optional)</label>
                  <input
                    id="j-url"
                    className="jm-input"
                    value={sourceUrl}
                    onChange={(e) => setSourceUrl(e.target.value)}
                  />
                </div>
              </div>
              <div className="jm-field">
                <label htmlFor="j-raw">Raw job description</label>
                <textarea
                  id="j-raw"
                  className="jm-input"
                  rows={3}
                  required
                  value={rawPosting}
                  onChange={(e) => setRawPosting(e.target.value)}
                  placeholder="Paste job requirements (e.g. Python, FastAPI, PostgreSQL, React, Docker...)"
                />
              </div>
              <button type="submit" className="jm-btn" disabled={busy}>
                Save &amp; Run Matcher
              </button>
            </form>
          </div>
        )}

        <div className="jm-overview-grid">
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            {analytics && (
              <div className="jm-kpis">
                <div className="jm-kpi">
                  <div className="jm-kpi-label">Saved Jobs</div>
                  <div className="jm-kpi-val">{analytics.total_jobs}</div>
                </div>
                <div className="jm-kpi">
                  <div className="jm-kpi-label">Avg Match</div>
                  <div className="jm-kpi-val" style={{ color: "var(--cobalt)" }}>
                    {analytics.average_match_score}%
                  </div>
                </div>
                <div className="jm-kpi">
                  <div className="jm-kpi-label">Applied</div>
                  <div className="jm-kpi-val">{analytics.status_counts.applied ?? 0}</div>
                </div>
                <div className="jm-kpi">
                  <div className="jm-kpi-label">Interviews</div>
                  <div className="jm-kpi-val" style={{ color: "var(--emerald)" }}>
                    {analytics.status_counts.interview ?? 0}
                  </div>
                </div>
              </div>
            )}

            <div className="jm-card" style={{ flex: 1 }}>
              <div className="jm-flex" style={{ justifyContent: "space-between", marginBottom: 10 }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: "1rem" }}>Active Resume Profile</h3>
                  <div className="jm-muted">
                    {resume ? resume.filename : "Upload a .pdf, .txt, or .md resume"}
                  </div>
                </div>
                <label className="jm-btn jm-btn-outline jm-btn-sm" style={{ cursor: "pointer" }}>
                  Upload Resume
                  <input
                    type="file"
                    accept=".pdf,.txt,.md"
                    disabled={busy}
                    onChange={handleResumeUpload}
                    style={{ display: "none" }}
                  />
                </label>
              </div>
              {resume ? (
                <div className="jm-chips">
                  {resume.extracted_skills.map((s) => (
                    <span key={s} className="jm-chip blue">
                      {s}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="jm-muted" style={{ margin: 0 }}>
                  Extracted skills will appear here and trigger background re-matching.
                </p>
              )}
            </div>
          </div>

          <div className="jm-card">
            <h3 style={{ margin: "0 0 4px", fontSize: "1rem" }}>Top Skill Gaps Across Funnel</h3>
            <p className="jm-muted" style={{ marginTop: 0, marginBottom: 14 }}>
              Most frequently requested skills missing from your current resume.
            </p>
            {!analytics || analytics.top_missing_skills.length === 0 ? (
              <p className="jm-muted">No missing skill gaps detected yet.</p>
            ) : (
              analytics.top_missing_skills.map((item) => {
                const pct = Math.round((item.count / maxMissingCount) * 100);
                return (
                  <div key={item.skill} className="jm-bar-row">
                    <div className="jm-flex" style={{ justifyContent: "space-between" }}>
                      <strong style={{ fontSize: "0.86rem" }}>{item.skill}</strong>
                      <span className="mono jm-muted" style={{ fontSize: "0.78rem" }}>
                        {item.count} {item.count === 1 ? "role" : "roles"}
                      </span>
                    </div>
                    <div className="jm-bar-track">
                      <div className="jm-bar-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="jm-flex" style={{ justifyContent: "space-between", marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontSize: "1.12rem" }}>
            Tracked Applications ({filteredJobs.length})
          </h2>
          <span className="jm-muted">Async FastAPI + PostgreSQL pipeline</span>
        </div>

        {filteredJobs.length === 0 ? (
          <div className="jm-card">
            <p className="jm-muted" style={{ margin: 0 }}>
              No applications match this filter. Click <strong>+ Track Job</strong> to add one.
            </p>
          </div>
        ) : (
          <div className="jm-jobs-grid">
            {filteredJobs.map((job) => (
              <article key={job.id} className={`jm-job-card status-${job.status}`}>
                <div className="jm-flex" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div className="jm-flex" style={{ gap: 14 }}>
                    <MatchRing score={job.match_score} />
                    <div>
                      <div style={{ fontWeight: 800, fontSize: "1.02rem" }}>{job.role_title}</div>
                      <div className="jm-muted">
                        {job.company} · <span className="mono">{job.match_status}</span>
                      </div>
                    </div>
                  </div>

                  {jwt && (
                    <select
                      aria-label={`Status for ${job.company}`}
                      className="jm-input"
                      style={{ padding: "5px 9px", fontSize: "0.82rem" }}
                      value={job.status}
                      onChange={(e) =>
                        runAction(async () => {
                          await api.updateJobStatus(
                            jwt,
                            job.id,
                            e.target.value as ApplicationStatus,
                          );
                          await refreshAll(jwt);
                        })
                      }
                    >
                      <option value="saved">Saved</option>
                      <option value="applied">Applied</option>
                      <option value="interview">Interview</option>
                      <option value="offer">Offer</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  )}
                </div>

                <div className="jm-chips">
                  {job.matched_skills.map((s) => (
                    <span key={`m-${s}`} className="jm-chip ok">
                      ✓ {s}
                    </span>
                  ))}
                  {job.missing_skills.map((s) => (
                    <span key={`x-${s}`} className="jm-chip miss">
                      Missing: {s}
                    </span>
                  ))}
                </div>

                {job.feedback && <div className="jm-feedback">{job.feedback}</div>}
              </article>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
