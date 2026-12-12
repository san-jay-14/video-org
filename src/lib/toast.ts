import { toast as glassToast } from "@ui-sdk/react/toast";

// The toaster is glass, so its code loads the first time a toast is shown, not with every page.
let wanted = false;
const listeners = new Set<() => void>();

function want() {
  if (wanted) return;
  wanted = true;
  listeners.forEach((listener) => listener());
}

export const toastWanted = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  get: () => wanted,
};

export const toast = {
  error(message: string) {
    want();
    return glassToast.error(message);
  },
  success(message: string) {
    want();
    return glassToast.success(message);
  },
};
