import { isDate, isObject, isTimestamp } from "../financial-contracts";
import { decimalToCents } from "./signed-money";
import { currentCivilMonth } from "./finance-provider-store";

export const MONTHLY_METHOD = "monthly-balance-v1";
const zone = "America/Sao_Paulo";
const civil = new Intl.DateTimeFormat("sv-SE", {
  timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
});

export function scoreMonth(now = new Date()) {
  return currentCivilMonth(new Date(civil.format(now) + "T00:00:00Z"));
}

const decimal = (text) => typeof text === "string" && /^-?(0|[1-9]\d*)\.\d{2}$/.test(text) && text !== "-0.00";

// Verify the supplied percentage is within HALF_UP's half-unit interval.
// Never derive a display value or a score from these checks.
function matchesPercent(text, amount, income) {
  if (!decimal(text)) return false;
  const scaled = amount * 10000n;
  const reported = decimalToCents(text);
  const delta = 2n * (scaled - reported * income);
  if (delta === income) return scaled < 0n;
  if (delta === -income) return scaled > 0n;
  return delta > -income && delta < income;
}

export function isMonthlyBalance(value, period, summary) {
  if (!isObject(value) || value.methodology !== MONTHLY_METHOD || value.timeZone !== zone
    || !isTimestamp(value.calculatedAt) || !isDate(value.asOf)
    || value.from !== period.from || value.to !== period.to) return false;
  const instant = new Date(value.calculatedAt);
  const month = scoreMonth(instant);
  if (value.asOf !== civil.format(instant) || value.from !== month.from || value.to !== month.to) return false;

  if (!decimal(value.income) || !decimal(value.expenses)
    || value.income !== summary.income || value.expenses !== summary.expenses) return false;
  const income = decimalToCents(value.income);
  const expenses = decimalToCents(value.expenses);
  const balance = income - expenses;
  if (income < 0n || expenses < 0n || balance !== decimalToCents(summary.balance)) return false;
  if (income === 0n && expenses === 0n ? value.balance !== null : value.balance !== summary.balance) return false;
  if (income === 0n) {
    if (value.commitmentPct !== null || value.marginPct !== null) return false;
  } else if (!matchesPercent(value.commitmentPct, expenses, income)
    || !matchesPercent(value.marginPct, balance, income)) return false;

  if (income === 0n || expenses === 0n) {
    const reason = income > 0n ? "NO_EXPENSE_RECORDS" : expenses > 0n ? "NO_INCOME_RECORDS" : "NO_RECORDS";
    return value.status === "INSUFFICIENT_DATA" && value.reason === reason
      && value.score === null && value.balanceState === null;
  }
  return value.status === "CALCULATED" && value.reason === null
    && Number.isInteger(value.score) && value.score >= 0 && value.score <= 100
    && value.balanceState === (balance === 0n ? "EVEN" : balance > 0n ? "SURPLUS" : "DEFICIT");
}
