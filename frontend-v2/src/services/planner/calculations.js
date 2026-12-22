import { centsToDecimal, decimalToCents } from "../finance/signed-money";

export const MAX_PLANNER_AMOUNT = 9999999999.99;
export const MAX_PLANNER_MONTHS = 600;
export const MAX_PLANNER_CENTS = 999999999999n;

export function plannerCents(amount) {
  if (typeof amount !== "number" || !Number.isFinite(amount) || Math.abs(amount) > MAX_PLANNER_AMOUNT) {
    throw new RangeError("Invalid Planner amount.");
  }
  return decimalToCents(String(amount));
}

export function plannerAmount(cents) {
  if (typeof cents !== "bigint" || cents < 0n || cents > MAX_PLANNER_CENTS) throw new RangeError("Invalid Planner cents.");
  return Number(centsToDecimal(cents));
}

function ceilDivide(numerator, denominator) {
  if (numerator <= 0n || denominator <= 0n) throw new RangeError("Expected positive values.");
  return (numerator + denominator - 1n) / denominator;
}

// Mathematical primitive: accepts any positive cent, independently of business minima.
export function estimatePlannerMonths(goalAmount, monthlyAmount) {
  const months = ceilDivide(plannerCents(goalAmount), plannerCents(monthlyAmount));
  if (months > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError("Unsafe Planner duration.");
  return Number(months);
}

export function recommendPlannerAmount(goalAmount, deadlineMonths) {
  if (!Number.isSafeInteger(deadlineMonths) || deadlineMonths < 1) throw new RangeError("Invalid duration.");
  return plannerAmount(ceilDivide(plannerCents(goalAmount), BigInt(deadlineMonths)));
}

export function formatPlannerDuration(months) {
  if (months < 60) return months === 1 ? "1 mês" : months + " meses";
  const years = Math.floor(months / 12) + " anos";
  return months % 12 ? years + " e " + formatPlannerDuration(months % 12) : years;
}

export function plannerReferenceRange(numeratorCents, divisor) {
  if (typeof numeratorCents !== "bigint" || !Number.isSafeInteger(divisor) || divisor < 1) throw new RangeError("Invalid reference.");
  const denominator = BigInt(divisor);
  const cap = (cents) => plannerAmount(cents > MAX_PLANNER_CENTS ? MAX_PLANNER_CENTS : cents);
  return {
    initial: Math.max(1, cap(ceilDivide(numeratorCents, denominator))),
    min: 0,
    max: Math.max(1, cap(ceilDivide(numeratorCents * 2n, denominator))),
  };
}
