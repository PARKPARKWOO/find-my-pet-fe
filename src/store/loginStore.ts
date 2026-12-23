import { create } from "zustand";

export type Profile = { email: string; name: string | null; role: string };

interface ILogin {
  profile: Profile | null;
  isLogin: boolean;
  resolved: boolean;
  suspended: boolean;
  epoch: number;
  revision: number;
  beginCheck: () => number;
  finishCheck: (epoch: number, profile: Profile | null) => void;
  expire: (epoch: number) => void;
  setLogout: () => void;
}

// Never persist or broadcast the profile. Keep only the last draft owner's
// identity in this tab so re-authentication can restore the correct form.
const useIsLoginStore = create<ILogin>((set, get) => {
  let owner: Pick<Profile, "email" | "role"> | null = null;
  const guest = { isLogin: false, profile: null, suspended: false };
  return {
    ...guest,
    resolved: false,
    epoch: 0,
    revision: 0,
    beginCheck() {
      const epoch = get().epoch + 1;
      set({ ...guest, epoch, resolved: false, suspended: !!owner });
      return epoch;
    },
    finishCheck(epoch, profile) {
      if (get().epoch !== epoch) return;
      if (!profile) {
        set({ ...guest, resolved: true, suspended: !!owner });
        return;
      }
      // A nullable legacy email may arrive as the string "null". Never
      // treat two sessions without a usable identity as the same author.
      const known = profile.email.includes("@");
      const changed = !known || owner?.email !== profile.email || owner?.role !== profile.role;
      owner = known ? { email: profile.email, role: profile.role } : null;
      set({
        profile, isLogin: true, resolved: true, suspended: false,
        revision: get().revision + (changed ? 1 : 0),
      });
    },
    expire(epoch) {
      if (get().epoch !== epoch || !get().isLogin) return;
      set({ ...guest, epoch: epoch + 1, resolved: true, suspended: !!owner, revision: get().revision + (owner ? 0 : 1) });
    },
    setLogout() {
      owner = null;
      set({ ...guest, resolved: true, epoch: get().epoch + 1, revision: get().revision + 1 });
    },
  };
});

export default useIsLoginStore;
