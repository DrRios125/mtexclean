"use client";

type ConnectivityListener = (isOnline: boolean) => void;

const listeners = new Set<ConnectivityListener>();
let initialized = false;

function broadcast(isOnline: boolean) {
  listeners.forEach((listener) => {
    listener(isOnline);
  });
}

function initialize() {
  if (initialized || typeof window === "undefined") {
    return;
  }

  initialized = true;

  window.addEventListener("online", () => {
    broadcast(true);
  });
  window.addEventListener("offline", () => {
    broadcast(false);
  });
}

export const connectivityService = {
  isOnline() {
    if (typeof navigator === "undefined") {
      return true;
    }

    return navigator.onLine;
  },

  subscribe(listener: ConnectivityListener) {
    initialize();
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  },
};
