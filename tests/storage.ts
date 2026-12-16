// Node 24 sem --experimental-webstorage não oferece sessionStorage.
if (typeof sessionStorage === 'undefined') {
  Object.defineProperty(globalThis, 'sessionStorage', { value: { getItem: () => null } });
}
