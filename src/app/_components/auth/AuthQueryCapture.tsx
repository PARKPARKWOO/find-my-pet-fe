"use client";

import { useEffect } from "react";
import { z } from "zod";
import apiClient from "@/lib/api";
import { clearProfileCache } from "@/lib/auth";
import { signalSession, watchSession } from "@/lib/sessionSync";
import useIsLoginStore from "@/store/loginStore";

const currentUser = z.object({
  success: z.literal(true),
  data: z.object({
    email: z.string().trim().nullable().transform(value => value && value !== "null" ? value : ""),
    role: z.string().trim().min(1),
    name: z.string().nullish().transform(value => value && value !== "null" ? value : null),
  }),
});

export default function AuthQueryCapture() {
  useEffect(() => {
    const { beginCheck, finishCheck, setLogout } = useIsLoginStore.getState();
    let request: AbortController | undefined;
    const check = async (callback = false) => {
      request?.abort();
      request = new AbortController();
      const { signal } = request;
      const epoch = beginCheck();
      // Strict Mode can tear down the first effect immediately. Avoid two
      // simultaneous probes while the gateway might rotate a cookie.
      await Promise.resolve();
      if (signal.aborted) return;
      try {
        const response = await apiClient.get("/user/me", { signal });
        if (signal.aborted || useIsLoginStore.getState().epoch !== epoch) return;
        const result = currentUser.safeParse(response.data);
        finishCheck(epoch, result.success ? result.data.data : null);
        if (callback) signalSession("check");
      } catch {
        if (!signal.aborted && useIsLoginStore.getState().epoch === epoch) {
          finishCheck(epoch, null);
          if (callback) signalSession("check");
        }
      }
    };
    clearProfileCache();
    const stop = watchSession(signal => {
      if (signal === "logout") {
        request?.abort();
        setLogout();
      } else {
        void check();
      }
    });
    // OAuth returns by full navigation. Check once here, not again in Auth.tsx.
    void check(window.location.pathname === "/auth/kakao");
    return () => {
      stop();
      request?.abort();
    };
  }, []);
  return null;
}
