"use client";

import { initializePaddle, type Paddle, type PaddleEventData } from "@paddle/paddle-js";
import { PADDLE_CLIENT_TOKEN, PADDLE_ENVIRONMENT, isPaddleReady } from "@/lib/env";

let paddlePromise: Promise<Paddle | undefined> | null = null;
let listener: ((event: PaddleEventData) => void) | null = null;

// Paddle.js is a global singleton with one event callback, so components subscribe through here.
export function loadPaddle() {
  if (!isPaddleReady) return Promise.resolve(undefined);
  paddlePromise ??= initializePaddle({
    environment: PADDLE_ENVIRONMENT,
    token: PADDLE_CLIENT_TOKEN,
    eventCallback: (event) => listener?.(event),
    checkout: { settings: { displayMode: "overlay", theme: "light", allowLogout: false } },
  })
    .catch((err) => {
      console.error("Paddle.js failed to load", err);
      return undefined;
    })
    .then((instance) => {
      // Let the next click retry after a blocked or failed download.
      if (!instance) paddlePromise = null;
      return instance;
    });
  return paddlePromise;
}

export function onPaddleEvent(fn: (event: PaddleEventData) => void) {
  listener = fn;
  return () => {
    if (listener === fn) listener = null;
  };
}
