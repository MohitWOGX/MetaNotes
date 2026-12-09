// Interaction model from https://github.com/codemure-official/login-buddy
export type FocusTarget = "email" | "password" | null;
export type AuthStatus = "idle" | "submitting" | "error" | "success";

export type MascotMode =
  | "idle"
  | "emailFocused"
  | "passwordHidden"
  | "passwordVisible"
  | "validationError"
  | "submitting"
  | "success";

export function resolveMascotMode(
  status: AuthStatus,
  focus: FocusTarget,
  passwordVisible: boolean,
): MascotMode {
  if (status === "success") return "success";
  if (status === "submitting") return "submitting";
  if (status === "error") return "validationError";
  if (focus === "password" && passwordVisible) return "passwordVisible";
  if (focus === "password") return "passwordHidden";
  if (focus === "email") return "emailFocused";
  return "idle";
}

