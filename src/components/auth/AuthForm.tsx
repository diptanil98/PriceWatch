"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound } from "lucide-react";
import { Logo } from "@/components/layout/Logo";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { api, ClientApiError } from "@/lib/client/api";
import type { UserDTO } from "@/types";

type AuthMode = "login" | "signup";

export function AuthForm({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const isSignup = mode === "signup";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const user = await api<UserDTO>(isSignup ? "/api/auth/signup" : "/api/auth/login", {
        method: "POST",
        json: isSignup ? { name, email, password } : { email, password },
      });
      queryClient.clear();
      queryClient.setQueryData(["me"], user);
      router.replace("/");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof ClientApiError ? cause.message : "Unable to connect. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main id="main" className="bg-background flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <section className="bg-surface border-border rounded-2xl border p-6 shadow-xl sm:p-8">
          <div className="mb-7 text-center">
            <h1 className="text-2xl font-bold tracking-tight">
              {isSignup ? "Create your account" : "Welcome back"}
            </h1>
            <p className="text-muted mt-2 text-sm">
              {isSignup ? "Start tracking prices and finding better deals." : "Sign in to continue to PriceWatch."}
            </p>
          </div>

          <form onSubmit={submit} className="space-y-4">
            {isSignup && (
              <Input
                label="Name"
                autoComplete="name"
                placeholder="Your name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                leading={<UserRound className="size-4" />}
                required
                minLength={2}
                maxLength={80}
              />
            )}
            <Input
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              leading={<Mail className="size-4" />}
              required
            />
            <div>
              <Input
                label="Password"
                type={showPassword ? "text" : "password"}
                autoComplete={isSignup ? "new-password" : "current-password"}
                placeholder={isSignup ? "At least 8 characters" : "Your password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                leading={<LockKeyhole className="size-4" />}
                required
                minLength={isSignup ? 8 : 1}
                maxLength={100}
                hint={isSignup ? "Use at least 8 characters, including a letter and a number." : undefined}
              />
              <button
                type="button"
                onClick={() => setShowPassword((shown) => !shown)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="text-muted hover:text-foreground relative float-right -mt-8 mr-3 rounded p-1"
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>

            {error && <p role="alert" className="bg-danger-soft text-danger rounded-lg px-3 py-2 text-sm">{error}</p>}

            <Button type="submit" loading={loading} className="mt-2 w-full">
              {isSignup ? "Create account" : "Sign in"}
              {!loading && <ArrowRight className="size-4" aria-hidden />}
            </Button>
          </form>

          <p className="text-muted mt-6 text-center text-sm">
            {isSignup ? "Already have an account? " : "New to PriceWatch? "}
            <Link className="text-primary font-semibold hover:underline" href={isSignup ? "/login" : "/signup"}>
              {isSignup ? "Sign in" : "Create an account"}
            </Link>
          </p>
        </section>
        <p className="text-muted mt-5 text-center text-xs">Track prices across your favorite stores in one place.</p>
      </div>
    </main>
  );
}
