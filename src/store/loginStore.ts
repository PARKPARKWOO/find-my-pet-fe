import { create } from "zustand";

export type Profile = { id?: string; email: string; name: string | null; role: string };

interface ILogin {
  profile: Profile | null;
  isLogin: boolean;
  resolved: boolean;
  suspended: boolean;
  /** The last check got no usable answer, so the visitor may still be logged in. */
  unverified: boolean;
  epoch: number;
  revision: number;
  /** AuthQueryCapture checks the session again whenever this changes. */
  requests: number;
  /** Pass true when another tab reported a change: this page may show someone else's view. */
  beginCheck: (reported?: boolean) => number;
  finishCheck: (epoch: number, profile: Profile | null, unverified?: boolean) => void;
  requestCheck: (epoch?: number) => void;
  /** The server did not confirm the logout, so the visitor may still be logged in. */
  doubtLogout: () => void;
  expire: (epoch: number) => void;
  setLogout: () => void;
}

// A server without member ids may send a missing email as "null". Never treat
// two sessions without a usable identity as the same author.
function identify({ id, email, role }: Profile) {
  const member = id || (email.includes("@") ? email : "");
  return member && member + " " + role;
}

// Never persist or broadcast the profile. Keep only the last draft owner's
// identity in this tab so re-authentication can restore the correct form.
const useIsLoginStore = create<ILogin>((set, get) => {
  let owner = "";
  let checked = false;
  let doubtful = false;
  let asked = false; // The member pressed a button to start the check that is running.
  const guest = { isLogin: false, profile: null, suspended: false, unverified: false };
  return {
    ...guest,
    resolved: false,
    epoch: 0,
    revision: 0,
    requests: 0,
    beginCheck(reported = false) {
      if (reported) checked = true;
      const { unverified } = get(); // Still true while asking again.
      const epoch = get().epoch + 1;
      set({ ...guest, epoch, resolved: false, suspended: !!owner, unverified });
      return epoch;
    },
    finishCheck(epoch, profile, unverified = false) {
      if (get().epoch !== epoch) return;
      // After an unconfirmed logout a refusal can be part of the same failure.
      // Take it for a logout only when the member asked for this check.
      if (profile || (asked && !unverified)) doubtful = false;
      asked = false;
      const unsure = unverified || doubtful;
      if (!profile) {
        // Without an answer, the next one is still the first.
        if (!unverified) checked = true;
        set({ ...guest, resolved: true, suspended: !!owner, unverified: unsure });
        return;
      }
      const next = identify(profile);
      // The first answer belongs to the cookie this page already loaded with.
      const changed = checked && (!next || next !== owner);
      checked = true;
      owner = next;
      set({
        profile, isLogin: true, resolved: true, suspended: false, unverified: false,
        revision: get().revision + (changed ? 1 : 0),
      });
    },
    // One refused request can be a passing failure. Ask the server again before
    // giving up a page someone may still be writing on.
    requestCheck(epoch) {
      if (epoch !== undefined && (get().epoch !== epoch || !get().isLogin)) return;
      asked = epoch === undefined;
      set({ requests: get().requests + 1 });
    },
    doubtLogout() {
      doubtful = true;
      asked = false;
      set({ unverified: true, requests: get().requests + 1 });
    },
    expire(epoch) {
      if (get().epoch !== epoch || !get().isLogin) return;
      set({ ...guest, epoch: epoch + 1, resolved: true, suspended: !!owner, revision: get().revision + (owner ? 0 : 1) });
    },
    setLogout() {
      owner = "";
      checked = true;
      doubtful = false;
      set({ ...guest, resolved: true, epoch: get().epoch + 1, revision: get().revision + 1 });
    },
  };
});

export default useIsLoginStore;
