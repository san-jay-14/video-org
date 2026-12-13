// A small store for the two kinds of message the app shows. `Toaster` renders it.
export type Toast = { id: number; kind: "error" | "success"; message: string };

let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function emit(next: Toast[]) {
  toasts = next;
  listeners.forEach((listener) => listener());
}

function show(kind: Toast["kind"], message: string) {
  const id = nextId++;
  emit([...toasts, { id, kind, message }]);
  setTimeout(() => emit(toasts.filter((t) => t.id !== id)), 5000);
}

export const toastStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  get: () => toasts,
};

export const toast = {
  error: (message: string) => show("error", message),
  success: (message: string) => show("success", message),
};
