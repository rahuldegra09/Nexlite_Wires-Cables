"use client"
import Image from "next/image";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import nexlogo from "@/assets/nex logo.png";
export default function AuthForm({
  accessDenied = false,
}: {
  accessDenied?: boolean;
}) {
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const formData = new FormData(event.currentTarget);

    const email = String(formData.get("email") ?? "")
      .trim()
      .toLowerCase();

    const password = String(formData.get("password") ?? "");

    if (!email || !password) {
      setError("Please enter your email and password.");
      return;
    }

    setLoading(true);

    try {
      const result = await authClient.signIn.email({
        email,
        password,
        rememberMe: true,
      });

      if (result.error) {
        setError(
          result.error.message || "Authentication failed. Please try again.",
        );
        return;
      }

      router.replace("/admin/dashboard");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="admin-auth min-h-screen text-slate-900 flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-6xl border border-white/70 bg-white/55 shadow-2xl shadow-slate-900/10 backdrop-blur-2xl rounded-[2rem] overflow-hidden flex min-h-[680px]">
        {/* FORM SECTION */}
        <div className="w-full lg:w-1/2 flex flex-col justify-center p-7 sm:p-12 lg:p-14">
          <Link href="/" className="inline-flex items-center gap-3 mb-10">
            <div className=" rounded-xl flex items-center justify-center font-bold text-xl">
              <Image
              src={nexlogo}
              alt="NEXLITE Wires & Cables"
              priority
              className="h-auto w-24 sm:w-28 md:w-32 lg:w-30 xl:w-32 object-contain"
            />
            </div>

            <div>
              <h1 className="font-bold text-xl tracking-wider">NEXLITE</h1>
              <p className="text-xs text-gray-500 tracking-widest">
                WAREHOUSE MANAGEMENT
              </p>
            </div>
          </Link>

          <div className="max-w-md w-full mx-auto">
            <div className="mb-8">
              <p className="text-sm font-semibold text-indigo-700 mb-3">
                SECURE WAREHOUSE PORTAL
              </p>

              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
                Welcome back.
              </h2>

              <p className="text-gray-500 mt-3">
                Sign in to manage your warehouse operations.
              </p>
            </div>

            {accessDenied && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-amber-950 shadow-sm dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-100"
              >
                <ShieldAlert className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-300" size={19} />
                <div>
                  <p className="text-sm font-bold">Access denied</p>
                  <p className="mt-1 text-xs leading-5 text-amber-900/80 dark:text-amber-100/80">
                    Your permission to view that section is no longer available.
                    Sign in again or contact your administrator.
                  </p>
                </div>
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              className="space-y-5"
            >
                  <div>
                    <label htmlFor="email" className="block text-sm font-medium mb-2">
                      Email Address
                    </label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      placeholder="Enter your email"
                      required
                      className="w-full px-5 py-4 rounded-xl bg-white/55 border border-white/80 outline-none backdrop-blur-xl focus:bg-white/85 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100/70 transition"
                    />
                  </div>

                  <div>
                    <label htmlFor="password" className="block text-sm font-medium mb-2">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        minLength={8}
                        required
                        className="w-full px-5 py-4 pr-20 rounded-xl bg-white/55 border border-white/80 outline-none backdrop-blur-xl focus:bg-white/85 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100/70 transition"
                      />

                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-indigo-700"
                      >
                        {showPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                    >
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-4 rounded-xl shadow-lg shadow-indigo-900/15 transition flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-400/50"
                  >
                    {loading ? "Please wait..." : "Sign In"}
                  </button>
            </form>
          </div>

          <p className="text-xs text-gray-400 text-center mt-10">
             Nexlite Warehouse. Secure access only.
          </p>
        </div>

        {/* GREEN VISUAL SECTION */}
        <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-indigo-200/65 via-sky-100/45 to-blue-200/60 relative overflow-hidden items-center justify-center p-12">
          <div className="absolute w-[500px] h-[500px] rounded-full border border-white/65" />
          <div className="absolute w-[370px] h-[370px] rounded-full border border-white/65" />
          <div className="absolute w-[240px] h-[240px] rounded-full border border-white/65" />

          <div className="relative z-10 max-w-md">
            <div className="w-20 h-20 rounded-3xl bg-indigo-600/90 text-white flex items-center justify-center shadow-xl shadow-indigo-900/15 mb-10 backdrop-blur-xl">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                className="w-11 h-11"
              >
                <path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-5h6v5M9 9h.01M15 9h.01M9 12h.01M15 12h.01" />
              </svg>
            </div>

            <h2 className="text-4xl font-bold text-slate-950 leading-tight">
              Manage your warehouse with confidence.
            </h2>

            <p className="mt-6 text-slate-700 leading-7">
              Manage products, monitor stock levels, track inventory movements
              and keep your warehouse operations organised in one secure place.
            </p>

            <div className="mt-10 space-y-4 text-sm text-slate-800">
              <p>✓ Centralised product management</p>
              <p>✓ Accurate inventory tracking</p>
              <p>✓ Secure owner and staff access</p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
