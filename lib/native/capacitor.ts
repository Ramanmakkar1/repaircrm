/**
 * The iOS / Android app, seen from the page.
 *
 * The native shells (mobile/) are Capacitor WebViews that load this site. On
 * that origin Capacitor injects `window.Capacitor`, with the native plugins
 * the shell bundles under `Capacitor.Plugins`. Reading them from the window —
 * instead of importing @capacitor/* into the web bundle — keeps the website's
 * dependencies and bundle exactly as they were: in a normal browser every
 * function here is a cheap no-op.
 *
 * Only the handful of plugin methods the site actually calls are typed.
 * Client-only.
 */

type Listener = { remove: () => Promise<void> };
/**
 * What a plugin's addListener returns. The bridge Capacitor injects into the
 * page hands back the handle itself, not a promise (only @capacitor/core,
 * which this site does not bundle, wraps it in one). A `.then` on it threw at
 * launch in both apps, so callers must `await` it or `Promise.resolve` it.
 */
type ListenerResult = Listener | Promise<Listener>;
type PushPermission = { receive: "prompt" | "prompt-with-rationale" | "granted" | "denied" };

type Plugins = {
  App?: {
    addListener(event: "appUrlOpen", cb: (e: { url: string }) => void): ListenerResult;
    getLaunchUrl(): Promise<{ url: string } | undefined>;
  };
  Browser?: {
    open(options: { url: string; presentationStyle?: "fullscreen" | "popover" }): Promise<void>;
    close(): Promise<void>;
  };
  Haptics?: {
    impact(options: { style: "LIGHT" | "MEDIUM" | "HEAVY" }): Promise<void>;
    notification(options: { type: "SUCCESS" | "WARNING" | "ERROR" }): Promise<void>;
  };
  SplashScreen?: { hide(options?: { fadeOutDuration?: number }): Promise<void> };
  StatusBar?: { setStyle(options: { style: "DARK" | "LIGHT" | "DEFAULT" }): Promise<void> };
  Camera?: {
    /** Deprecated in @capacitor/camera 8, but the one call that returns the full image as base64. */
    getPhoto(options: {
      resultType: "base64";
      source: "CAMERA";
      quality?: number;
      width?: number;
      correctOrientation?: boolean;
      saveToGallery?: boolean;
    }): Promise<{ base64String?: string; format: string }>;
  };
  PushNotifications?: {
    checkPermissions(): Promise<PushPermission>;
    requestPermissions(): Promise<PushPermission>;
    register(): Promise<void>;
    /** Android only. */
    createChannel(channel: { id: string; name: string; description?: string; importance?: 1 | 2 | 3 | 4 | 5 }): Promise<void>;
    addListener(event: "registration", cb: (token: { value: string }) => void): ListenerResult;
    addListener(event: "registrationError", cb: (error: { error: string }) => void): ListenerResult;
    addListener(
      event: "pushNotificationActionPerformed",
      cb: (action: { notification: { data?: Record<string, unknown> } }) => void,
    ): ListenerResult;
  };
};

type CapacitorGlobal = {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  isPluginAvailable?: (name: string) => boolean;
  Plugins?: Plugins;
};

function capacitor(): CapacitorGlobal | null {
  if (typeof window === "undefined") return null;
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  return cap?.isNativePlatform?.() ? cap : null;
}

/** True inside the iOS / Android app. Always false on the server and in browsers. */
export function isNativeApp(): boolean {
  return capacitor() !== null;
}

/**
 * Whether a `tel:` link will ring a phone here: inside the app, and in a phone
 * or tablet browser (iPadOS reports itself as a Mac, so a Mac with a touch
 * screen counts too). On a PC or a Mac, `tel:` opens the system's "pick an app"
 * box instead, so callers offer to copy the number. False on the server.
 */
export function canPlaceCalls(): boolean {
  if (typeof navigator === "undefined") return false;
  if (isNativeApp()) return true;
  if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) return true;
  return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
}

/** "ios" | "android" inside the app, null elsewhere. */
export function nativePlatform(): "ios" | "android" | null {
  const platform = capacitor()?.getPlatform?.();
  return platform === "ios" || platform === "android" ? platform : null;
}

/** A native plugin, or null when not in the app or the shell does not bundle it. */
export function nativePlugin<K extends keyof Plugins>(name: K): NonNullable<Plugins[K]> | null {
  const cap = capacitor();
  if (!cap) return null;
  if (cap.isPluginAvailable && !cap.isPluginAvailable(name)) return null;
  return (cap.Plugins?.[name] as NonNullable<Plugins[K]> | undefined) ?? null;
}

/** A short haptic tick inside the app; false when there are no native haptics. */
export function nativeHaptic(kind: "tap" | "success" | "error" = "tap"): boolean {
  const haptics = nativePlugin("Haptics");
  if (!haptics) return false;
  const done =
    kind === "tap"
      ? haptics.impact({ style: "LIGHT" })
      : haptics.notification({ type: kind === "success" ? "SUCCESS" : "ERROR" });
  done.catch(() => {});
  return true;
}

/** The user-agent marker the shells append (mobile/capacitor.config.json). */
export const NATIVE_UA_MARKER = "RepairsHelperApp";

/**
 * Whether the shell says push is set up. Android crashes on register() until
 * google-services.json is added, so its config appends "push-off" to the user
 * agent until the owner has done that (mobile/README.md).
 */
export function nativePushEnabled(): boolean {
  return isNativeApp() && !/\bpush-off\b/.test(navigator.userAgent);
}
