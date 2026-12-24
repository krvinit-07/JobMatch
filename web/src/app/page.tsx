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
      // Background task runs shortly after upload; poll once after a brief pause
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
      await refreshAll(jwt);
      setTimeout(() => {
        refreshAll(jwt).catch(() => undefined);
      }, 600);
    });
  }

  return (
    <>
      <header className="topbar">
        <div className="brand">
          Job<span>Match</span>
        </div>
        {user && (
          <div className="row">
            <span className="muted">{user.full_name}</span>
            <button type="button" className="btn btn-secondary" onClick={handleLogout}>
              Sign out
            </button>
          </div>
        )}
      </header>

      <main className="container">
        {error && <div className="error-banner">{error}</div>}

        {!user ? (
          <section className="auth-card">
            <h2>{authMode === "login" ? "Sign In" : "Create Account"}</h2>
            <p className="muted">
              Upload your resume, save job postings, and inspect skill gaps automatically.
            </p>
            <form onSubmit={handleAuth}>
              {authMode === "register" && (
                <div className="field">
                  <label htmlFor="full-name">Full name</label>
                  <input
                    id="full-name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
              )}
              <div className="field">
                <label htmlFor="email">Email</label>
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <div className="row">
                <button type="submit" className="btn" disabled={authLoading}>
                  {authLoading ? "Please wait..." : authMode === "login" ? "Sign In" : "Register"}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setAuthMode((m) => (m === "login" ? "register" : "login"))}
                >
                  {authMode === "login" ? "Create account" : "Back to sign in"}
                </button>
              </div>
            </form>
          </section>
        ) : (
          <>
            {analytics && (
              <div className="stats-row">
                <div className="stat-box">
                  <div className="muted">Saved Jobs</div>
                  <div className="num">{analytics.total_jobs}</div>
                </div>
                <div className="stat-box">
                  <div className="muted">Avg Match</div>
                  <div className="num">{analytics.average_match_score}%</div>
                </div>
                <div className="stat-box">
                  <div className="muted">Applied</div>
                  <div className="num">{analytics.status_counts.applied ?? 0}</div>
                </div>
                <div className="stat-box">
                  <div className="muted">Interviews</div>
                  <div className="num">{analytics.status_counts.interview ?? 0}</div>
                </div>
              </div>
            )}

            <div className="grid-layout">
              <aside>
                <div className="card">
                  <h2>Resume (.pdf / .txt)</h2>
                  <input
                    type="file"
                    accept=".pdf,.txt,.md"
                    disabled={busy}
                    onChange={handleResumeUpload}
                  />
                  {resume ? (
                    <div style={{ marginTop: 14 }}>
                      <div>
                        <strong>{resume.filename}</strong>
                      </div>
                      <div className="chips">
                        {resume.extracted_skills.map((s) => (
                          <span key={s} className="chip ok">
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="muted" style={{ marginTop: 10 }}>
                      Upload a resume to extract skills and match saved jobs.
                    </p>
                  )}
                </div>

                <div className="card">
                  <h3>Save Job Posting</h3>
                  <form onSubmit={handleAddJob}>
                    <div className="field">
                      <label htmlFor="j-comp">Company</label>
                      <input
                        id="j-comp"
                        required
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="j-role">Role title</label>
                      <input
                        id="j-role"
                        required
                        value={roleTitle}
                        onChange={(e) => setRoleTitle(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="j-url">Job link (optional)</label>
                      <input
                        id="j-url"
                        value={sourceUrl}
                        onChange={(e) => setSourceUrl(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="j-raw">Raw job description</label>
                      <textarea
                        id="j-raw"
                        rows={4}
                        required
                        value={rawPosting}
                        onChange={(e) => setRawPosting(e.target.value)}
                        placeholder="Paste job requirements (e.g. Python, FastAPI, PostgreSQL, React, Docker...)"
                      />
                    </div>
                    <button type="submit" className="btn" disabled={busy}>
                      Save &amp; Match
                    </button>
                  </form>
                </div>

                {analytics && analytics.top_missing_skills.length > 0 && (
                  <div className="card">
                    <h3>Top Missing Skills</h3>
                    <div className="chips">
                      {analytics.top_missing_skills.map((item) => (
                        <span key={item.skill} className="chip miss">
                          {item.skill} ({item.count})
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </aside>

              <section>
                <div className="card">
                  <h2>Tracked Applications ({jobs.length})</h2>
                  {jobs.length === 0 ? (
                    <p className="muted">No saved job postings yet.</p>
                  ) : (
                    jobs.map((job) => (
                      <div key={job.id} className="job-card">
                        <div className="row" style={{ justifyContent: "space-between" }}>
                          <div>
                            <strong>{job.role_title}</strong> · {job.company}
                            <div className="muted">
                              Match: <strong>{job.match_score}%</strong> ({job.match_status})
                            </div>
                          </div>
                          {jwt && (
                            <select
                              aria-label={`Status for ${job.company}`}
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
                              style={{
                                background: "var(--bg)",
                                color: "var(--text)",
                                border: "1px solid var(--border)",
                                borderRadius: 6,
                                padding: "6px 10px",
                              }}
                            >
                              <option value="saved">Saved</option>
                              <option value="applied">Applied</option>
                              <option value="interview">Interview</option>
                              <option value="offer">Offer</option>
                              <option value="rejected">Rejected</option>
                            </select>
                          )}
                        </div>

                        <div className="chips">
                          {job.matched_skills.map((s) => (
                            <span key={`m-${s}`} className="chip ok">
                              ✓ {s}
                            </span>
                          ))}
                          {job.missing_skills.map((s) => (
                            <span key={`x-${s}`} className="chip miss">
                              Missing: {s}
                            </span>
                          ))}
                        </div>

                        {job.feedback && (
                          <p className="muted" style={{ marginTop: 10, marginBottom: 0 }}>
                            {job.feedback}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          </>
        )}
      </main>
    </>
  );
}
