import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import GoalsCard from "./GoalsCard";

const goal = { id: "g", name: "Viagem", targetAmount: "100.00", currentAmount: "25.00", status: "IN_PROGRESS", deadline: null };
const model = (props = {}) => ({ owner: Symbol(), status: "success", goals: [goal], create: vi.fn().mockResolvedValue(true), remove: vi.fn(), reload: vi.fn().mockResolvedValue(), retry: vi.fn(), ...props });
describe("goals card", () => {
  it("only displays the original snapshot independently of balance and target", () => {
    const view = render(<GoalsCard model={model()} />);
    expect(screen.queryByText(/Planejamento original/)).not.toBeInTheDocument();
    const planning = { monthlyAmount: "25.01", durationMonths: 61 };
    view.rerender(<GoalsCard model={model({ goals: [{ ...goal, planning }] })} />);
    expect(screen.getByText("Planejamento original: R$ 25,01 por mês durante 5 anos e 1 mês")).toBeInTheDocument();
    const updated = { ...goal, planning, currentAmount: "50.00", targetAmount: "250.00", deadline: "2030-05-01" };
    view.rerender(<GoalsCard model={model({ goals: [updated] })} />);
    expect(screen.getByText("Faltam R$ 200,00")).toBeInTheDocument();
    expect(screen.getByText("Planejamento original: R$ 25,01 por mês durante 5 anos e 1 mês")).toBeInTheDocument();
    view.rerender(<GoalsCard model={model({ goals: [{ ...goal, planning: null }] })} />);
    expect(screen.queryByText(/Planejamento original/)).not.toBeInTheDocument();
  });
  it("shows remaining, percentage and funded deletion protection", () => {
    const data = model(); const view = render(<GoalsCard model={data} />);
    expect(screen.getByRole("heading", { name: "Minhas metas" })).toBeInTheDocument();
    expect(screen.queryByText("Metas", { exact: true })).not.toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Progresso de Viagem" })).toHaveAttribute("value", "25");
    expect(screen.getByText("Faltam R$ 75,00")).toBeInTheDocument();
    expect(screen.getByText("25% concluído")).toBeInTheDocument();
    expect(screen.getByLabelText("Excluir meta Viagem")).toBeDisabled();
    view.rerender(<GoalsCard model={{ ...data, goals: [{ ...goal, currentAmount: "110.00", status: "COMPLETED" }] }} />);
    expect(screen.getByText("Faltam R$ 0,00")).toBeInTheDocument();
    expect(screen.getByText("100% concluído")).toBeInTheDocument();
    expect(screen.getByText("Concluída")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("value", "100");
  });
  it("requires explicit confirmation to dismiss a restored uncertain result", () => {
    const data = model({ pending: { reloaded: true }, discardUncertain: vi.fn() });
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<GoalsCard model={data} />);
    expect(screen.getByText(/Há uma operação anterior com resultado incerto/)).toBeInTheDocument();
    expect(screen.getByLabelText("Criar meta")).toBeDisabled();
    expect(screen.queryByText("Retomar tentativa")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Já conferi; encerrar aviso"));
    expect(data.discardUncertain).not.toHaveBeenCalled();
    confirm.mockReturnValue(true); fireEvent.click(screen.getByText("Já conferi; encerrar aviso"));
    expect(data.discardUncertain).toHaveBeenCalledTimes(1);
  });
  it("shows exact progress and requires confirmation to delete", () => {
    const data = model({ goals: [{ ...goal, currentAmount: "0.00" }] }); const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<GoalsCard model={data} />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("value", "0");
    fireEvent.click(screen.getByLabelText("Excluir meta Viagem")); expect(data.remove).not.toHaveBeenCalled();
    confirm.mockReturnValue(true); fireEvent.click(screen.getByLabelText("Excluir meta Viagem")); expect(data.remove).toHaveBeenCalledWith("g");
  });
  it("creates from the form and clears inputs on account change", () => {
    const data = model(); const view = render(<GoalsCard model={data} />);
    fireEvent.click(screen.getByLabelText("Criar meta"));
    fireEvent.change(screen.getByLabelText("Nome da meta"), { target: { value: "Reserva" } });
    fireEvent.change(screen.getByLabelText("Valor-alvo (R$)"), { target: { value: "200,50" } });
    fireEvent.click(screen.getByText("Salvar meta"));
    expect(data.create).toHaveBeenCalledWith({ name: "Reserva", targetAmount: "200.50", deadline: "" });
    view.rerender(<GoalsCard model={model({ status: "empty", goals: [] })} />);
    expect(screen.queryByLabelText("Nome da meta")).not.toBeInTheDocument();
    expect(screen.queryByText("Viagem")).not.toBeInTheDocument();
  });
  it("distinguishes empty, loading, error and chat reconciliation", () => {
    const data = model({ status: "loading" }); const view = render(<GoalsCard model={data} />);
    expect(screen.getByText("Carregando metas…")).toBeInTheDocument();
    view.rerender(<GoalsCard model={{ ...data, status: "error", error: "Falha" }} />); expect(screen.getByRole("alert")).toHaveTextContent("Falha");
    view.rerender(<GoalsCard model={{ ...data, status: "empty", goals: [] }} />); expect(screen.getByText(/Você ainda não tem metas/)).toBeInTheDocument();
    view.rerender(<GoalsCard model={data} waiting />); expect(screen.getByText("Aguardando confirmação do chat…")).toBeInTheDocument();
  });
});
