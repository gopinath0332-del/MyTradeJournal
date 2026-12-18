<template>
  <div class="login-page">
    <section class="pitch" aria-labelledby="pitch-title">
      <div class="brand">
        <svg
          class="brand-mark"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        ><path d="M3 17l6-6 4 4 8-8" /><path d="M14 7h7v7" /></svg>
        <span>TradeJournal</span>
      </div>
      <h1 id="pitch-title">
        See what actually makes you money.
      </h1>
      <ul class="points">
        <li v-for="point in points" :key="point">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            aria-hidden="true"
          ><path d="M20 6L9 17l-5-5" /></svg>
          {{ point }}
        </li>
      </ul>
    </section>

    <section class="login-card" aria-labelledby="signin-title">
      <h2 id="signin-title">
        Sign in
      </h2>
      <p class="subtitle">
        Your journal is private to your account.
      </p>

      <button
        class="google-btn"
        :disabled="loading"
        @click="handleGoogleSignIn"
      >
        <span v-if="loading" class="loading-spinner" aria-hidden="true" />
        <svg
          v-if="!loading"
          class="google-icon"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          />
          <path
            fill="#FBBC05"
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
          />
          <path
            fill="#EA4335"
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
          />
        </svg>
        <span>{{ loading ? 'Signing in…' : 'Continue with Google' }}</span>
      </button>

      <div v-if="error" class="error-message" role="alert">
        <p>{{ error }}</p>
        <button class="close-error" aria-label="Dismiss" @click="clearError">
          ×
        </button>
      </div>

      <p class="fine-print">
        We only read your name and email. Only you can see your trades.
      </p>
    </section>
  </div>
</template>

<script setup>
import { useAuth } from '@/composables/useAuth'
import { logger } from '@/utils/logger'

const points = [
  'Import Zerodha orders in one step, MTF interest included',
  'P&L by day, strategy and symbol, in rupees and lakhs',
  'Separate profiles for live, paper and strategy tests'
]

const { loading, error, signInWithGoogle, clearError } = useAuth()

const handleGoogleSignIn = async() => {
  try {
    await signInWithGoogle()
    // Router will handle redirect via AuthGuard
  } catch (err) {
    // Error is already set in the composable
    logger.error('Sign-in failed', 'LoginPage', err)
  }
}
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  box-sizing: border-box;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 48px;
  padding: 48px 20px;
  background: radial-gradient(1200px 600px at 70% -10%, color-mix(in srgb, var(--color-accent) 14%, var(--color-bg)) 0%, var(--color-bg) 60%);
  color: var(--color-text);
}

@media (max-width: 480px) {
  .login-page { padding: 32px 16px; gap: 32px; }
  .login-card { padding: 20px; }
}

.pitch {
  flex: 1 1 340px;
  max-width: 520px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  font-weight: 700;
  font-size: 19px;
}

.brand-mark {
  width: 32px;
  height: 32px;
  color: var(--color-info);
}

.pitch h1 {
  margin: 0;
  font-size: clamp(28px, 5vw, 40px);
  line-height: 1.15;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.points {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 12px;
  font-size: 15px;
  color: var(--color-text-muted);
}

.points li {
  display: flex;
  gap: 10px;
}

.points svg {
  flex: none;
  width: 18px;
  height: 18px;
  margin-top: 2px;
  color: var(--color-profit);
}

.login-card {
  flex: 0 1 380px;
  box-sizing: border-box;
  padding: 32px;
  border-radius: var(--radius-card);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.login-card h2 {
  margin: 0;
  font-size: 20px;
}

.subtitle,
.fine-print {
  margin: 0;
  font-size: 14px;
  color: var(--color-text-muted);
}

.fine-print {
  font-size: 12px;
}

.google-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 48px;
  border-radius: var(--radius-control);
  border: 1px solid var(--color-border-strong);
  background: #fff;
  color: #0f172a;
  font-weight: 600;
  font-size: 15px;
}

.google-btn:hover:not(:disabled) {
  background: #f1f5f9;
  color: #0f172a;
}

.google-icon {
  width: 18px;
  height: 18px;
}

.loading-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid #cbd5e1;
  border-top-color: #0f172a;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.error-message {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border-radius: var(--radius-control);
  background: var(--color-loss-soft);
  border: 1px solid color-mix(in srgb, var(--color-loss) 45%, transparent);
  color: var(--color-loss-text);
  font-size: 13px;
}

.error-message p {
  flex: 1;
  margin: 0;
}

.close-error {
  min-height: 28px;
  min-width: 28px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font-size: 18px;
}
</style>
