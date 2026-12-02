type Native = {
  platform(): string;
  nativeVersion(): string;
  loadSettings(): string;
  saveSettings(json: string): boolean;
  planChain(agentsJson: string, message: string): string;
  speak(text: string): void;
  signInGoogle(clientId: string): void;
  openUrl(url: string): void;
  vibrate(ms: number): void;
};

declare global {
  interface Window {
    ZotoNative?: Native;
    ZotoAuth?: (payload: unknown) => void;
  }
}

export const native: Native | undefined =
  typeof window !== "undefined" ? window.ZotoNative : undefined;

export const isNative = !!native;

export const bridge = {
  platform: () => (native ? native.platform() : "web"),
  version: () => {
    try {
      return native ? native.nativeVersion() : "web";
    } catch {
      return "web";
    }
  },
  loadSettings: (): string => {
    try {
      return native ? native.loadSettings() || "" : "";
    } catch {
      return "";
    }
  },
  saveSettings: (json: string): boolean => {
    try {
      return native ? native.saveSettings(json) : false;
    } catch {
      return false;
    }
  },
  planChain: (agentsJson: string, message: string): string => {
    try {
      return native ? native.planChain(agentsJson, message) || "" : "";
    } catch {
      return "";
    }
  },
  speak: (text: string) => {
    try {
      native?.speak(text);
    } catch {
      /* ignore */
    }
  },
  signInGoogle: (clientId: string) => {
    try {
      native?.signInGoogle(clientId);
    } catch {
      window.ZotoAuth?.({ error: "Login native tidak tersedia." });
    }
  },
  openUrl: (url: string) => {
    try {
      if (native) native.openUrl(url);
      else window.open(url, "_blank", "noopener");
    } catch {
      /* ignore */
    }
  },
  vibrate: (ms = 12) => {
    try {
      if (native) native.vibrate(ms);
      else navigator.vibrate?.(ms);
    } catch {
      /* ignore */
    }
  },
};
