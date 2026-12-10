import { useRef } from "react";

/**
 * Radix only returns focus to a Trigger, but our dialogs are opened from buttons that hold state.
 * Remember the element that had focus when the dialog opened and give focus back on close.
 */
export function useRestoreFocus() {
  const opener = useRef<Element | null>(null);
  return {
    onOpenAutoFocus: () => {
      opener.current = document.activeElement;
    },
    onCloseAutoFocus: (event: Event) => {
      if (opener.current instanceof HTMLElement && opener.current.isConnected) {
        event.preventDefault();
        opener.current.focus();
      }
    },
  };
}
