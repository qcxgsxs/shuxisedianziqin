export const ADMIN_USERNAME = "qcxggd";
export const normalizeUsername = (u: string) => u.trim().toLowerCase();
export const isValidUsername = (u: string) => /^[a-z0-9_]{3,24}$/.test(normalizeUsername(u));
// Accounts are username-only; auth needs an email so we derive a fixed synthetic one.
export const usernameToEmail = (u: string) => `${normalizeUsername(u)}@qcxg-piano.app`;
