const developmentSecret = "dentora-fallback-dev-secret-do-not-use-in-production-32b";

export function getSessionSecretKey(env: NodeJS.ProcessEnv = process.env): Uint8Array {
  const secret = env.AUTH_SECRET?.trim();
  if (env.NODE_ENV === "production" &&
      (!secret || Buffer.byteLength(secret, "utf8") < 32 || secret === developmentSecret ||
       /^(replace[-_ ]|change[-_ ]?me|example)/i.test(secret))) {
    throw new Error("Configure a strong AUTH_SECRET before enabling production login.");
  }
  return new TextEncoder().encode(secret || developmentSecret);
}
