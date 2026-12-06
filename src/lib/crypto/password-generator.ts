export interface PasswordGeneratorOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
}

export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: "Very Weak" | "Weak" | "Fair" | "Strong" | "Very Strong";
  entropyBits: number;
  color: string;
}

const UPPERCASE = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const LOWERCASE = "abcdefghijklmnopqrstuvwxyz";
const NUMBERS = "0123456789";
const SYMBOLS = "!@#$%^&*()-_=+[]{};:,.<>?/~";
const AMBIGUOUS_CHARS = new Set(["0", "O", "I", "l", "1", "|"]);

function filterAmbiguous(chars: string, exclude: boolean): string {
  if (!exclude) return chars;
  return Array.from(chars)
    .filter((c) => !AMBIGUOUS_CHARS.has(c))
    .join("");
}

/**
 * Unbiased cryptographically secure random integer in [0, max) using rejection sampling.
 */
export function secureRandomInt(max: number): number {
  if (max <= 0 || !Number.isInteger(max)) {
    throw new Error("max must be a positive integer.");
  }
  const range = 0x100000000; // 2^32
  const limit = range - (range % max);
  const buf = new Uint32Array(1);
  while (true) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) {
      return buf[0] % max;
    }
  }
}

function secureShuffle(chars: string[]): string[] {
  const arr = [...chars];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function generateSecurePassword(options: PasswordGeneratorOptions): string {
  const length = Math.max(8, Math.min(128, Math.floor(options.length)));
  const pools: string[] = [];

  if (options.uppercase) pools.push(filterAmbiguous(UPPERCASE, options.excludeAmbiguous));
  if (options.lowercase) pools.push(filterAmbiguous(LOWERCASE, options.excludeAmbiguous));
  if (options.numbers) pools.push(filterAmbiguous(NUMBERS, options.excludeAmbiguous));
  if (options.symbols) pools.push(filterAmbiguous(SYMBOLS, options.excludeAmbiguous));

  const validPools = pools.filter((p) => p.length > 0);
  if (validPools.length === 0) {
    throw new Error("At least one character set must be selected.");
  }

  const allChars = validPools.join("");
  const result: string[] = [];

  // Guarantee at least one character from each selected pool
  for (const pool of validPools) {
    if (result.length < length) {
      result.push(pool[secureRandomInt(pool.length)]);
    }
  }

  while (result.length < length) {
    result.push(allChars[secureRandomInt(allChars.length)]);
  }

  return secureShuffle(result).join("");
}

export function generateMultiplePasswords(
  options: PasswordGeneratorOptions,
  count: number
): string[] {
  const safeCount = Math.max(1, Math.min(20, count));
  return Array.from({ length: safeCount }, () => generateSecurePassword(options));
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  if (!password) {
    return { score: 0, label: "Very Weak", entropyBits: 0, color: "#EF4444" };
  }

  let poolSize = 0;
  if (/[a-z]/.test(password)) poolSize += 26;
  if (/[A-Z]/.test(password)) poolSize += 26;
  if (/[0-9]/.test(password)) poolSize += 10;
  if (/[^a-zA-Z0-9]/.test(password)) poolSize += 32;

  const uniqueChars = new Set(password).size;
  const rawEntropy = password.length * Math.log2(Math.max(poolSize, 1));
  // Penalize low character diversity / repetition
  const diversityRatio = Math.min(1, uniqueChars / Math.max(password.length * 0.65, 1));
  const entropyBits = Math.round(rawEntropy * (0.5 + 0.5 * diversityRatio));

  if (entropyBits < 36 || password.length < 8) {
    return { score: 0, label: "Very Weak", entropyBits, color: "#EF4444" };
  }
  if (entropyBits < 52) {
    return { score: 1, label: "Weak", entropyBits, color: "#F97316" };
  }
  if (entropyBits < 70) {
    return { score: 2, label: "Fair", entropyBits, color: "#F59E0B" };
  }
  if (entropyBits < 95) {
    return { score: 3, label: "Strong", entropyBits, color: "#06B6D4" };
  }
  return { score: 4, label: "Very Strong", entropyBits, color: "#22C55E" };
}

