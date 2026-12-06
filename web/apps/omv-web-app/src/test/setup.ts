// SPDX-License-Identifier: GPL-3.0-or-later
// Runs before every test file: Testing Library's matchers and clean-up, the MSW server on the
// contract's examples, and the network guard that fails any test whose request nothing answered.
import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, vi } from "vitest";
import { failOnLeakedRequests, installNetworkGuard } from "./networkGuard.ts";
import { seenCalls, server } from "./server.ts";

configure({ asyncUtilTimeout: 3000 });

installNetworkGuard();

// Web Animations: cancel() rejects the animation's `finished` promise and marks that promise handled
// (the spec's [[PromiseIsHandled]]), so a browser reports nothing when no one waits on it. happy-dom
// rejects it without that mark, and a component that cancels its animation on unmount (the reach
// picture's light) fails the run with an unhandled AbortError. Mark it handled, as the spec does;
// anyone who awaits `finished` still sees the rejection.
const AnimationClass = (globalThis as { Animation?: typeof Animation })
  .Animation;
if (AnimationClass !== undefined) {
  // Inherited: happy-dom's window class extends its own implementation.
  const cancel = Reflect.get(AnimationClass.prototype, "cancel") as
    ((this: Animation) => void) | undefined;
  if (typeof cancel === "function") {
    Object.defineProperty(AnimationClass.prototype, "cancel", {
      configurable: true,
      writable: true,
      value(this: Animation) {
        this.finished.catch(() => undefined);
        cancel.call(this);
      },
    });
  }
}

beforeAll(() => {
  // "bypass": a request no handler answers goes on to the network guard below, which refuses it.
  server.listen({ onUnhandledFrame: "bypass" });
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
  seenCalls.length = 0;
  vi.useRealTimers();
  vi.restoreAllMocks();
  failOnLeakedRequests();
});

afterAll(() => {
  server.close();
});
