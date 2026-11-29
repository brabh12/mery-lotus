import { isAuthRetryableFetchError, type AuthError } from "@supabase/supabase-js"

export const AUTH_MESSAGES = {
  invalidCredentials: "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
  tooManyAttempts: "محاولات كثيرة متتالية. انتظري بعض الوقت ثم أعيدي المحاولة.",
  inactiveAccount: "هذا الحساب غير مفعّل. تواصلي مع الدعم التقني.",
  unavailable: "تعذّر الاتصال بالخادم. تحققي من اتصال الإنترنت ثم أعيدي المحاولة.",
  unknown: "تعذّر تسجيل الدخول. أعيدي المحاولة، وإن تكرر ذلك تواصلي مع الدعم التقني.",
} as const

// Never reveals whether an email address has an account.
export function signInErrorMessage(error: AuthError): string {
  if (isAuthRetryableFetchError(error) || (error.status ?? 0) >= 500) {
    return AUTH_MESSAGES.unavailable
  }
  if (error.status === 429) return AUTH_MESSAGES.tooManyAttempts

  switch (error.code) {
    case "invalid_credentials":
      return AUTH_MESSAGES.invalidCredentials
    case "email_not_confirmed":
    case "user_banned":
      return AUTH_MESSAGES.inactiveAccount
    default:
      return AUTH_MESSAGES.unknown
  }
}
