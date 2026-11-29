export const PASSWORD_MIN_LENGTH = 8;

export const getPasswordMinimumError = (password: string) =>
  password.length < PASSWORD_MIN_LENGTH
    ? `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`
    : null;
