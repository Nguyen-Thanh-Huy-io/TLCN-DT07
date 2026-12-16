"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { Header } from "@/components/hisgo/Header";
import { Footer } from "@/components/hisgo/Footer";
import { GoogleAuthButton } from "@/components/auth/GoogleAuthButton";
import { EmailOtpVerifyPanel } from "@/components/auth/EmailOtpVerifyPanel";
import {
  PublicAuthService,
  resolveSafeAuthRedirect,
} from "@/services/auth/public-auth.service";
import { useAuthSession } from "@/services/auth/use-auth-session";

// Khớp AuthUtilsService.validatePassword phía backend: ≥ 8 ký tự, có hoa, thường, số và
// một ký tự đặc biệt trong tập !@#$%^&*(),.?":{}|<>
const PASSWORD_RULE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>]).{8,}$/;

const INPUT_CLASS =
  "h-11 w-full rounded-lg border border-[#d7c5a1] bg-white px-3.5 text-sm text-[#302622] outline-none placeholder:text-[#9a8d7e] focus:ring-2 focus:ring-[#6e181b]/30";

enum RegisterStep {
  FORM = "FORM",
  VERIFY_OTP = "VERIFY_OTP",
}

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionUser = useAuthSession();
  const redirectTo = resolveSafeAuthRedirect(searchParams.get("redirect"), "/chuong-trinh-hoc");

  const [step, setStep] = useState<RegisterStep>(RegisterStep.FORM);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [finishingLogin, setFinishingLogin] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (sessionUser) {
      router.replace(redirectTo);
    }
  }, [redirectTo, router, sessionUser]);

  const finishAndSignIn = async () => {
    setFinishingLogin(true);
    const loggedIn = await PublicAuthService.login(email.trim(), password);
    setFinishingLogin(false);
    if (!loggedIn.success) {
      router.push(`/login?redirect=${encodeURIComponent(redirectTo)}`);
      return;
    }
    router.push(redirectTo);
    router.refresh();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;
    if (username.trim().length < 3) {
      setError("Tên hiển thị cần ít nhất 3 ký tự.");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setError("Vui lòng nhập địa chỉ email hợp lệ.");
      return;
    }
    if (!PASSWORD_RULE.test(password)) {
      setError("Mật khẩu cần ít nhất 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.");
      return;
    }
    if (password !== confirm) {
      setError("Mật khẩu nhập lại không khớp.");
      return;
    }
    setLoading(true);
    setError(null);

    const created = await PublicAuthService.register({ username: username.trim(), email: email.trim(), password });
    setLoading(false);
    if (!created.success) {
      setError(created.message || "Không thể tạo tài khoản.");
      return;
    }

    setStep(RegisterStep.VERIFY_OTP);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[radial-gradient(circle_at_12%_5%,rgba(255,255,255,0.72),transparent_30%),linear-gradient(135deg,#f6f0e4_0%,#ece4d3_100%)]">
      <Header activeTab="account" />

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-14 md:py-20">
        <div className="rounded-2xl border border-[#d7c5a1] bg-[rgba(250,246,238,0.92)] p-7 sm:p-8 shadow-[0_20px_60px_rgba(80,47,17,0.08)]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#7a1d1f]">HISGO</p>
          <h1 className="mt-2 font-[family-name:var(--font-heading)] text-3xl font-bold text-[#172b46]">
            {step === RegisterStep.VERIFY_OTP ? "Xác minh email" : "Tạo tài khoản"}
          </h1>

          <div className="mt-4 grid grid-cols-2 gap-1.5" aria-label="Các bước đăng ký">
            <div
              className={`rounded-lg border px-2 py-1.5 text-center text-[11px] font-bold ${
                step === RegisterStep.FORM
                  ? "border-[#7A1F24] bg-[#7A1F24] text-white"
                  : "border-emerald-300 bg-emerald-50 text-emerald-800"
              }`}
            >
              1. Thông tin tài khoản
            </div>
            <div
              className={`rounded-lg border px-2 py-1.5 text-center text-[11px] font-bold ${
                step === RegisterStep.VERIFY_OTP
                  ? "border-[#7A1F24] bg-[#7A1F24] text-white"
                  : "border-[#E2D5B8] bg-white/70 text-[#7A6B57]"
              }`}
            >
              2. Xác minh OTP
            </div>
          </div>

          {step === RegisterStep.VERIFY_OTP ? (
            <EmailOtpVerifyPanel
              email={email.trim()}
              busy={finishingLogin}
              onVerified={finishAndSignIn}
              onSkip={finishAndSignIn}
            />
          ) : (
            <>
              <p className="mt-3 text-sm text-[#504640]">
                Đăng ký miễn phí để theo học các lộ trình và lưu tiến độ của bạn.
              </p>

              <form noValidate onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="username" className="mb-1.5 block text-xs font-semibold text-[#302622]">
                    Tên hiển thị
                  </label>
                  <input
                    id="username"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="vd: nguyenvana"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="email" className="mb-1.5 block text-xs font-semibold text-[#302622]">
                    Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ban@email.com"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="password" className="mb-1.5 block text-xs font-semibold text-[#302622]">
                    Mật khẩu
                  </label>
                  <div className="relative">
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="h-11 w-full rounded-lg border border-[#d7c5a1] bg-white pl-3.5 pr-10 text-sm text-[#302622] outline-none placeholder:text-[#9a8d7e] focus:ring-2 focus:ring-[#6e181b]/30"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#776b61] hover:text-[#302622] cursor-pointer"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  <p className="mt-1 text-[11px] text-[#776b61]">
                    ≥ 8 ký tự, có chữ hoa, chữ thường, số và một ký tự đặc biệt như ! @ # $ % &amp; *
                  </p>
                </div>
                <div>
                  <label htmlFor="confirm" className="mb-1.5 block text-xs font-semibold text-[#302622]">
                    Nhập lại mật khẩu
                  </label>
                  <input
                    id="confirm"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>

                {error && (
                  <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="flex h-11 w-full cursor-pointer items-center justify-center rounded-lg bg-[#6e181b] text-sm font-semibold text-white transition hover:bg-[#501013] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? "Đang tạo tài khoản..." : "Đăng ký"}
                </button>
              </form>

              <GoogleAuthButton
                mode="register"
                redirectTo={redirectTo}
                disabled={loading}
                onError={setError}
              />
            </>
          )}

          <p className="mt-6 text-center text-xs text-[#776b61]">
            Đã có tài khoản?{" "}
            <Link
              href={`/login?redirect=${encodeURIComponent(redirectTo)}`}
              className="font-semibold text-[#6e181b] hover:underline"
            >
              Đăng nhập
            </Link>
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterForm />
    </Suspense>
  );
}
