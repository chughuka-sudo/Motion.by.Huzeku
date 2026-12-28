import React, { useState } from 'react';

export default function App() {
  const [view, setView] = useState<'signin' | 'signup'>('signin');
  const [showSiPass, setShowSiPass] = useState(false);
  const [showSuPass, setShowSuPass] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  return (
    <div className="stea-stage">
      <div className="auth" data-view={view} id="auth-root">
        {/* A) NAV RAIL */}
        <nav className="nav-rail" aria-label="Authentication navigation">
          <div className="brand-wrapper">
            <div className="brand-mark" title="Brand Logo">
              <svg viewBox="0 0 24 24">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
              </svg>
            </div>
          </div>

          <div className="nav-buttons">
            <div className="nav-btn-wrap" data-for="signin">
              <span className="nav-indicator"></span>
              <button
                type="button"
                className="nav-btn"
                onClick={() => setView('signin')}
              >
                <svg viewBox="0 0 24 24">
                  <circle cx="12" cy="7" r="4" />
                  <path d="M5.5 21v-2a6.5 6.5 0 0 1 13 0v2" />
                </svg>
                <span>Sign In</span>
              </button>
            </div>

            <div className="nav-btn-wrap" data-for="signup">
              <span className="nav-indicator"></span>
              <button
                type="button"
                className="nav-btn"
                onClick={() => setView('signup')}
              >
                <svg viewBox="0 0 24 24">
                  <circle cx="10" cy="7" r="4" />
                  <path d="M3.5 21v-2a6.5 6.5 0 0 1 13 0v2" />
                  <line x1="19" y1="8" x2="19" y2="14" />
                  <line x1="22" y1="11" x2="16" y2="11" />
                </svg>
                <span>Sign Up</span>
              </button>
            </div>
          </div>
        </nav>

        {/* B) HERO (OVERSIZED) */}
        <div className="hero-slot">
          <aside className="hero" aria-label="Featured Scene">
            <div className="hero-scene"></div>

            <div className="hero-content">
              <div className="hero-slides-wrap">
                <div className="hero-slide" data-slide="signin">
                  <h2>Welcome back</h2>
                  <p>Please enter your credentials</p>
                </div>
                <div className="hero-slide" data-slide="signup">
                  <h2>Join us today</h2>
                  <p>Creating an account is quick</p>
                </div>
              </div>

              <a
                href="#terms"
                className="hero-terms"
                onClick={(e) => e.preventDefault()}
              >
                <span>Terms &amp; Conditions</span>
                <svg viewBox="0 0 24 24">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <polyline points="19 12 12 19 5 12" />
                </svg>
              </a>
            </div>
          </aside>
        </div>

        {/* C) FORM PANEL */}
        <section className="form-panel" aria-label="Forms">
          <div className="form-slide-track">
            {/* SIGN IN FORM */}
            <form
              className="form-slide"
              data-form="signin"
              onSubmit={(e) => e.preventDefault()}
            >
              <div className="form-header">
                <h3>Sign in</h3>
                <p>Welcome back — continue where you left off.</p>
              </div>

              <div className="fields-stack">
                {/* Email Field */}
                <div className="field-wrap">
                  <svg
                    className="field-icon-left"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <polyline points="3 7 12 13 21 7" />
                  </svg>
                  <input
                    id="si-email"
                    type="email"
                    className="field-input"
                    placeholder=" "
                    required
                    autoComplete="email"
                  />
                  <label htmlFor="si-email" className="floating-label">
                    Email
                  </label>
                </div>

                {/* Password Field */}
                <div className="field-wrap">
                  <svg
                    className="field-icon-left"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  <input
                    id="si-password"
                    type={showSiPass ? 'text' : 'password'}
                    className="field-input"
                    placeholder=" "
                    required
                    autoComplete="current-password"
                  />
                  <label htmlFor="si-password" className="floating-label">
                    Password
                  </label>
                  <button
                    type="button"
                    className="eye-toggle-btn"
                    onClick={() => setShowSiPass(!showSiPass)}
                    aria-label="Toggle password visibility"
                  >
                    {showSiPass ? (
                      <svg viewBox="0 0 24 24">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              <div className="form-options-row">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  <span className="custom-checkbox">
                    <svg viewBox="0 0 24 24">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </span>
                  <span>Remember me</span>
                </label>
                <a
                  href="#forgot"
                  className="link-cyan"
                  onClick={(e) => e.preventDefault()}
                >
                  Forgot password?
                </a>
              </div>

              <button type="submit" className="btn-primary">
                Sign In
              </button>

              <div className="oauth-divider">Or sign in with</div>

              <div className="oauth-row">
                <button
                  type="button"
                  className="oauth-btn"
                  aria-label="Google"
                >
                  <svg viewBox="0 0 24 24">
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.8h5.4c-.24 1.4-1.66 4.1-5.4 4.1-3.25 0-5.9-2.7-5.9-6s2.65-6 5.9-6c1.85 0 3.1.8 3.8 1.5l2.6-2.5C16.75 3.5 14.55 2.6 12 2.6 6.9 2.6 2.8 6.7 2.8 11.8s4.1 9.2 9.2 9.2c5.3 0 8.8-3.7 8.8-9 0-.6-.07-1.1-.16-1.6H12z"
                    />
                  </svg>
                </button>
                <button
                  type="button"
                  className="oauth-btn"
                  aria-label="Facebook"
                >
                  <svg viewBox="0 0 24 24">
                    <path
                      fill="#1877F2"
                      d="M24 12a12 12 0 1 0-13.9 11.9v-8.4h-3v-3.5h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.6.2 2.6.2v2.9h-1.5c-1.5 0-2 .9-2 1.9v2.3h3.3l-.5 3.5h-2.8v8.4A12 12 0 0 0 24 12z"
                    />
                  </svg>
                </button>
                <button
                  type="button"
                  className="oauth-btn"
                  aria-label="Apple"
                >
                  <svg viewBox="0 0 24 24">
                    <path
                      fill="#000000"
                      d="M16.4 12.7c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.7-1.8-3.3-1.8-1.4-.1-2.7.8-3.4.8-.7 0-1.8-.8-3-.8-1.5 0-2.9.9-3.7 2.3-1.6 2.7-.4 6.7 1.1 8.9.7 1.1 1.6 2.2 2.7 2.2 1.1 0 1.5-.7 2.8-.7s1.7.7 2.8.7c1.2 0 1.9-1 2.6-2.1.8-1.2 1.2-2.4 1.2-2.5-.1 0-2.3-.9-2.3-3.5zM14.2 5.9c.6-.7 1-1.7.9-2.7-.9 0-1.9.6-2.5 1.3-.6.6-1 1.6-.9 2.6 1 .1 1.9-.5 2.5-1.2z"
                    />
                  </svg>
                </button>
              </div>

              <div className="form-footer">
                <span>Don't have an account?</span>
                <a
                  href="#signup"
                  onClick={(e) => {
                    e.preventDefault();
                    setView('signup');
                  }}
                >
                  Sign Up
                </a>
              </div>
            </form>

            {/* SIGN UP FORM */}
            <form
              className="form-slide"
              data-form="signup"
              onSubmit={(e) => e.preventDefault()}
            >
              <div className="form-header">
                <h3>Create account</h3>
                <p>Just a few details and you're in.</p>
              </div>

              <div className="fields-stack">
                {/* Username Field */}
                <div className="field-wrap">
                  <svg
                    className="field-icon-left"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <circle cx="12" cy="8" r="4" />
                    <path d="M4 21v-1a8 8 0 0 1 16 0v1" />
                  </svg>
                  <input
                    id="su-username"
                    type="text"
                    className="field-input"
                    placeholder=" "
                    required
                    autoComplete="username"
                  />
                  <label htmlFor="su-username" className="floating-label">
                    Username
                  </label>
                </div>

                {/* Email Field */}
                <div className="field-wrap">
                  <svg
                    className="field-icon-left"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <polyline points="3 7 12 13 21 7" />
                  </svg>
                  <input
                    id="su-email"
                    type="email"
                    className="field-input"
                    placeholder=" "
                    required
                    autoComplete="email"
                  />
                  <label htmlFor="su-email" className="floating-label">
                    Email
                  </label>
                </div>

                {/* Password Field */}
                <div className="field-wrap">
                  <svg
                    className="field-icon-left"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  <input
                    id="su-password"
                    type={showSuPass ? 'text' : 'password'}
                    className="field-input"
                    placeholder=" "
                    required
                    autoComplete="new-password"
                  />
                  <label htmlFor="su-password" className="floating-label">
                    Password
                  </label>
                  <button
                    type="button"
                    className="eye-toggle-btn"
                    onClick={() => setShowSuPass(!showSuPass)}
                    aria-label="Toggle password visibility"
                  >
                    {showSuPass ? (
                      <svg viewBox="0 0 24 24">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="btn-primary"
                style={{ marginTop: '4px' }}
              >
                Sign Up
              </button>

              <div className="oauth-divider">Or sign up with</div>

              <div className="oauth-row">
                <button
                  type="button"
                  className="oauth-btn"
                  aria-label="Google"
                >
                  <svg viewBox="0 0 24 24">
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.8h5.4c-.24 1.4-1.66 4.1-5.4 4.1-3.25 0-5.9-2.7-5.9-6s2.65-6 5.9-6c1.85 0 3.1.8 3.8 1.5l2.6-2.5C16.75 3.5 14.55 2.6 12 2.6 6.9 2.6 2.8 6.7 2.8 11.8s4.1 9.2 9.2 9.2c5.3 0 8.8-3.7 8.8-9 0-.6-.07-1.1-.16-1.6H12z"
                    />
                  </svg>
                </button>
                <button
                  type="button"
                  className="oauth-btn"
                  aria-label="Facebook"
                >
                  <svg viewBox="0 0 24 24">
                    <path
                      fill="#1877F2"
                      d="M24 12a12 12 0 1 0-13.9 11.9v-8.4h-3v-3.5h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.6.2 2.6.2v2.9h-1.5c-1.5 0-2 .9-2 1.9v2.3h3.3l-.5 3.5h-2.8v8.4A12 12 0 0 0 24 12z"
                    />
                  </svg>
                </button>
                <button
                  type="button"
                  className="oauth-btn"
                  aria-label="Apple"
                >
                  <svg viewBox="0 0 24 24">
                    <path
                      fill="#000000"
                      d="M16.4 12.7c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.7-1.8-3.3-1.8-1.4-.1-2.7.8-3.4.8-.7 0-1.8-.8-3-.8-1.5 0-2.9.9-3.7 2.3-1.6 2.7-.4 6.7 1.1 8.9.7 1.1 1.6 2.2 2.7 2.2 1.1 0 1.5-.7 2.8-.7s1.7.7 2.8.7c1.2 0 1.9-1 2.6-2.1.8-1.2 1.2-2.4 1.2-2.5-.1 0-2.3-.9-2.3-3.5zM14.2 5.9c.6-.7 1-1.7.9-2.7-.9 0-1.9.6-2.5 1.3-.6.6-1 1.6-.9 2.6 1 .1 1.9-.5 2.5-1.2z"
                    />
                  </svg>
                </button>
              </div>

              <div className="form-footer">
                <span>Already have an account?</span>
                <a
                  href="#signin"
                  onClick={(e) => {
                    e.preventDefault();
                    setView('signin');
                  }}
                >
                  Sign In
                </a>
              </div>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
