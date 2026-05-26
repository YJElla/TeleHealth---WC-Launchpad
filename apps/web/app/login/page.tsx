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

export default function LoginPage() {
  const router = useRouter();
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
            <span className="login-kicker">Google role-based access</span>
            <h1>Welcome back to Doki.</h1>
            <p>
              Sign in with Google and Doki will open the right workspace for your assigned account.
            </p>
            <div className="assigned-accounts" aria-label="Assigned demo accounts">
              <article>
                <span>Doctor</span>
                <strong>ycella@up.edu.ph</strong>
              </article>
              <article>
                <span>Patient</span>
                <strong>yanniella552@gmail.com</strong>
              </article>
            </div>
          </div>

          <div className="login-card">
            <img src="/images/doki-mascot.png" alt="Doki, a friendly baby chevrotain mascot" />
            <div id="google-button" className="google-button" aria-live="polite" />
            <p>{isLoading ? 'Please keep this tab open.' : status}</p>
            <small>Backend: {apiBaseUrl}</small>
          </div>
        </div>
      </section>
    </main>
  );
}
