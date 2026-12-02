"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Lock, Mail, Loader2, AlertCircle } from "lucide-react";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMessage(data.error || "Gagal masuk. Periksa email dan password Anda.");
        setLoading(false);
        return;
      }

      const target = callbackUrl || data.redirectUrl || "/nasabah/dashboard";
      router.push(target);
      router.refresh();
    } catch (err) {
      console.error("Login client error:", err);
      setErrorMessage("Terjadi gangguan koneksi ke server.");
      setLoading(false);
    }
  };

  return (
    <>
      {/* Error Alert */}
      {errorMessage && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3 text-red-700 text-sm">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-500" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Login Form */}
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="login-email" className="block text-xs font-semibold uppercase tracking-wider text-neutral-700 mb-2">
            Alamat Email
          </label>
          <div className="relative">
            <Mail className="w-5 h-5 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className="w-full pl-11 pr-4 py-3 rounded-xl border border-neutral-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-neutral-900 placeholder:text-neutral-400 text-sm transition-all outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="login-password" className="block text-xs font-semibold uppercase tracking-wider text-neutral-700 mb-2">
            Kata Sandi
          </label>
          <div className="relative">
            <Lock className="w-5 h-5 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full pl-11 pr-4 py-3 rounded-xl border border-neutral-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-neutral-900 placeholder:text-neutral-400 text-sm transition-all outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 px-4 rounded-xl bg-[#0D4A3E] hover:bg-[#09362D] text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Memproses Masuk...</span>
            </>
          ) : (
            <span>Masuk ke Akun</span>
          )}
        </button>
      </form>
    </>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-[#F6F8F7] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200/90 p-8 sm:p-10 relative">
        <div className="mb-5">
          <Link href="/" className="inline-flex items-center rounded-lg border border-slate-200/90 bg-[#F6F8F7] px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-[#18181B]">
            &larr; Kembali ke Beranda
          </Link>
        </div>
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-8">
          <Image src="/logo-ecobank.png" alt="Logo EcoBank" width={112} height={112} className="w-28 h-auto object-contain mb-4" priority />
          <h1 className="sr-only">Masuk</h1>
          <p className="text-sm text-slate-500 mt-1">
            Masuk ke portal layanan pengelolaan sampah &amp; saldo nasabah
          </p>
        </div>

        <Suspense
          fallback={
            <div className="flex justify-center items-center py-10">
              <Loader2 className="w-6 h-6 animate-spin text-[#0D4A3E]" />
            </div>
          }
        >
          <LoginForm />
        </Suspense>

        {/* Footer Link */}
        <div className="mt-8 pt-6 border-t border-slate-200/90 text-center">
          <p className="text-sm text-slate-600">
            Belum memiliki akun nasabah?{" "}
            <Link
              href="/register"
              className="font-semibold text-[#0D4A3E] hover:text-[#09362D] underline underline-offset-2"
            >
              Daftar Sekarang
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
