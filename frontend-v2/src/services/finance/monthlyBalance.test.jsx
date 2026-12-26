import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import FinancialHealthCard from "@/components/finance/FinancialHealthCard";
import useHealthScore from "@/hooks/useHealthScore";
import { api } from "../api";
import { clearSession, saveSession, getSessionSnapshot } from "../auth/session";
import { loadSaved } from "../saved.api";
import { decodeDashboard, loadOfficialHealthScore } from "./financeHealth";
import { isMonthlyBalance, scoreMonth } from "./monthlyBalance";

vi.hoisted(() => vi.stubEnv("VITE_API_URL", "https://backend.example.test"));

const period = { from: "2026-12-01", to: "2026-12-31" };
const summary = { income: "5000.00", expenses: "5000.01", balance: "-0.01" };
const monthly = {
  methodology: "monthly-balance-v1", ...period, timeZone: "America/Sao_Paulo",
  calculatedAt: "2027-01-01T00:30:00Z", asOf: "2026-12-31", ...summary,
  status: "CALCULATED", reason: null, score: 30, balanceState: "DEFICIT",
  commitmentPct: "100.00", marginPct: "0.00",
};
const finance = { period, summary, status: "success", coverage: { complete: true } };
const legacy = { methodology: "mvp-monthly-v1", ...period, score: 65, status: "CALCULATED", classification: "No caminho certo" };
const reply = (config, value, totals = summary) => ({
  config, status: 200, headers: {},
  data: JSON.stringify({ ...period, healthScore: legacy, monthlyBalanceScore: value }).slice(0,-1)
    + ',"totalIncome":' + totals.income + ',"totalExpense":' + totals.expenses + ',"balance":' + totals.balance
    + ',"saved":150,"availableBalance":-150.01,"totalTracked":-0.01,"reservationInconsistent":true}',
});
const adapter = api.defaults.adapter;
const login = (id) => saveSession({ accessToken: id, refreshToken: "refresh", expiresInSeconds: 900 });
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(monthly.calculatedAt));
  login("first");
});
afterEach(() => {
  cleanup();
  clearSession();
  api.defaults.adapter = adapter;
  vi.useRealTimers();
});

