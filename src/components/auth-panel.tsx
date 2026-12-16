"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { ApiRequestError, login, register } from "@/lib/api";
import type { User } from "@/types/chat";
import { ScoobyLogo } from "@/components/scooby-logo";

type AuthPanelProps = {
  onAuthenticated: (user: User) => void;
};

export function AuthPanel({ onAuthenticated }: AuthPanelProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      const result =
        mode === "login"
          ? await login({ email: email.trim(), password })
          : await register({ name: name.trim(), email: email.trim(), password });
      onAuthenticated(result.user);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setError(err.message);
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[var(--background)] px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)]">
            <ScoobyLogo size={30} />
          </div>
          <div>
            <p className="text-sm font-medium text-[var(--muted)]">Scooby</p>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
              {mode === "login" ? "Sign in" : "Create an account"}
            </h1>
          </div>
        </div>

        <p className="mt-4 text-sm leading-6 text-[var(--muted)]">
          {mode === "login"
            ? "Sign in to access your conversations."
            : "Create an account to save your conversations."}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === "register" ? (
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-[var(--foreground)]">
                Name
              </label>
              <input
                id="name"
                name="name"
                type="text"
                autoComplete="name"
                required
                maxLength={80}
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2.5 text-base text-[var(--foreground)] placeholder:text-[var(--muted)] focus:border-[var(--accent)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
                placeholder="Enter your name"
              />
            </div>
          ) : null}

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-[var(--foreground)]">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2.5 text-base text-[var(--foreground)] placeholder:text-[var(--muted)] focus:border-[var(--accent)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
              placeholder="Enter your email"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-[var(--foreground)]"
            >
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              required
              minLength={mode === "register" ? 8 : 1}
              maxLength={128}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2.5 text-base text-[var(--foreground)] placeholder:text-[var(--muted)] focus:border-[var(--accent)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
              placeholder={mode === "register" ? "At least 8 characters" : "Enter your password"}
            />
          </div>

          {error ? (
            <div
              className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200"
              role="alert"
            >
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={pending}
            className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-[var(--accent)] px-4 text-sm font-medium text-[var(--on-accent)] transition-colors hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending ? "Please wait..." : mode === "login" ? "Sign in" : "Create account"}
          </button>
        </form>

        <p className="mt-5 text-sm text-[var(--muted)]">
          {mode === "login" ? "No account yet?" : "Already have an account?"}{" "}
          <button
            type="button"
            onClick={() => {
              setMode((current) => (current === "login" ? "register" : "login"));
              setError(null);
            }}
            className="font-medium text-[var(--accent)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          >
            {mode === "login" ? "Create one" : "Sign in"}
          </button>
        </p>
      </div>
    </div>
  );
}
