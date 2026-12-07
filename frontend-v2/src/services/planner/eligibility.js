import { estimatePlannerMonths, MAX_PLANNER_MONTHS } from "./calculations";

export const PLANNER_HORIZON_MESSAGE = "Com essa contribuição mensal, seu objetivo ultrapassa nosso horizonte de planejamento de 50 anos. Que tal estabelecer metas intermediárias para avançar no seu próprio ritmo?";
export const PLANNER_IMPORT_INELIGIBLE = "Este registro foi preservado no histórico, mas não atende às regras atuais para uma nova importação. Crie uma nova simulação com contribuição a partir de R$ 1,00 e prazos de até 600 meses.";

export function canImportPlannerSimulation(simulation) {
  const { goal, simulation: scenario } = simulation ?? {};
  try {
    return Number.isInteger(goal?.deadlineMonths) && goal.deadlineMonths >= 1 && goal.deadlineMonths <= MAX_PLANNER_MONTHS
      && scenario?.monthlyAmount >= 1 && Number.isInteger(scenario.estimatedMonths)
      && scenario.estimatedMonths >= 1 && scenario.estimatedMonths <= MAX_PLANNER_MONTHS
      && estimatePlannerMonths(goal.amount, scenario.monthlyAmount) === scenario.estimatedMonths;
  } catch { return false; }
}
