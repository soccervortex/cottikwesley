import { createToken } from "./auth";
import { sendMail, siteUrl } from "./mail";
export const validEmail = (e: string) => e.length <= 120 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
export async function sendVerification(userId: number, email: string, username: string) {
  const link = `${siteUrl()}/verify-email?token=${await createToken(userId, "verify")}`;
  return sendMail(email, "Confirm your ModPlatform email", `Hi ${username},\n\nConfirm your email address within 48 hours:\n${link}\n\nIf you did not create an account you can ignore this message.`);
}
export async function sendReset(userId: number, email: string, username: string) {
  const link = `${siteUrl()}/reset-password?token=${await createToken(userId, "reset")}`;
  return sendMail(email, "Reset your ModPlatform password", `Hi ${username},\n\nChoose a new password within 1 hour:\n${link}\n\nIf you did not ask for this you can ignore this message. Your password stays the same.`);
}
export async function sendWelcome(email: string, username: string) {
  return sendMail(email, "Welcome to ModPlatform", `Hi ${username},\n\nYour email is confirmed and your account is ready. Welcome to ModPlatform!\n\n${siteUrl()}`);
}
