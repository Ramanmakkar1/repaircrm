/**
 * The create-a-shop rules, checked in the browser before anything is sent,
 * in the same terms as the server's signupSchema (lib/auth.ts): a name of
 * two letters or more for the shop and the person, an email, a password of
 * at least eight characters. Plain words that say how to fix it.
 */

export type SignupField = "shopName" | "name" | "email" | "password";
export type SignupErrors = Partial<Record<SignupField, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function checkSignup(values: Record<SignupField, string>): SignupErrors {
  const errors: SignupErrors = {};
  if (values.shopName.trim().length < 2) errors.shopName = "Enter your shop's name, as customers know it.";
  if (values.name.trim().length < 2) errors.name = "Enter your name, so your team knows who the owner is.";
  const email = values.email.trim();
  if (!email) errors.email = "Enter your email. You'll sign in with it.";
  else if (!EMAIL.test(email)) errors.email = "That email looks incomplete. It should look like you@shop.com.";
  if (!values.password) errors.password = "Choose a password of at least 8 characters.";
  else if (values.password.length < 8) errors.password = `Use at least 8 characters (${values.password.length} so far).`;
  return errors;
}

/** Which field a server refusal is about, so it can be shown under that field. */
export function fieldForServerError(message: string): SignupField | undefined {
  const text = message.toLowerCase();
  if (text.includes("email")) return "email";
  if (text.includes("password")) return "password";
  if (text.includes("shop name")) return "shopName";
  if (text.includes("your name")) return "name";
  return undefined;
}
