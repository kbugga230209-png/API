import "@testing-library/jest-dom/vitest";

// jsdom does not implement these, and our polling hook touches them on mount.
if (!("visibilityState" in document)) {
  Object.defineProperty(document, "visibilityState", { value: "visible", writable: true });
}
