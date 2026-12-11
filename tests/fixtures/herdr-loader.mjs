export function resolve(specifier, context, nextResolve) {
  if (["gpui-kit", "gpui-base", "herdr"].includes(specifier)) {
    return { url: new URL("./herdr-host.mjs", import.meta.url).href, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}
