import { isMonthlyBalance } from "./monthlyBalance";
import { resourceRequest, requireDate } from "../resource-http";
import { FinancialContractError, isObject } from "../financial-contracts";
import { normalizeSignedMoney } from "./signed-money";

export const HEALTH_METHODOLOGY = "mvp-monthly-v1";
export const HEALTH_COLORS = Object.freeze({
  "Vamos cuidar disso": "var(--red-400)",
  "Hora de ajustar": "var(--amber-600)",
  "Em evolução": "var(--amber-400)",
  "No caminho certo": "var(--purple-300)",
  "Excelente! Tudo tranquilo por aqui!": "var(--green-400)",
});
export const HEALTH_INSUFFICIENT = "Ainda não há lançamentos suficientes para uma avaliação confiável. O indicador será atualizado conforme você registrar suas movimentações.";

export function isOfficialHealthScore(value, period) {
  if (!isObject(value) || value.methodology !== HEALTH_METHODOLOGY
    || value.from !== period.from || value.to !== period.to) return false;
  if (value.status === "INSUFFICIENT_DATA") return value.score === null && value.classification === null;
  return value.status === "CALCULATED" && Number.isInteger(value.score) && value.score >= 0 && value.score <= 100
    && Object.hasOwn(HEALTH_COLORS, value.classification);
}

// Preserve exact monetary lexemes, including zero and negative balances. No score arithmetic here.
export function decodeDashboard(raw) {
  if (typeof raw !== "string") throw new FinancialContractError("Expected dashboard JSON.");
  JSON.parse(raw);
  let depth = 0;
  let monetary = false;
  return JSON.parse(raw.replace(/"(?:\\.|[^"\\])*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|null|true|false|[{}[\]]/g, (token, offset) => {
    if (monetary) {
      monetary = false;
      return token === "null" ? token : JSON.stringify(normalizeSignedMoney(token));
    }
    if (token === "{" || token === "[") depth++;
    if (token === "}" || token === "]") depth--;
    if (depth === 1 && token.startsWith('"') && /^\s*:/.test(raw.slice(offset + token.length))) {
      monetary = ["totalIncome", "totalExpense", "balance", "saved", "availableBalance", "totalTracked"].includes(JSON.parse(token));
    }
    return token;
  }));
}

/** Consume a canonical backend result only when its period and totals match the complete panel read. */
export async function loadOfficialHealthScore(period, summary, options = {}) {
  requireDate(period.from); requireDate(period.to);
  let methodology;
  const dashboard = await resourceRequest("get", "/dashboard", {
    ...options, params: period, transformResponse: decodeDashboard,
    validate: (value) => {
      if (isObject(value)) {
        methodology = Object.hasOwn(value, "monthlyBalanceScore")
          ? value.monthlyBalanceScore?.methodology : value.healthScore?.methodology;
      }
      return isObject(value) && value.from === period.from && value.to === period.to
        && ["totalIncome", "totalExpense", "balance"].every((key) => typeof value[key] === "string")
        && normalizeSignedMoney(value.totalIncome) === summary.income
        && normalizeSignedMoney(value.totalExpense) === summary.expenses
        && normalizeSignedMoney(value.balance) === summary.balance
        && (Object.hasOwn(value, "monthlyBalanceScore")
          ? value.monthlyBalanceScore === null || isMonthlyBalance(value.monthlyBalanceScore, period, summary)
          : isOfficialHealthScore(value.healthScore, period));
    },
  }).catch(error => {
    if (error?.code === "ERR_API_RESPONSE") error.methodology = methodology;
    throw error;
  });
  if (Object.hasOwn(dashboard, "monthlyBalanceScore")) return Object.freeze(dashboard.monthlyBalanceScore);
  return Object.freeze({ ...dashboard.healthScore });
}
