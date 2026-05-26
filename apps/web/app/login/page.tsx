'use client';

import Script from 'next/script';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiBaseUrl, googleSignIn } from '../../lib/api';

type GoogleCredentialResponse = {
  credential?: string;
};

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize(input: {
            client_id: string;
            callback: (response: GoogleCredentialResponse) => void;
          }): void;
          renderButton(
            parent: HTMLElement,
            options: {
              theme: 'outline' | 'filled_blue' | 'filled_black';
              size: 'large' | 'medium' | 'small';
              shape: 'pill' | 'rectangular' | 'circle' | 'square';
              text: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
              width?: number;
            }
          ): void;
        };
      };
    };
  }
}

const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? '';

const emptyPatientProfile = {
  fullName: '',
  birthday: '',
  weight: '',
  height: '',
  profilePhotoUrl: '',
  phone: '',
  medicalHistory: ''
};

type DemoCredential = {
  emails: string[];
  password: string;
  role: 'patient' | 'doctor';
  displayEmail: string;
  displayName: string | null;
};

const demoCredentials: DemoCredential[] = [
  {
    emails: ['yanniella552@gmail.', 'yanniella552@gmail.com'],
    password: 'pass',
    role: 'patient',
    displayEmail: 'yanniella552@gmail.',
    displayName: null
  },
  {
    emails: ['ycella@up.edu.ph'],
    password: 'pass',
    role: 'doctor',
    displayEmail: 'ycella@up.edu.ph',
    displayName: 'Dr. Y Cella'
  }
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('yanniella552@gmail.');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState(
    googleClientId
      ? 'Sign in with your assigned Google account.'
      : 'Set NEXT_PUBLIC_GOOGLE_CLIENT_ID to enable Google login.'
  );
  const [isLoading, setIsLoading] = useState(false);

  async function handleCredential(response: GoogleCredentialResponse) {
    if (!response.credential) {
      setStatus('Google did not return a credential. Please try again.');
      return;
    }

    setIsLoading(true);
    setStatus('Checking your Doki account...');

    try {
      const session = await googleSignIn({
        idToken: response.credential,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
      });

      window.localStorage.setItem('doki_access_token', session.accessToken);
      window.localStorage.setItem('doki_refresh_token', session.refreshToken);
      window.localStorage.setItem('doki_user_role', session.user.role);
      setStatus(`Signed in as ${session.user.role}. Opening Doki...`);
      router.replace('/');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Unable to sign in with Google.');
    } finally {
      setIsLoading(false);
    }
  }

  function startDemoSession(isRegistering: boolean) {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setStatus('Enter your email and password to continue.');
      return;
    }

    const credential = demoCredentials.find((account) => account.emails.includes(normalizedEmail));
    const isKnownLogin = credential && credential.password === password;

    if (!isRegistering && !isKnownLogin) {
      setStatus('Use yanniella552@gmail. / pass for Patient or ycella@up.edu.ph / pass for Doctor.');
      return;
    }

    if (isRegistering && credential?.role === 'doctor') {
      setStatus('Doctors are pre-registered by admins. Please use Login for the doctor account.');
      return;
    }

    if (isRegistering && password !== 'pass') {
      setStatus('Use password "pass" for this demo patient registration.');
      return;
    }

    const role = isRegistering ? 'patient' : credential!.role;
    const userEmail = isRegistering ? normalizedEmail : credential!.displayEmail;
    const demoUser = {
      id: `local-${role}-${userEmail}`,
      email: userEmail,
      role,
      status: 'active',
      profile_id: role === 'doctor' ? 'local-doctor-profile' : null,
      display_name: isRegistering ? null : credential!.displayName,
      profile_photo_url: null,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
    };

    window.localStorage.setItem('doki_access_token', `doki_demo_${role}_${Date.now()}`);
    window.localStorage.setItem('doki_refresh_token', `doki_demo_refresh_${role}_${Date.now()}`);
    window.localStorage.setItem('doki_user_role', role);
    window.localStorage.setItem('doki_demo_user', JSON.stringify(demoUser));

    if (role === 'patient') {
      window.localStorage.setItem('doki_show_profile_prompt', 'true');
      if (isRegistering) {
        window.localStorage.setItem('doki_patient_profile', JSON.stringify(emptyPatientProfile));
      }
    } else {
      window.localStorage.removeItem('doki_show_profile_prompt');
    }

    setStatus(isRegistering ? 'Patient account created. Opening Doki...' : `Signed in as ${role}. Opening Doki...`);
    router.replace('/');
  }

  function renderGoogleButton() {
    if (!googleClientId || !window.google) {
      return;
    }

    window.google.accounts.id.initialize({
      client_id: googleClientId,
      callback: handleCredential
    });

    const button = document.getElementById('google-button');
    if (button) {
      button.replaceChildren();
      window.google.accounts.id.renderButton(button, {
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        text: 'continue_with',
        width: 280
      });
    }
  }

  return (
    <main className="login-shell">
      <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onLoad={renderGoogleButton} />

      <section className="login-hero" aria-label="Doki login">
        <a className="brand" href="/" aria-label="Doki home">
          <span className="brand-mark">D</span>
          <span>Doki</span>
        </a>

        <div className="login-grid">
          <div className="login-copy">
            <span className="login-kicker">Patient-first telehealth</span>
            <h1>Welcome to Doki.</h1>
            <p>
              A gentle place to book care, finish your profile, and keep your first session easy to start.
            </p>
            <div className="assigned-accounts" aria-label="Assigned demo accounts">
              <article>
                <span>Patient</span>
                <strong>yanniella552@gmail. / pass</strong>
              </article>
              <article>
                <span>Doctor</span>
                <strong>ycella@up.edu.ph / pass</strong>
              </article>
            </div>
          </div>

          <div className="login-card">
            <img src="/images/doki-mascot.png" alt="Doki, a friendly baby chevrotain mascot" />
            <div className="auth-form" aria-label="Patient authentication">
              <label>
                <span className="field-label">Email</span>
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@email.com"
                  autoComplete="email"
                />
              </label>
              <label>
                <span className="field-label">Password</span>
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="********"
                  autoComplete="current-password"
                />
              </label>
              <button className="booking-button" type="button" onClick={() => startDemoSession(false)}>
                Login
              </button>
              <button className="register-patient-button" type="button" onClick={() => startDemoSession(true)}>
                Register as Patient
              </button>
            </div>
            <div className="divider-line"><span>or doctor/admin</span></div>
            <div id="google-button" className="google-button" aria-live="polite" />
            <p>{isLoading ? 'Please keep this tab open.' : status}</p>
            <small>Backend: {apiBaseUrl}</small>
          </div>
        </div>
      </section>
    </main>
  );
}
