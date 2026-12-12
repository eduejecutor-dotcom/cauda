/**
 * Runtime env reads. Accessing process.env with a *variable* key stops the
 * bundler from statically inlining the value at build time, so secrets stay
 * out of the server bundle and are read fresh from the runtime environment
 * (Vercel injects them per-request). Keep all env access going through here.
 */
export function readEnv(name: string): string | undefined {
  const v = process.env[name];
  return typeof v === "string" ? v.trim() : undefined;
}

export function isMock(): boolean {
  return readEnv("CAUDA_MOCK") === "1";
}
