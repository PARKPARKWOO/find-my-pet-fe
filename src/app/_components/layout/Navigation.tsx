"use client";

import { useState } from "react";
import Link from "next/link";
import { PawPrint } from "lucide-react";
import { useRouter } from "next/navigation";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { KakaoLoginDialog } from "../KakaoLoginDialog";
import { Button } from "../ui/button";
import NotificationBell from "@/app/_components/notification/NotificationBell";
import { requestLogout } from "@/lib/auth";
import { signalSession } from "@/lib/sessionSync";
import { SITE_NAVIGATION } from "@/lib/siteNavigation";
import useIsLoginStore from "@/store/loginStore";
import { useToast } from "@/hooks/use-toast";

const MOBILE_NAVIGATION = [
  ...SITE_NAVIGATION,
  { label: "상황별 반려동물 안내", href: "/faq" },
] as const;

export default function Navigation() {
  const router = useRouter();
  const isLogin = useIsLoginStore((state) => state.isLogin);
  const resolved = useIsLoginStore((state) => state.resolved);
  const unverified = useIsLoginStore((state) => state.unverified);
  const revision = useIsLoginStore((state) => state.revision);
  const setLogout = useIsLoginStore((state) => state.setLogout);
  const requestCheck = useIsLoginStore((state) => state.requestCheck);
  const doubtLogout = useIsLoginStore((state) => state.doubtLogout);
  const [ending, setEnding] = useState(false);
  const { toast, dismiss } = useToast();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const closeMenu = () => setIsMenuOpen(false);
  const handleLogout = async () => {
    // HttpOnly 쿠키는 JS 로 못 지운다 → revoke API 로 서버가 쿠키/Redis 정리.
    if (ending) return;
    dismiss(); // The notice of an earlier attempt must not outlive a logout that works.
    setEnding(true);
    setLogout();
    const revoked = await requestLogout();
    setEnding(false);
    if (!revoked) {
      // The session may still be alive. Every tab asks again instead of looking logged out.
      signalSession("doubt");
      doubtLogout();
      toast({
        variant: "destructive",
        duration: 10_000,
        title: "로그아웃을 확인하지 못했어요.",
        description: "아직 로그인되어 있을 수 있어요. 공용 기기라면 로그인 상태를 확인하고 다시 로그아웃해 주세요.",
      });
    }
    router.replace("/");
  };

  const registerCta = (className?: string) => {
    const linkClassName = `inline-flex h-10 items-center justify-center rounded-xl bg-action-primary px-4 text-sm font-semibold text-content-inverse transition-colors hover:bg-forest-strong ${className ?? ""}`;
    const button = (
      <Button
        className={className}
        onClick={closeMenu}
        disabled={ending}
      >
        소식 등록
      </Button>
    );

    if (!isLogin) return <KakaoLoginDialog>{button}</KakaoLoginDialog>;

    return (
      <Link href="/register" onClick={closeMenu} className={linkClassName}>
        소식 등록
      </Link>
    );
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-surface-raised/90 text-ink backdrop-blur-md">
      <nav aria-label="주 탐색" className="mx-auto flex h-16 w-full max-w-page items-center justify-between px-4 md:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2 text-lg font-extrabold tracking-tight text-ink">
          <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-xl bg-forest text-content-inverse">
            <PawPrint className="size-5" strokeWidth={2.2} />
          </span>
          파인드마이펫
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {SITE_NAVIGATION.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-lg px-3 py-2 text-[15px] font-medium text-content-secondary transition-colors hover:bg-surface-canvas hover:text-content-primary"
            >
              {item.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden md:block">{registerCta()}</div>
          {isLogin ? (
            <>
              <NotificationBell key={revision} />
              <Popover>
                <PopoverTrigger asChild>
                  <button type="button" className="rounded-full" aria-label="내 계정 메뉴">
                    <Avatar className="border border-ink/15">
                      <AvatarImage src="../../favicon.ico" alt="내 프로필" />
                      <AvatarFallback>-</AvatarFallback>
                    </Avatar>
                  </button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-36 p-2">
                  <div className="flex flex-col gap-1">
                    <Link
                      href="/profile"
                      className="rounded-md border border-input px-3 py-2 text-sm font-bold hover:bg-accent"
                    >
                      마이페이지
                    </Link>
                    <Button variant="outline" className="justify-start font-bold" onClick={handleLogout}>
                      로그아웃
                    </Button>
                  </div>
                </PopoverContent>
              </Popover>
            </>
          ) : (
            // One button for every state: a check must not close an open login window or take the focus away.
            <KakaoLoginDialog>
              <Button
                variant="outline"
                className={unverified ? "px-3" : undefined}
                disabled={ending}
                {...(unverified && { "aria-busy": !resolved, "aria-haspopup": undefined, "aria-expanded": undefined })}
                onClick={(event) => {
                  if (!unverified) return;
                  event.preventDefault(); // Ask the server instead of opening the login window.
                  if (resolved) requestCheck();
                }}
              >
                {ending ? "로그아웃 중…" : !unverified ? "로그인" : resolved ? "로그인 확인" : "확인 중…"}
              </Button>
            </KakaoLoginDialog>
          )}
          <button
            type="button"
            className="flex h-11 min-w-11 items-center justify-center rounded-md px-3 text-sm font-medium text-ink hover:bg-surface-paper md:hidden"
            aria-expanded={isMenuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setIsMenuOpen((open) => !open)}
          >
            메뉴
          </button>
        </div>
      </nav>

      <nav
        id="mobile-navigation"
        hidden={!isMenuOpen}
        aria-label="모바일 탐색"
        className="absolute inset-x-0 border-b border-ink/10 bg-surface-raised shadow-raised md:hidden"
      >
        <div className="mx-auto flex max-w-page flex-col gap-1 px-4 py-4">
          {MOBILE_NAVIGATION.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={closeMenu}
              className="rounded-md px-3 py-3 text-sm font-medium text-ink/80 hover:bg-surface-paper hover:text-forest"
            >
              {item.label}
            </Link>
          ))}
          <div className="px-3 pt-2">{registerCta("w-full")}</div>
        </div>
      </nav>
    </header>
  );
}
