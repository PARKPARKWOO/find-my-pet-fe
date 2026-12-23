"use client";

import { useEffect } from "react";
import { z } from "zod";
import apiClient from "@/lib/api";
import { clearProfileCache, isUnauthorizedError } from "@/lib/auth";
import { signalSession, watchSession } from "@/lib/sessionSync";
import useIsLoginStore from "@/store/loginStore";

const currentUser = z.object({
  success: z.literal(true),
  data: z.object({
    id: z.string().trim().min(1).optional().catch(undefined),
    email: z.string().trim().nullable().transform(value => value && value !== "null" ? value : ""),
    role: z.string().trim().min(1),
    name: z.string().nullish().transform(value => value && value !== "null" ? value : null),
  }),
});

export default function AuthQueryCapture() {
  useEffect(() => {
    const { beginCheck, finishCheck, expire, setLogout, doubtLogout } = useIsLoginStore.getState();
    let request: AbortController | undefined;
    let doubting = false;

    // `keep` leaves the page as it is until the server confirms the session ended.
    const check = async ({ callback = false, keep = false, reported = false } = {}) => {
      request?.abort();
      request = new AbortController();
      const { signal } = request;
      const epoch = keep ? useIsLoginStore.getState().epoch : beginCheck(reported);
      const stale = () => signal.aborted || useIsLoginStore.getState().epoch !== epoch;
      // Strict Mode can tear down the first effect immediately. Avoid two
      // simultaneous probes while the gateway might rotate a cookie.
      await Promise.resolve();
      if (stale()) return;
      try {
        const response = await apiClient.get("/user/me", { signal });
        if (stale()) return;
        finishCheck(epoch, currentUser.parse(response.data).data);
      } catch (error) {
        if (stale()) return;
        const refused = isUnauthorizedError(error);
        if (!keep) finishCheck(epoch, null, !refused);
        else if (refused) expire(epoch);
      }
      if (callback) signalSession("check");
    };

    clearProfileCache();
    const stopWatching = watchSession(signal => {
      if (signal === "logout") {
        request?.abort();
        setLogout();
      } else if (signal === "doubt") {
        doubtLogout();
      } else {
        void check({ reported: true });
      }
    });
    const stopRequests = useIsLoginStore.subscribe((state, previous) => {
      if (state.requests === previous.requests) return;
      if (!state.isLogin) void check();
      else if (!doubting) {
        // Several refused requests need only one answer.
        doubting = true;
        void check({ keep: true }).finally(() => { doubting = false; });
      }
    });
    // The notice asks the member to come back to this tab, so look again on return.
    const recheckOnReturn = () => {
      const { resolved, suspended, unverified } = useIsLoginStore.getState();
      if (document.visibilityState === "visible" && resolved && (suspended || unverified)) void check();
    };
    document.addEventListener("visibilitychange", recheckOnReturn);
    // OAuth returns by full navigation. Check once here, not again in Auth.tsx.
    void check({ callback: window.location.pathname === "/auth/kakao" });
    return () => {
      stopWatching();
      stopRequests();
      document.removeEventListener("visibilitychange", recheckOnReturn);
      request?.abort();
    };
  }, []);
  return null;
}
