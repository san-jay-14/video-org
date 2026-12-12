import { useEffect } from "react";

// The last element outside any dialog that received focus: what to return to when a dialog closes.
// Read in an effect, because a dialog moves focus into itself, and its page can go inert and drop focus, as it opens.
let lastFocused: Element | null = null;
if (typeof document !== "undefined") {
  document.addEventListener(
    "focusin",
    (event) => {
      const target = event.target as Element;
      if (!target.closest('[role="dialog"], [role="alertdialog"]')) lastFocused = target;
    },
    true,
  );
}

/** The page stays inert and the dialog may take focus back until it has finished closing, so focus is set again each frame until it holds. */
function restore(target: Element | null) {
  if (!(target instanceof HTMLElement)) return;
  let tries = 0;
  const attempt = () => {
    if (!target.isConnected) return;
    target.focus();
    const settled = document.activeElement === target && !document.querySelector('[role="dialog"], [role="alertdialog"]');
    if (!settled && ++tries < 90) requestAnimationFrame(attempt);
  };
  attempt();
}

/**
 * Our dialogs are opened by buttons that hold state, not by a trigger the dialog knows about,
 * so remember the element that had focus when the dialog opened and give focus back when it closes.
 */
export function useRestoreFocus(open: boolean) {
  useEffect(() => {
    if (!open) return;
    const opener = lastFocused;
    return () => restore(opener);
  }, [open]);
}
