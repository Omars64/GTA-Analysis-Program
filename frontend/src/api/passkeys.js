import api from "./client.js";

function bytes(value) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(
    atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4)),
    (char) => char.charCodeAt(0),
  );
}
function base64(value) {
  return btoa(String.fromCharCode(...new Uint8Array(value)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}
function credentialJson(credential) {
  if (credential.toJSON) return credential.toJSON();
  const response = {};
  for (const key of [
    "clientDataJSON",
    "attestationObject",
    "authenticatorData",
    "signature",
    "userHandle",
  ]) {
    if (credential.response[key])
      response[key] = base64(credential.response[key]);
  }
  if (credential.response.getTransports)
    response.transports = credential.response.getTransports();
  return {
    id: credential.id,
    rawId: base64(credential.rawId),
    type: credential.type,
    response,
    clientExtensionResults: credential.getClientExtensionResults(),
  };
}
export const passkeysSupported = () =>
  Boolean(
    window.isSecureContext &&
      window.PublicKeyCredential &&
      navigator.credentials,
  );
export function passkeyError(error) {
  if (error.name === "NotAllowedError" || error.name === "AbortError")
    return "Passkey request cancelled or timed out. You can try again.";
  if (error.name === "InvalidStateError")
    return "This device already has a registered passkey.";
  return (
    error.response?.data?.error ||
    error.message ||
    "Passkey authentication failed."
  );
}
export async function signInWithPasskey() {
  const { data } = await api.post("/auth/passkeys/login/options", {});
  data.challenge = bytes(data.challenge);
  if (data.allowCredentials)
    data.allowCredentials = data.allowCredentials.map((item) => ({
      ...item,
      id: bytes(item.id),
    }));
  const credential = await navigator.credentials.get({ publicKey: data });
  if (!credential) throw new Error("No passkey was selected.");
  return (
    await api.post("/auth/passkeys/login/verify", {
      credential: credentialJson(credential),
    })
  ).data;
}
export async function registerPasskey(name) {
  const { data } = await api.post("/auth/passkeys/register/options", {});
  data.challenge = bytes(data.challenge);
  data.user.id = bytes(data.user.id);
  data.excludeCredentials = (data.excludeCredentials || []).map((item) => ({
    ...item,
    id: bytes(item.id),
  }));
  const credential = await navigator.credentials.create({ publicKey: data });
  if (!credential) throw new Error("No passkey was created.");
  return (
    await api.post("/auth/passkeys/register/verify", {
      name,
      credential: credentialJson(credential),
    })
  ).data;
}