describe("monthly dashboard contract", () => {
  it("preserves root cents, escaped keys, nested strings and arrays without promoting numbers", () => {
    const result = decodeDashboard(String.raw`{"note":"[}","a":[{"balance":2}],"nested":{"balance":"-0.01"},"bal\u0061nce":99999999999999999.99}`);
    expect(result).toEqual({ note: "[}", a: [{ balance: 2 }], nested: { balance: "-0.01" }, balance: "99999999999999999.99" });
    expect(() => decodeDashboard('{"balance":"1.00"}')).toThrow();
    expect(() => decodeDashboard('{"balance":1.001}')).toThrow();
  });

  it("keeps Guardado available even if a nested score is invalid", async () => {
    for (const score of [monthly, { balance: "invalid" }, null, undefined]) {
      api.defaults.adapter = async config => reply(config, score);
      expect(await loadSaved(getSessionSnapshot().generation, undefined, { withPosition: true }))
        .toMatchObject({ value: "150.00", position: { availableBalance: "-150.01", totalTracked: "-0.01" } });
    }
  });

  it("selects the new value by presence and only falls back on omission", async () => {
    for (const value of [undefined, null, monthly]) {
      api.defaults.adapter = async config => reply(config, value);
      expect(await loadOfficialHealthScore(period, summary)).toEqual(value === undefined ? legacy : value);
    }
  });

  it.each([
    { methodology: "unknown" }, { reason: "ZERO_TOTAL" }, { status: "UNKNOWN" }, { score: -1 }, { score: 101 },
    { score: "30" }, { score: 0.1 }, { score: null }, { balanceState: "EVEN" }, { balance: -0.01 },
    { balance: "-0.00" }, { expenses: "5000.010" }, { income: "5e3" }, { income: "5001.00" },
    { from: "2026-12-02" }, { to: "2026-12-30" }, { asOf: "2027-01-01" }, { timeZone: "UTC" },
    { calculatedAt: "2027-01-01T00:30:00" }, { commitmentPct: 100 }, { marginPct: null },
    { commitmentPct: "99.99" }, { marginPct: "-0.00" }, { reason: undefined },
  ])("rejects inconsistent data %j without exposing legacy", async patch => {
    api.defaults.adapter = async config => reply(config, { ...monthly, ...patch });
    await expect(loadOfficialHealthScore(period, summary)).rejects.toMatchObject({ code: "ERR_API_RESPONSE" });
  });

  it.each([
    ["2027-01-01T00:30:00Z", "2026-12-31"], ["2027-01-01T03:00:00Z", "2027-01-31"],
    ["2028-03-01T02:59:59Z", "2028-02-29"], ["2027-03-01T02:59:59Z", "2027-02-28"],
  ])("uses Brasilia at %s", (instant, end) => {
    expect(scoreMonth(new Date(instant)).to).toBe(end);
  });

  it.each([
    ["NO_RECORDS", "0.00", "0.00", null, null, null, /receitas e despesas/],
    ["NO_INCOME_RECORDS", "0.00", "20.00", "-20.00", null, null, /suas receitas/],
    ["NO_EXPENSE_RECORDS", "10.00", "0.00", "10.00", "0.00", "100.00", /suas despesas/],
  ])("explains %s without showing a score or a bar", async (reason, income, expenses, balance, commitmentPct, marginPct, message) => {
    const totals = { income, expenses, balance: balance ?? "0.00" };
    const value = { ...monthly, status: "INSUFFICIENT_DATA", reason, score: null, balanceState: null,
      income, expenses, balance, commitmentPct, marginPct };
    api.defaults.adapter = async config => reply(config, value, totals);
    render(<FinancialHealthCard health={{ status: "ready", value: await loadOfficialHealthScore(period, totals) }} />);
    expect(screen.getByRole("status")).toHaveTextContent(message);
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByText(/%/)).toBeNull();
    expect(isMonthlyBalance({ ...value, reason: "ZERO_TOTAL" }, period, totals)).toBe(false);
    expect(isMonthlyBalance({ ...value, score: 0 }, period, totals)).toBe(false);
  });

  it.each([
    ["0.01","999999999999999.99","-999999999999999.98","9999999999999999900.00","-9999999999999999800.00",0,"DEFICIT"],
    ["999999999999999.99","0.01","999999999999999.98","0.00","100.00",100,"SURPLUS"],
    ["100.00","100.00","0.00","100.00","0.00",30,"EVEN"],
  ])("renders a linear bar and exact pt-BR amounts for %s / %s", (income,expenses,balance,commitmentPct,marginPct,score,balanceState) => {
    const value = { ...monthly, income, expenses, balance, commitmentPct, marginPct, score, balanceState };
    expect(isMonthlyBalance(value, period, value)).toBe(true);
    render(<FinancialHealthCard health={{ status: "ready", value }} />);
    const bar = screen.getByRole("progressbar", { name: "Score de Equilíbrio Financeiro Mensal" });
    expect(bar).toHaveAttribute("aria-valuenow", String(score));
    expect(bar.firstChild).toHaveStyle({ width: score + "%" });
    if (score === 0) {
      expect(screen.getByText("9.999.999.999.999.999.900,00%")).toBeInTheDocument();
      expect(screen.getByText("-R$ 999.999.999.999.999,98")).toBeInTheDocument();
    }
  });

  it("refreshes after creation, edition and deletion and drops previous account on logout", async () => {
    const values = [
      { ...monthly, balanceState: "SURPLUS", expenses: "2500.00", balance: "2500.00", commitmentPct: "50.00", marginPct: "50.00", score: 75 },
      monthly,
      { ...monthly, expenses: "0.00", balance: "5000.00", commitmentPct: "0.00", marginPct: "100.00", score: null,
        status: "INSUFFICIENT_DATA", reason: "NO_EXPENSE_RECORDS", balanceState: null },
    ];
    let value = values[0];
    api.defaults.adapter = async config => reply(config, value, value);
    const { result, rerender } = renderHook(props => useHealthScore(props), { initialProps: { ...finance, summary: value } });
    for (value of values) {
      rerender({ ...finance, summary: value });
      await waitFor(() => expect(result.current.value).toEqual(value));
    }
    clearSession();
    rerender(finance);
    expect(result.current.value).toBeUndefined();
    login("second");
    api.defaults.adapter = async config => reply(config, null);
    rerender(finance);
    await waitFor(() => expect(result.current.status).toBe("outside"));
    expect(result.current.value).toBeNull();
  });

  it("discards a late reply after account change", async () => {
    let complete;
    api.defaults.adapter = config => new Promise(resolve => { complete = () => resolve(reply(config, monthly)); });
    const { result, rerender } = renderHook(() => useHealthScore(finance));
    await waitFor(() => expect(complete).toBeTypeOf("function"));
    clearSession();
    login("second");
    api.defaults.adapter = async () => { throw new Error("offline"); };
    rerender();
    await act(async () => complete());
    await waitFor(() => expect(result.current.failure).toBe("network"));
    expect(result.current.value).toBeUndefined();
  });

  it("isolates contract errors and lets keyboard users retry", async () => {
    api.defaults.adapter = async config => reply(config, { ...monthly, reason: "NO_RECORDS" });
    const { result } = renderHook(() => useHealthScore(finance));
    await waitFor(() => expect(result.current.failure).toBe("contract"));
    const retry = vi.fn();
    const user = userEvent.setup();
    render(<FinancialHealthCard health={result.current} onRetry={retry} />);
    expect(screen.getByRole("heading")).toHaveTextContent("Score de Equilíbrio Financeiro Mensal");
    expect(screen.queryByRole("progressbar")).toBeNull();
    await user.tab();
    await user.keyboard("{Enter}");
    expect(retry).toHaveBeenCalledOnce();
  });

  it("retires the previous month when a suspended tab regains focus", async () => {
    vi.setSystemTime(new Date("2027-01-01T02:59:00Z"));
    login("active");
    api.defaults.adapter = async config => reply(config, monthly);
    const { result } = renderHook(() => useHealthScore(finance));
    await waitFor(() => expect(result.current.value).toEqual(monthly));
    vi.setSystemTime(new Date("2027-01-01T03:00:00Z"));
    act(() => window.dispatchEvent(new Event("focus")));
    await waitFor(() => expect(result.current.status).toBe("outside"));
    expect(result.current.value).toBeUndefined();
  });

  it("never labels a different month with the score", () => {
    const { result } = renderHook(() => useHealthScore({ ...finance, period: { from: "2025-11-01", to: "2025-11-30" } }));
    render(<FinancialHealthCard health={result.current} />);
    expect(screen.getByRole("status")).toHaveTextContent(/mês atual/);
    expect(screen.queryByRole("progressbar")).toBeNull();
  });
  it("discloses current details by keyboard without moving focus", async () => {
    const user = userEvent.setup();
    const show = value => <FinancialHealthCard health={{ status: "ready", value }} />;
    const { rerender } = render(show(monthly));
    const button = screen.getByRole("button", { name: "Detalhes do equilíbrio mensal" });
    const details = document.getElementById(button.getAttribute("aria-controls"));
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(details).not.toBeVisible();
    expect(screen.getByText("Comprometimento da receita")).toBeVisible();
    await user.tab();
    expect(button).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(details).toBeVisible();
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(button).toHaveFocus();
    rerender(show({ ...monthly, score: 0, income: "20.00", expenses: "400.00", balance: "-380.00",
      commitmentPct: "2000.00", marginPct: "-1900.00" }));
    expect(screen.getByText("-R$ 380,00")).toBeVisible();
    expect(screen.getByText("2.000,00%")).toBeVisible();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
    await user.keyboard(" ");
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(details).not.toBeVisible();
    expect(button).toHaveFocus();
  });

  it("keeps the identified title on failure and clears details on logout and account change", async () => {
    api.defaults.adapter = async config => reply(config, monthly);
    function Panel({ data }) {
      return <FinancialHealthCard health={useHealthScore(data)} />;
    }
    const { rerender } = render(<Panel data={finance} />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /Detalhes/ }));
    expect(screen.getByText("Saldo mensal")).toBeVisible();
    api.defaults.adapter = async () => { throw new Error("offline"); };
    rerender(<Panel data={{ ...finance, summary: { ...summary } }} />);
    await screen.findByText("Atualizar indicador");
    expect(screen.getByRole("heading")).toHaveTextContent("Score de Equilíbrio Financeiro Mensal");
    expect(screen.queryByText("Saldo mensal")).toBeNull();
    api.defaults.adapter = async config => reply(config, monthly);
    rerender(<Panel data={finance} />);
    await user.click(await screen.findByRole("button", { name: /Detalhes/ }));
    clearSession();
    rerender(<Panel data={finance} />);
    expect(screen.queryByText("Saldo mensal")).toBeNull();
    expect(screen.getByRole("heading")).toHaveTextContent("Indicador financeiro");
    login("another");
    rerender(<Panel data={finance} />);
    expect(await screen.findByRole("button", { name: /Detalhes/ })).toHaveAttribute("aria-expanded", "false");
  });

  it("distinguishes initial unavailability, legacy and even balance", () => {
    const { rerender } = render(<FinancialHealthCard health={{ status: "error", failure: "network" }} />);
    expect(screen.getByRole("heading")).toHaveTextContent("Indicador financeiro");
    expect(screen.queryByText(/Detalhes/)).toBeNull();
    rerender(<FinancialHealthCard health={{ status: "ready", value: legacy }} />);
    expect(screen.getByRole("heading")).toHaveTextContent("Saúde financeira");
    expect(screen.queryByText(/Detalhes/)).toBeNull();
    rerender(<FinancialHealthCard health={{ status: "ready", value: {
      ...monthly, expenses: monthly.income, balance: "0.00", balanceState: "EVEN",
    } }} />);
    expect(screen.getByText("Saldo equilibrado")).toBeVisible();
  });
});
