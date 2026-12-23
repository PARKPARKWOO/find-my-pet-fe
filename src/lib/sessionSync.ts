// This event is only an invalidation hint. A login always requires /user/me.
const channelName = "fmp:session";
type Signal = "logout" | "check";

export function signalSession(signal: Signal) {
  try {
    window.localStorage.setItem(channelName, signal + ":" + crypto.randomUUID());
  } catch {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(channelName);
    channel.postMessage(signal);
    channel.close();
  }
}

export function watchSession(onSignal: (signal: Signal) => void) {
  const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(channelName) : null;
  if (channel) channel.onmessage = event => {
    if (event.data === "check" || event.data === "logout") onSignal(event.data);
  };
  const storage = (event: StorageEvent) => {
    if (event.key === channelName && event.newValue) {
      onSignal(event.newValue.startsWith("logout:") ? "logout" : "check");
    } else if (event.key === null || (event.key === "email" && event.newValue)) {
      // A legacy tab may still cache the profile on login.
      onSignal("check");
    }
  };
  const restore = (event: PageTransitionEvent) => {
    if (event.persisted) onSignal("check");
  };
  window.addEventListener("storage", storage);
  window.addEventListener("pageshow", restore);
  return () => {
    window.removeEventListener("storage", storage);
    window.removeEventListener("pageshow", restore);
    channel?.close();
  };
}
