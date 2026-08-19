/**
 * Stand-in for `sharp` so `@xenova/transformers` can be imported for its text
 * (feature-extraction) pipeline without requiring sharp's native binary. This
 * app never processes images, so every call throws loudly instead of silently
 * producing a wrong image if that ever changes.
 */
function unsupported() {
  throw new Error(
    "sharp is stubbed out in this project (text-only Transformers.js usage). " +
      "Install the real `sharp` package if image processing is ever needed.",
  );
}

module.exports = new Proxy(unsupported, {
  apply: unsupported,
  construct: unsupported,
  get(target, prop) {
    if (prop === "default") return module.exports;
    if (prop in target) return target[prop];
    return unsupported;
  },
});
