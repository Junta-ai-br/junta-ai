import { describe, expect, it } from "vitest";
import { formatPlannerDuration, estimatePlannerMonths, MAX_PLANNER_AMOUNT, MAX_PLANNER_CENTS, plannerAmount, plannerCents, plannerReferenceRange, recommendPlannerAmount } from "./calculations";
import { canImportPlannerSimulation } from "./eligibility";

describe("exact Planner arithmetic, independent of contribution policy", () => {
  it.each([[0.07, 0.01, 7], [0.14, 0.01, 14], [2800, 1, 2800], [2800, 5, 560], [2800, 10, 280], [2800, 25, 112], [2800, 50, 56], [2800, 100, 28], [2800, 233.33, 13], [2800, 233.34, 12], [2800, 400, 7], [1, 10, 1], [MAX_PLANNER_AMOUNT, 0.01, 999999999999]])("%s / %s takes exactly %s months", (goal, monthly, expected) => {
    expect(estimatePlannerMonths(goal, monthly)).toBe(expected);
  });
  it.each([0, -1, NaN, Infinity, 1.001, MAX_PLANNER_AMOUNT + 0.01, "1", null])("rejects invalid or zero divisor %s", value => {
    expect(() => estimatePlannerMonths(1, value)).toThrow();
    expect(() => estimatePlannerMonths(value, 1)).toThrow();
  });
  it("rounds sufficient recommendations upwards in integer cents", () => {
    expect(recommendPlannerAmount(2800, 12)).toBe(233.34);
    expect(estimatePlannerMonths(2800, recommendPlannerAmount(2800, 12))).toBe(12);
    expect(recommendPlannerAmount(0.07, 12)).toBe(0.01);
    expect(recommendPlannerAmount(MAX_PLANNER_AMOUNT, 600)).toBe(16666666.67);
  });
  it.each([0, -1, 1.5, Infinity, Number.MAX_SAFE_INTEGER + 1])("rejects unsafe desired duration %s", value => {
    expect(() => recommendPlannerAmount(1, value)).toThrow();
  });
  it("keeps rational bounds, zero floor and technical ceiling", () => {
    expect(plannerReferenceRange(280000n, 12)).toEqual({ initial: 233.34, min: 0, max: 466.67 });
    expect(plannerReferenceRange(400000n, 1)).toEqual({ initial: 4000, min: 0, max: 8000 });
    expect(plannerReferenceRange(7n, 12)).toEqual({ initial: 1, min: 0, max: 1 });
    expect(plannerReferenceRange(MAX_PLANNER_CENTS, 1).max).toBe(MAX_PLANNER_AMOUNT);
    expect(plannerAmount(MAX_PLANNER_CENTS)).toBe(MAX_PLANNER_AMOUNT);
    expect(plannerCents(MAX_PLANNER_AMOUNT)).toBe(MAX_PLANNER_CENTS);
    expect(() => plannerAmount(MAX_PLANNER_CENTS + 1n)).toThrow();
    expect(() => plannerReferenceRange(1n, 0)).toThrow();
  });
});

describe("new import eligibility without rewriting historical scenarios", () => {
  const scenario = (changes = {}) => ({ goal: { amount: 600, deadlineMonths: 600 }, simulation: { monthlyAmount: 1, estimatedMonths: 600 }, ...changes });
  it.each([1, 59, 60, 599, 600])("accepts exact %s-month scenarios", months => {
    expect(canImportPlannerSimulation(scenario({ goal: { amount: months, deadlineMonths: months }, simulation: { monthlyAmount: 1, estimatedMonths: months } }))).toBe(true);
  });
  it.each([
    { goal: { amount: 601, deadlineMonths: 600 }, simulation: { monthlyAmount: 1, estimatedMonths: 601 } },
    { goal: { amount: 12000, deadlineMonths: 1200 }, simulation: { monthlyAmount: 1, estimatedMonths: 12000 } },
    { goal: { amount: 600, deadlineMonths: 601 } },
    { goal: { amount: 600, deadlineMonths: 0 } },
    { simulation: { monthlyAmount: 0.99, estimatedMonths: 600 } },
    { simulation: { monthlyAmount: 0, estimatedMonths: 600 } },
    { simulation: { monthlyAmount: 1, estimatedMonths: 599 } },
    { simulation: { monthlyAmount: 1.001, estimatedMonths: 600 } },
  ])("blocks incompatible new imports without modifying their data: %j", changes => {
    const data = scenario(changes); const before = JSON.stringify(data);
    expect(canImportPlannerSimulation(data)).toBe(false);
    expect(JSON.stringify(data)).toBe(before);
  });
  it("treats incomplete records as ineligible", () => expect(canImportPlannerSimulation(null)).toBe(false));
});

it.each([[1, "1 mês"], [59, "59 meses"], [60, "5 anos"], [61, "5 anos e 1 mês"], [602, "50 anos e 2 meses"]])("formats %i months", (months, label) => {
  expect(formatPlannerDuration(months)).toBe(label);
});
