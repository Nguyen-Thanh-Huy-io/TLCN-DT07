"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AlertCircle, Loader2 } from "lucide-react";
import { Header } from "@/components/hisgo/Header";
import { Footer } from "@/components/hisgo/Footer";
import { APP_ROUTES } from "@/constants/routes";
import {
  GOOGLE_OAUTH_PARAMS,
  PublicAuthService,
} from "@/services/auth/public-auth.service";

function GoogleCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const processedRef = useRef(false);

  const oauthError = searchParams.get(GOOGLE_OAUTH_PARAMS.ERROR);
  const initialError = oauthError
    ? searchParams.get(GOOGLE_OAUTH_PARAMS.ERROR_DESCRIPTION) ||
      "Đăng nhập bằng Google đã bị hủy hoặc không thành công."
    : null;

  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const errorMessage = initialError ?? runtimeError;

  useEffect(() => {
    if (initialError || processedRef.current) return;
    processedRef.current = true;

    const finalize = async () => {
      const accessToken = searchParams.get(GOOGLE_OAUTH_PARAMS.ACCESS_TOKEN);
      const code = searchParams.get(GOOGLE_OAUTH_PARAMS.CODE);
      const state = searchParams.get(GOOGLE_OAUTH_PARAMS.STATE);

      // Xóa tham số chứa token/code khỏi thanh địa chỉ ngay sau khi đã đọc
      if (typeof window !== "undefined") {
        window.history.replaceState({}, document.title, APP_ROUTES.GOOGLE_CALLBACK);
      }

      const result = accessToken
        ? PublicAuthService.completeGoogleCallbackParams(searchParams)
        : code && state
          ? await PublicAuthService.completeGoogleCodeExchange(code, state)
          : {
              success: false,
              message: "Thiếu thông tin xác thực từ Google. Vui lòng thử lại.",
            };

      if (!result.success) {
        setRuntimeError(
          result.message || "Không thể hoàn tất đăng nhập bằng Google.",
        );
        return;
      }

      const target = PublicAuthService.consumeGooglePostAuthRedirect(
        result.isNewUser ? "/chuong-trinh-hoc" : APP_ROUTES.DASHBOARD,
      );
      router.replace(target);
    };

    void finalize();
  }, [initialError, router, searchParams]);

  return (
    <div className="min-h-screen flex flex-col bg-[radial-gradient(circle_at_12%_5%,rgba(255,255,255,0.72),transparent_30%),linear-gradient(135deg,#f6f0e4_0%,#ece4d3_100%)]">
      <Header activeTab="account" />

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-14 md:py-20">
        <div className="rounded-2xl border border-[#d7c5a1] bg-[rgba(250,246,238,0.92)] p-7 sm:p-8 text-center shadow-[0_20px_60px_rgba(80,47,17,0.08)]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#7a1d1f]">
            HISGO
          </p>

          {errorMessage ? (
            <>
              <div className="mx-auto mt-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-700">
                <AlertCircle size={24} />
              </div>
              <h1 className="mt-4 font-[family-name:var(--font-heading)] text-2xl font-bold text-[#172b46]">
                Đăng nhập Google chưa hoàn tất
              </h1>
              <p
                role="alert"
                className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
              >
                {errorMessage}
              </p>
              <div className="mt-6 flex flex-col gap-2.5">
                <Link
                  href={APP_ROUTES.LOGIN}
                  className="flex h-11 w-full items-center justify-center rounded-lg bg-[#6e181b] text-sm font-semibold text-white transition hover:bg-[#501013]"
                >
                  Quay lại trang đăng nhập
                </Link>
                <Link
                  href={APP_ROUTES.DASHBOARD}
                  className="text-xs font-semibold text-[#6e181b] hover:underline"
                >
                  ← Về trang chủ
                </Link>
              </div>
            </>
          ) : (
            <>
              <div className="mx-auto mt-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#f4ebda] text-[#6e181b]">
                <Loader2 size={24} className="animate-spin" />
              </div>
              <h1 className="mt-4 font-[family-name:var(--font-heading)] text-2xl font-bold text-[#172b46]">
                Đang hoàn tất đăng nhập...
              </h1>
              <p className="mt-2 text-sm text-[#504640]">
                Hệ thống đang xác thực tài khoản Google của bạn. Vui lòng đợi trong giây lát.
              </p>
            </>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default function GoogleCallbackPage() {
  return (
    <Suspense fallback={null}>
      <GoogleCallbackContent />
    </Suspense>
  );
}
