/**
 * The rules for choosing a password (reset link, staff invite, forced change),
 * checked in the browser before anything is sent and in the same terms as the
 * server's `passwordProblem` (security-actions.ts). Each problem is put under
 * the field it belongs to, so the boxes are not emptied by a round trip and no
 * browser bubble is needed.
 */

export type NewPasswordField = "password" | "confirm";
export type NewPasswordErrors = Partial<Record<NewPasswordField, string>>;

export function checkNewPassword(password: string, confirm: string): NewPasswordErrors {
  const errors: NewPasswordErrors = {};
  if (!password) errors.password = "Choose a password of at least 8 characters.";
  else if (password.length < 8) errors.password = `Use at least 8 characters (${password.length} so far).`;
  if (!errors.password) {
    if (!confirm) errors.confirm = "Type the same password again.";
    else if (confirm !== password) errors.confirm = "The two passwords don't match. Type it again.";
  }
  return errors;
}
