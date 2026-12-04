/**
 * LangRoom Authentication Configuration & Security Rules
 * Conforms to Master Specification §4.1, §4.2, §4.3 and ADR-002, ADR-003
 */

export const AUTH_CONFIG = {
  // Session lifetimes
  JWT_EXPIRY_SECONDS: 900, // 15 minutes (§4.1)
  REFRESH_TOKEN_EXPIRY_SECONDS: 604800, // 7 days (§4.1)
  MAX_CONCURRENT_SESSIONS_PER_USER: 3, // §4.1

  // Password rules (§4.1): min 10 chars, upper, lower, number, special char
  PASSWORD_RULES: {
    MIN_LENGTH: 10,
    REQUIRE_UPPERCASE: true,
    REQUIRE_LOWERCASE: true,
    REQUIRE_NUMBER: true,
    REQUIRE_SPECIAL: true,
    REGEX: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{10,}$/,
  },

  // Redirect URLs
  REDIRECTS: {
    AUTH_CALLBACK: '/auth/callback',
    VERIFY_EMAIL: '/auth/verify-email',
    RESET_PASSWORD: '/auth/reset-password',
    MFA_VERIFY: '/auth/mfa',
    STUDENT_HOME: '/dashboard',
    TEACHER_HOME: '/teacher',
    ADMIN_HOME: '/admin',
    DEFAULT_LOGIN: '/login',
  },

  // Lockout / Rate limiting rules (§4.2)
  RATE_LIMITS: {
    MAX_FAILED_LOGIN_ATTEMPTS: 5,
    LOCKOUT_WINDOW_SECONDS: 900, // 15 minutes lockout
    RESEND_CODE_INTERVAL_SECONDS: 60, // 1 min cooloff for email resends
  },

  // 2FA / TOTP configuration
  TOTP: {
    ISSUER: 'MyMultiLangLab',
    ALGORITHM: 'SHA1',
    DIGITS: 6,
    STEP_SECONDS: 30,
    BACKUP_CODES_COUNT: 10,
    BACKUP_CODE_LENGTH: 8,
  },
} as const;

export type UserRole = 'STUDENT' | 'TEACHER' | 'SUPER_ADMIN';

/**
 * Validate password against OWASP and LangRoom specification rules
 */
export function validatePasswordStrength(password: string): {
  isValid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (!password || password.length < AUTH_CONFIG.PASSWORD_RULES.MIN_LENGTH) {
    errors.push(`Password must be at least ${AUTH_CONFIG.PASSWORD_RULES.MIN_LENGTH} characters long`);
  }
  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }
  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }
  if (!/\d/.test(password)) {
    errors.push('Password must contain at least one number');
  }
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    errors.push('Password must contain at least one special character');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Get route redirection target based on role
 */
export function getDefaultRouteForRole(roles: UserRole[]): string {
  if (roles.includes('SUPER_ADMIN')) {
    return AUTH_CONFIG.REDIRECTS.ADMIN_HOME;
  }
  if (roles.includes('TEACHER')) {
    return AUTH_CONFIG.REDIRECTS.TEACHER_HOME;
  }
  return AUTH_CONFIG.REDIRECTS.STUDENT_HOME;
}
