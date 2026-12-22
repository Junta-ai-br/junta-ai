import { useEffect, useMemo, useRef, useState } from "react";
import {
  Banknote,
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  History,
  PiggyBank,
  Plus,
  Save,
  ReceiptText,
  Sparkles,
  Target,
  WalletCards,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import AuthHeader from "@/components/navigation/AuthHeader/AuthHeader";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import { MAX_PLANNER_AMOUNT, savePlannerSimulation } from "@/services/planner/store";
import { loadPlannerTransactions } from "@/services/planner/transactions";
import { assertPlannerSession, plannerErrorMessage, requirePlannerSession, usePlannerSessionKey } from "@/services/planner/session";

import { formatPlannerDuration, estimatePlannerMonths, MAX_PLANNER_MONTHS, plannerAmount, plannerCents, plannerReferenceRange, recommendPlannerAmount } from "@/services/planner/calculations";
import { PLANNER_HORIZON_MESSAGE } from "@/services/planner/eligibility";

import "./Planejador.css";

const PERIOD_OPTIONS = [
  {
    id: "current_month",
    label: "Mês atual",
    description: "Receitas e despesas do mês em andamento.",
    icon: CalendarDays,
  },
  {
    id: "last_30_days",
    label: "Últimos 30 dias",
    description: "Sua movimentação financeira dos últimos 30 dias.",
    icon: Clock3,
  },
  {
    id: "last_3_months",
    label: "Média dos últimos 3 meses",
    description: "A média da sua movimentação dos últimos três meses.",
    icon: WalletCards,
  },
  {
    id: "no_history",
    label: "Sem histórico",
    description: "Crie sua meta sem usar movimentações anteriores.",
    icon: Sparkles,
  },
];

const INITIAL_FORM = {
  period: "current_month",
  goalName: "",
  goalAmount: "",
  goalDeadline: "",
};

const FIXED_EXPENSE_CATEGORIES = new Set(["Moradia", "Transporte", "Saúde"]);
const EMPTY_TRANSACTIONS = [];

function formatDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getHistoryRange(period, referenceDate = new Date()) {
  const end = new Date(referenceDate);

  if (period === "current_month") {
    return {
      start: formatDateKey(new Date(end.getFullYear(), end.getMonth(), 1)),
      end: formatDateKey(end),
      divisor: 1,
    };
  }

  if (period === "last_30_days") {
    const start = new Date(end);
    start.setDate(start.getDate() - 29);

    return {
      start: formatDateKey(start),
      end: formatDateKey(end),
      divisor: 1,
    };
  }

  if (period === "last_3_months") {
    const start = new Date(end.getFullYear(), end.getMonth() - 2, 1);

    return {
      start: formatDateKey(start),
      end: formatDateKey(end),
      divisor: 3,
    };
  }

  return null;
}

function buildHistoryAnalysis(transactions, period) {
  const range = getHistoryRange(period);

  if (!range) {
    return null;
  }

  const transactionsInRange = transactions.filter(
    (transaction) =>
      transaction.date >= range.start && transaction.date <= range.end,
  );

  if (!transactionsInRange.length) {
    return {
      hasData: false,
      income: 0,
      fixedExpenses: 0,
      totalExpenses: 0,
      available: 0,
      commitmentRate: 0,
    };
  }

  const incomeTotal = transactionsInRange
    .filter((transaction) => transaction.amount > 0)
    .reduce((total, transaction) => total + plannerCents(transaction.amount), 0n);

  const expenseTransactions = transactionsInRange.filter(
    (transaction) => transaction.amount < 0,
  );

  const expensesTotal = expenseTransactions.reduce(
    (total, transaction) => total - plannerCents(transaction.amount),
    0n,
  );

  const fixedExpensesTotal = expenseTransactions
    .filter((transaction) => FIXED_EXPENSE_CATEGORIES.has(transaction.category))
    .reduce((total, transaction) => total - plannerCents(transaction.amount), 0n);

  // loadPlannerTransactions bounds the sum of absolute cents to the technical cap.
  const income = plannerAmount(incomeTotal) / range.divisor;
  const totalExpenses = plannerAmount(expensesTotal) / range.divisor;
  const fixedExpenses = plannerAmount(fixedExpensesTotal) / range.divisor;

  const capacityCents = incomeTotal > expensesTotal ? incomeTotal - expensesTotal : 0n;
  const available = plannerAmount(capacityCents) / range.divisor;

  const commitmentRate = income > 0 ? (totalExpenses / income) * 100 : 0;

  return {
    hasData: true,
    capacityCents,
    capacityDivisor: range.divisor,
    income,
    fixedExpenses,
    totalExpenses,
    available,
    commitmentRate,
  };
}

function formatCurrencyInput(value) {
  const digits = value.replace(/\D/g, "");

  if (!digits) {
    return "";
  }

  const cents = BigInt(digits);
  return `${(cents / 100n).toLocaleString("pt-BR")},${String(cents % 100n).padStart(2, "0")}`;
}

function parseCurrency(value) {
  if (!value) {
    return 0;
  }

  return Number(value.replace(/\./g, "").replace(",", "."));
}

function formatCurrency(value) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

export default function Planejador() {
  const sessionKey = usePlannerSessionKey();
  return <PlannerContent key={sessionKey} />;
}

function PlannerContent() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [chosenAmount, setChosenAmount] = useState(null);
  const [expandedMax, setExpandedMax] = useState(0);
  const [isSaved, setIsSaved] = useState(false);
  const [saveError, setSaveError] = useState("");
  const savedRef = useRef(false);
  const savingRef = useRef(false);
  const uncertainRef = useRef(false);
  const [writeUncertain, setWriteUncertain] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const mounted = useRef(true);
  const submissionTimer = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; window.clearTimeout(submissionTimer.current); };
  }, []);

  const invalidateSave = () => {
    savedRef.current = false;
    setIsSaved(false);
    if (!uncertainRef.current) setSaveError("");
  };

  const handleNewSimulation = () => {
    if (savingRef.current) return;
    if ((showResult || uncertainRef.current) && !savedRef.current &&
      !window.confirm(uncertainRef.current
        ? "A gravação anterior pode ter sido concluída. Consulte o Histórico para verificá-la. Iniciar uma nova simulação independente?"
        : "Descartar a simulação não salva e iniciar uma nova?")) return;
    uncertainRef.current = false;
    setWriteUncertain(false);
    window.clearTimeout(submissionTimer.current);
    setIsSubmitting(false);
    if (form.period !== INITIAL_FORM.period) setHistory({ period: null, status: "loading", transactions: [], error: "" });
    setForm(INITIAL_FORM);
    setErrors({});
    setShowResult(false);
    setExpandedMax(0);
    setChosenAmount(null);
    invalidateSave();
    window.scrollTo({ top: 0, behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  const [history, setHistory] = useState({ period: null, status: "loading", transactions: [], error: "" });
  const [reload, setReload] = useState(0);
  useEffect(() => {
    if (form.period === "no_history") return;
    const controller = new AbortController();
    let active = true;
    const range = getHistoryRange(form.period);
    loadPlannerTransactions({ from: range.start, to: range.end, signal: controller.signal }).then((transactions) => {
      if (active) setHistory({ period: form.period, status: "ready", transactions, error: "" });
    }).catch((error) => {
      if (active) setHistory({ period: form.period, status: "error", transactions: [], error: plannerErrorMessage(error, "carregar seu histórico financeiro") });
    });
    return () => { active = false; controller.abort(); };
  }, [form.period, reload]);
  const historyReady = form.period === "no_history" || (history.period === form.period && history.status === "ready");
  const transactions = history.period === form.period && history.status === "ready" ? history.transactions : EMPTY_TRANSACTIONS;

  const selectedPeriod = useMemo(
    () => PERIOD_OPTIONS.find((option) => option.id === form.period),
    [form.period],
  );

  const numericGoalAmount = parseCurrency(form.goalAmount);
  const numericGoalDeadline = Number(form.goalDeadline);

  const monthlyReference = useMemo(() => {
    if (
      !numericGoalAmount ||
      numericGoalAmount <= 0 ||
      !numericGoalDeadline ||
      numericGoalDeadline <= 0
    ) {
      return 0;
    }

    if (!Number.isSafeInteger(numericGoalDeadline) || numericGoalAmount > MAX_PLANNER_AMOUNT) return 0;
    return recommendPlannerAmount(numericGoalAmount, numericGoalDeadline);
  }, [numericGoalAmount, numericGoalDeadline]);

  const isWithoutHistory = form.period === "no_history";

  const historyAnalysis = useMemo(() => {
    if (isWithoutHistory) {
      return null;
    }

    return buildHistoryAnalysis(transactions, form.period);
  }, [transactions, form.period, isWithoutHistory]);

  const hasUsableHistory = Boolean(historyAnalysis?.hasData);

  const hasHistoryIncome = hasUsableHistory && historyAnalysis.income > 0;

  const historyMonthlyCapacity = hasHistoryIncome
    ? historyAnalysis.available
    : 0;

  // Preserve the deterministic reference after the complete real period loads.
  const usesHistoryReference =
    !isWithoutHistory && hasHistoryIncome && historyMonthlyCapacity > 0;

  const planningMonthlyReference = usesHistoryReference
    ? historyMonthlyCapacity
    : monthlyReference;

  const referenceRange = useMemo(() => {
    if (!planningMonthlyReference) return { min: 0, max: 0, initial: 0 };
    return usesHistoryReference
      ? plannerReferenceRange(historyAnalysis.capacityCents, historyAnalysis.capacityDivisor)
      : plannerReferenceRange(plannerCents(numericGoalAmount), numericGoalDeadline);
  }, [planningMonthlyReference, usesHistoryReference, historyAnalysis, numericGoalAmount, numericGoalDeadline]);
  const simulationMin = referenceRange.min;
  const simulationAmount = chosenAmount ?? referenceRange.initial;
  const simulationMax = Math.max(referenceRange.max, simulationAmount, expandedMax);
  const invalidAmount = simulationAmount > 0 && simulationAmount < 1;

  const estimatedMonths = useMemo(() => {
    if (
      !numericGoalAmount ||
      numericGoalAmount <= 0 || numericGoalAmount > MAX_PLANNER_AMOUNT ||
      !simulationAmount ||
      simulationAmount < 1
    ) {
      return 0;
    }

    return estimatePlannerMonths(numericGoalAmount, simulationAmount);
  }, [numericGoalAmount, simulationAmount]);

  const exceedsHorizon = estimatedMonths > MAX_PLANNER_MONTHS;

  const saveRestriction = simulationAmount === 0
    ? "Para salvar, escolha uma contribuição mensal a partir de R$ 1,00."
    : invalidAmount
      ? "Informe R$ 0,00 para explorar ou pelo menos R$ 1,00 para contribuir."
      : exceedsHorizon
        ? "Você pode continuar simulando. Para salvar este cenário, o prazo estimado deve ser de até 600 meses (50 anos)."
        : "";
  const smallContribution = !saveRestriction && simulationAmount < referenceRange.initial;

  const deadlineDifference =
    estimatedMonths > 0 ? estimatedMonths - numericGoalDeadline : 0;

  const updateField = (field, value) => {
    if (savingRef.current) return;
    if (field === "period" && value !== form.period) setHistory({ period: null, status: "loading", transactions: [], error: "" });
    window.clearTimeout(submissionTimer.current);
    setIsSubmitting(false);
    setShowResult(false);
    setExpandedMax(0);
    invalidateSave();
    setForm((current) => ({
      ...current,
      [field]: value,
    }));

    setErrors((current) => ({
      ...current,
      [field]: "",
    }));
  };

  const validateForm = () => {
    const nextErrors = {};

    if (!form.period) {
      nextErrors.period = "Escolha uma base para o planejamento.";
    }

    if (!form.goalName.trim() || form.goalName.length > 150) {
      nextErrors.goalName = "Informe um nome de até 150 caracteres.";
    }

    if (
      !form.goalAmount ||
      !Number.isFinite(numericGoalAmount) ||
      numericGoalAmount <= 0 || numericGoalAmount > MAX_PLANNER_AMOUNT
    ) {
      nextErrors.goalAmount = "Informe um valor entre R$ 0,01 e R$ 9.999.999.999,99.";
    }

    if (
      !form.goalDeadline ||
      !Number.isInteger(numericGoalDeadline) ||
      numericGoalDeadline <= 0 || numericGoalDeadline > MAX_PLANNER_MONTHS
    ) {
      nextErrors.goalDeadline = "Informe um prazo de 1 a 600 meses.";
    }

    setErrors(nextErrors);

    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    if (savingRef.current || !historyReady || !validateForm()) {
      return;
    }

    setIsSubmitting(true);
    invalidateSave();

    window.clearTimeout(submissionTimer.current);
    submissionTimer.current = window.setTimeout(() => {
      setShowResult(true);
      setIsSubmitting(false);
    }, 400);
  };

  const handleSimulationChange = (amount) => {
    if (savingRef.current) return;
    invalidateSave();
    setExpandedMax(Math.max(simulationMax, amount));
    setChosenAmount(amount);
  };

  const handleSaveSimulation = async () => {
    if (!showResult || !historyReady || isSubmitting || savedRef.current || savingRef.current || uncertainRef.current ||
      saveRestriction || estimatedMonths <= 0 || numericGoalDeadline > MAX_PLANNER_MONTHS) return;
    savingRef.current = true;
    setIsSaving(true);
    try {
      const generation = requirePlannerSession();
      await savePlannerSimulation({
        period: { type: hasUsableHistory ? form.period : "no_history" },
        goal: { name: form.goalName.trim(), amount: numericGoalAmount, deadlineMonths: numericGoalDeadline },
        simulation: { monthlyAmount: simulationAmount, estimatedMonths },
        historyContext: hasUsableHistory ? {
          income: historyAnalysis.income,
          fixedExpenses: historyAnalysis.fixedExpenses,
          totalExpenses: historyAnalysis.totalExpenses,
          available: historyAnalysis.available,
          commitmentRate: historyAnalysis.commitmentRate,
        } : null,
      });
      assertPlannerSession(generation);
      if (!mounted.current) return;
      savedRef.current = true;
      setIsSaved(true);
      setSaveError("");
      navigate("/planejador/historico");
    } catch (error) {
      if (!mounted.current) return;
      const uncertain = (!error?.response && error?.request) || ["ECONNABORTED", "ETIMEDOUT", "ERR_NETWORK", "ERR_API_RESPONSE"].includes(error?.code) || error?.response?.status >= 500;
      uncertainRef.current = Boolean(uncertain);
      setWriteUncertain(Boolean(uncertain));
      setSaveError(uncertain ? "Resultado da gravação incerto. Consulte o Histórico antes de tentar salvar novamente." : plannerErrorMessage(error, "salvar a simulação"));
    } finally {
      savingRef.current = false;
      if (mounted.current) setIsSaving(false);
    }
  };

  const simulationDescription = useMemo(() => {
    if (simulationAmount === 0) return "Tudo bem começar quando for possível. Neste momento, você não precisa assumir um compromisso mensal. Quando sua realidade financeira permitir, poderá retomar seu planejamento.";
    if (invalidAmount) return "";
    if (exceedsHorizon) return PLANNER_HORIZON_MESSAGE;
    if (smallContribution) return "Cada passo conta. Mesmo começando com pouco, você já está construindo o caminho para alcançar sua meta. Você pode ajustar esse valor conforme sua realidade mudar.";

    if (deadlineDifference < 0) {
      const monthsBeforeDeadline = Math.abs(deadlineDifference);

      return `Nesse cenário, você alcançaria sua meta ${formatPlannerDuration(monthsBeforeDeadline)} antes do prazo escolhido.`;
    }

    if (deadlineDifference > 0) {
      return `Nesse cenário, você precisaria de mais ${formatPlannerDuration(deadlineDifference)} além do prazo escolhido para alcançar a meta.`;
    }

    return "O cenário simulado está alinhado ao prazo escolhido para esta meta.";
  }, [simulationAmount, invalidAmount, exceedsHorizon, smallContribution, deadlineDifference]);

  const historyInsight = useMemo(() => {
    if (isWithoutHistory) {
      return null;
    }

    if (!historyAnalysis?.hasData) {
      return {
        tone: "neutral",
        status: "Histórico insuficiente",
        title: "Ainda não há movimentações suficientes",
        viability:
          "Não encontramos movimentações no período selecionado para relacionar esta meta ao seu histórico financeiro.",
        diagnosis:
          "Sem dados suficientes, o planejamento continua usando apenas o valor da meta e o prazo informado como referência.",
        suggestion:
          "Você pode escolher outro período ou continuar com a simulação básica.",
      };
    }

    if (!hasHistoryIncome) {
      return {
        tone: "attention",
        status: "Sem renda identificada",
        title: "Precisamos de mais contexto financeiro",
        viability:
          "Encontramos movimentações no período, mas nenhuma entrada positiva que possa servir como referência de renda.",
        diagnosis:
          "Sem uma referência de entrada, não é possível estimar com segurança quanto do orçamento pode ser destinado à meta.",
        suggestion:
          "Revise seus lançamentos de entrada ou escolha outro período para o planejamento.",
      };
    }

    const required = monthlyReference;
    const available = historyAnalysis.available;

    const difference = available - required;

    const canReachDeadline = available >= required;

    const commitmentRate = historyAnalysis.commitmentRate.toLocaleString(
      "pt-BR",
      {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      },
    );

    return {
      tone: canReachDeadline ? "positive" : "attention",

      status: canReachDeadline ? "Meta viável no prazo" : "Meta pede ajuste",

      title: canReachDeadline
        ? "Seu histórico comporta a referência mensal"
        : "A referência mensal supera sua margem atual",

      viability: canReachDeadline
        ? `Para alcançar ${formatCurrency(
            numericGoalAmount,
          )} em ${formatPlannerDuration(numericGoalDeadline)}, a referência seria ${formatCurrency(
            required,
          )} por mês. O histórico selecionado indica uma margem média de ${formatCurrency(
            available,
          )}.`
        : `Sua meta pede aproximadamente ${formatCurrency(
            required,
          )} por mês, enquanto o histórico selecionado indica uma margem de ${formatCurrency(
            available,
          )}. A diferença atual é de ${formatCurrency(
            Math.abs(difference),
          )} por mês.`,

      diagnosis: `No período selecionado, foram considerados ${formatCurrency(
        historyAnalysis.income,
      )} em entradas e ${formatCurrency(
        historyAnalysis.totalExpenses,
      )} em saídas. Aproximadamente ${commitmentRate}% da renda identificada está comprometida com despesas.`,

      suggestion: canReachDeadline
        ? "Você pode usar o simulador abaixo para testar quanto dessa margem deseja realmente reservar para a meta."
        : "Você pode testar um prazo maior ou ajustar o valor mensal no simulador antes de definir o planejamento.",
    };
  }, [
    isWithoutHistory,
    historyAnalysis,
    hasHistoryIncome,
    monthlyReference,
    numericGoalAmount,
    numericGoalDeadline,
  ]);

  return (
    <main className="planner-page">
      <AuthHeader activePath="/planejador" />

      <div className="planner-page__container">
        <header className="planner-page__hero">
          <div className="planner-page__hero-content">
            <span className="planner-page__eyebrow">Planejador</span>

            <h1 className="planner-page__title">
              Planeje uma meta do seu jeito.
            </h1>

            <p className="planner-page__description">
              Transforme um objetivo em um plano possível, usando sua realidade
              financeira como ponto de partida.
            </p>
          </div>

          <div className="planner-page__actions">
          <Button variant="secondary" onClick={handleNewSimulation}>
            <Plus size={17} aria-hidden="true" /> Nova simulação
          </Button>
          <Link
            to="/planejador/historico"
            className="planner-page__history-link"
          >
            <History size={17} aria-hidden="true" />

            <span>Histórico</span>
          </Link>
          </div>
        </header>

        {!isWithoutHistory && !historyReady && (history.status === "error" ?
          <div role="alert">{history.error} <button type="button" onClick={() => {
            setHistory({ period: null, status: "loading", transactions: [], error: "" });
            setReload((value) => value + 1);
          }}>Tentar novamente</button></div>
          : <p role="status">Carregando histórico financeiro real…</p>)}
        {!isWithoutHistory && historyReady && transactions.length === 0 && <p role="status">Nenhuma movimentação real neste período. A simulação será salva sem histórico.</p>}

        {writeUncertain && <p role="alert">{saveError}</p>}
        <form className="planner-form" onSubmit={handleSubmit} noValidate>
          {/* Base do planejamento */}

          <Card className="planner-section planner-section--base" padding="lg">
            <div className="planner-section__header">
              <div className="planner-section__icon">
                <CalendarDays size={20} strokeWidth={1.8} aria-hidden="true" />
              </div>

              <div className="planner-section__heading">
                <h2 className="planner-section__title">
                  Qual período você quer usar?
                </h2>

                <p className="planner-section__description">
                  Escolha a movimentação financeira que servirá de base para o
                  seu planejamento.
                </p>
              </div>
            </div>

            <div className="planner-periods">
              {PERIOD_OPTIONS.map((option) => {
                const Icon = option.icon;

                const isSelected = form.period === option.id;

                return (
                  <button
                    key={option.id}
                    type="button"
                    className={`planner-period-card ${
                      isSelected ? "planner-period-card--selected" : ""
                    }`}
                    onClick={() => updateField("period", option.id)}
                    aria-pressed={isSelected}
                  >
                    <span className="planner-period-card__icon">
                      <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
                    </span>

                    <span className="planner-period-card__content">
                      <strong>{option.label}</strong>

                      <span>{option.description}</span>
                    </span>

                    <span
                      className="planner-period-card__check"
                      aria-hidden="true"
                    >
                      {isSelected && <Check size={13} strokeWidth={3} />}
                    </span>
                  </button>
                );
              })}
            </div>

            {errors.period && (
              <p className="planner-field__error">{errors.period}</p>
            )}
          </Card>

          {/* Meta */}

          <Card className="planner-section planner-section--goal" padding="lg">
            <div className="planner-section__header">
              <div className="planner-section__icon">
                <Target size={20} strokeWidth={1.8} aria-hidden="true" />
              </div>

              <div className="planner-section__heading">
                <h2 className="planner-section__title">
                  O que você quer alcançar?
                </h2>

                <p className="planner-section__description">
                  Defina sua meta, o valor que você precisa e em quanto tempo
                  quer chegar lá.
                </p>
              </div>
            </div>

            <div className="planner-fields">
              <div className="planner-field planner-field--full">
                <label htmlFor="goal-name" className="planner-field__label">
                  Nome da meta
                </label>

                <input
                  id="goal-name"
                  type="text"
                  className={`planner-field__input ${
                    errors.goalName ? "planner-field__input--error" : ""
                  }`}
                  placeholder="Ex.: Viagem para Portugal"
                  value={form.goalName}
                  maxLength={150}
                  onChange={(event) =>
                    updateField("goalName", event.target.value)
                  }
                />

                <div className="planner-field__footer">
                  {errors.goalName ? (
                    <span className="planner-field__error">
                      {errors.goalName}
                    </span>
                  ) : (
                    <span>Escolha um nome que faça sentido para você.</span>
                  )}
                </div>
              </div>

              <div className="planner-field">
                <label htmlFor="goal-amount" className="planner-field__label">
                  Valor da meta
                </label>

                <div
                  className={`planner-field__money ${
                    errors.goalAmount ? "planner-field__money--error" : ""
                  }`}
                >
                  <span>R$</span>

                  <input
                    id="goal-amount"
                    type="text"
                    inputMode="decimal"
                    placeholder="0,00"
                    value={form.goalAmount}
                    onChange={(event) =>
                      updateField(
                        "goalAmount",
                        formatCurrencyInput(event.target.value),
                      )
                    }
                  />
                </div>

                {errors.goalAmount && (
                  <span className="planner-field__error">
                    {errors.goalAmount}
                  </span>
                )}
              </div>

              <div className="planner-field">
                <label htmlFor="goal-deadline" className="planner-field__label">
                  Prazo desejado
                </label>

                <div
                  className={`planner-field__suffix ${
                    errors.goalDeadline ? "planner-field__suffix--error" : ""
                  }`}
                >
                  <input
                    id="goal-deadline"
                    type="number"
                    min="1"
                    max="600"
                    placeholder="12"
                    value={form.goalDeadline}
                    onChange={(event) =>
                      updateField("goalDeadline", event.target.value)
                    }
                  />

                  <span>meses</span>
                </div>

                {errors.goalDeadline && (
                  <span className="planner-field__error">
                    {errors.goalDeadline}
                  </span>
                )}
              </div>
            </div>
          </Card>

          {/* Prévia */}

          <Card className="planner-preview" padding="lg">
            <div className="planner-preview__top">
              <div className="planner-preview__icon">
                <Sparkles size={20} strokeWidth={1.8} aria-hidden="true" />
              </div>

              <div>
                <span className="planner-preview__eyebrow">
                  Prévia do planejamento
                </span>

                <h2 className="planner-preview__title">
                  {form.goalName.trim() || "Sua meta"}
                </h2>
              </div>
            </div>

            <div className="planner-preview__context">
              <span>Base</span>

              <strong>
                {isWithoutHistory
                  ? "Sem histórico financeiro"
                  : selectedPeriod?.label}
              </strong>
            </div>

            <div className="planner-preview__summary">
              <div>
                <span>Valor da meta</span>

                <strong>
                  {form.goalAmount
                    ? formatCurrency(numericGoalAmount)
                    : "R$ 0,00"}
                </strong>
              </div>

              <div>
                <span>Prazo</span>

                <strong>
                  {numericGoalDeadline > 0
                    ? formatPlannerDuration(numericGoalDeadline)
                    : "Não definido"}
                </strong>
              </div>

              <div className="planner-preview__highlight">
                <span>
                  {usesHistoryReference
                    ? "Margem do histórico"
                    : "Referência mensal"}
                </span>

                <strong>
                  {planningMonthlyReference > 0
                    ? formatCurrency(planningMonthlyReference)
                    : "—"}
                </strong>
              </div>
            </div>
          </Card>

          <div className="planner-form__actions">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={isSubmitting}
              disabled={!historyReady || isSaving}
              loadingText="Preparando..."
              className="planner-form__submit"
            >
              <span>Criar planejamento</span>

              <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />
            </Button>
          </div>
        </form>

        {/* Resultado do planejamento */}

        {showResult && (
          <section
            className="planner-result-wrapper"
            aria-labelledby="planner-result-title"
          >
            <div className="planner-result">
              <header className="planner-result__header">
                <span className="planner-result__eyebrow">
                  Resultado do seu planejamento
                </span>

                <h2 id="planner-result-title" className="planner-result__title">
                  {form.goalName.trim()}
                </h2>

                <p className="planner-result__description">
                  {isWithoutHistory
                    ? "Veja a referência inicial, ajuste o valor mensal e acompanhe o impacto no prazo."
                    : "Veja como a sua meta se relaciona com o histórico financeiro selecionado e simule outros cenários."}
                </p>
              </header>

              {/* Métricas principais */}

              <div className="planner-result__metrics">
                <article className="planner-result__metric-card">
                  <span className="planner-result__metric-label">Meta</span>

                  <strong className="planner-result__metric-value">
                    {formatCurrency(numericGoalAmount)}
                  </strong>

                  <span className="planner-result__metric-description">
                    Valor que você quer alcançar
                  </span>
                </article>

                <article className="planner-result__metric-card">
                  <span className="planner-result__metric-label">Prazo</span>

                  <strong className="planner-result__metric-value">
                    {formatPlannerDuration(numericGoalDeadline)}
                  </strong>

                  <span className="planner-result__metric-description">
                    Tempo definido para alcançar a meta
                  </span>
                </article>

                <article className="planner-result__metric-card">
                  <span className="planner-result__metric-label">
                    {usesHistoryReference
                      ? "Margem do histórico"
                      : "Referência mensal"}
                  </span>

                  <strong className="planner-result__metric-value">
                    {formatCurrency(planningMonthlyReference)}
                  </strong>

                  <span className="planner-result__metric-description">
                    {usesHistoryReference
                      ? "Valor disponível após as saídas consideradas"
                      : "Valor aproximado para guardar por mês"}
                  </span>
                </article>
              </div>

              {/* Análise baseada no histórico */}

              {!isWithoutHistory && (
                <section
                  className="planner-result__history"
                  aria-labelledby="planner-history-title"
                >
                  <article className="planner-result__history-analysis">
                    <div className="planner-result__history-heading">
                      <span className="planner-result__card-eyebrow">
                        Insight financeiro
                      </span>

                      <div className="planner-result__history-title-row">
                        <h3
                          id="planner-history-title"
                          className="planner-result__card-title"
                        >
                          Análise baseada no seu histórico
                        </h3>

                        <span
                          className={`planner-result__history-status planner-result__history-status--${historyInsight?.tone}`}
                        >
                          {historyInsight?.status}
                        </span>
                      </div>

                      <p className="planner-result__card-description">
                        Base considerada: {selectedPeriod?.label}
                      </p>
                    </div>

                    <div className="planner-result__history-sections">
                      <div className="planner-result__history-section">
                        <strong>Viabilidade da meta</strong>

                        <p>{historyInsight?.viability}</p>
                      </div>

                      <div className="planner-result__history-section">
                        <strong>Diagnóstico financeiro</strong>

                        <p>{historyInsight?.diagnosis}</p>
                      </div>

                      <div className="planner-result__history-section">
                        <strong>Próximo passo</strong>

                        <p>{historyInsight?.suggestion}</p>
                      </div>
                    </div>
                  </article>

                  <div className="planner-result__financial-cards">
                    <article className="planner-result__financial-card">
                      <div className="planner-result__financial-card-label">
                        <Banknote
                          size={16}
                          strokeWidth={1.8}
                          aria-hidden="true"
                        />

                        <span>Renda considerada</span>
                      </div>

                      <strong>
                        {historyAnalysis?.hasData
                          ? formatCurrency(historyAnalysis.income)
                          : "—"}
                      </strong>

                      <p>
                        {form.period === "last_3_months"
                          ? "Média mensal das entradas"
                          : "Entradas no período selecionado"}
                      </p>
                    </article>

                    <article className="planner-result__financial-card">
                      <div className="planner-result__financial-card-label">
                        <ReceiptText
                          size={16}
                          strokeWidth={1.8}
                          aria-hidden="true"
                        />

                        <span>Custos fixos estimados</span>
                      </div>

                      <strong>
                        {historyAnalysis?.hasData
                          ? formatCurrency(historyAnalysis.fixedExpenses)
                          : "—"}
                      </strong>

                      <p>
                        Moradia, transporte e saúde identificados no histórico
                      </p>
                    </article>

                    <article className="planner-result__financial-card">
                      <div className="planner-result__financial-card-label">
                        <PiggyBank
                          size={16}
                          strokeWidth={1.8}
                          aria-hidden="true"
                        />

                        <span>Margem disponível</span>
                      </div>

                      <strong>
                        {historyAnalysis?.hasData
                          ? formatCurrency(historyAnalysis.available)
                          : "—"}
                      </strong>

                      <p>Entradas menos todas as saídas consideradas</p>
                    </article>
                  </div>
                </section>
              )}

              {/* Análise sem histórico */}

              {isWithoutHistory && (
                <article className="planner-result__card">
                  <div className="planner-result__card-header">
                    <span className="planner-result__card-eyebrow">
                      Análise da sua meta
                    </span>

                    <h3 className="planner-result__card-title">
                      Como este plano foi definido
                    </h3>

                    <p className="planner-result__card-description">
                      O critério usado para chegar à referência mensal.
                    </p>
                  </div>

                  <p className="planner-result__analysis-copy">
                    Sem histórico financeiro, a simulação parte exclusivamente
                    do objetivo e do prazo informados. A referência mensal
                    funciona como um ponto inicial para organizar essa meta.
                  </p>

                  <div className="planner-result__base">
                    <span>Base selecionada</span>

                    <strong>Sem histórico financeiro</strong>
                  </div>
                </article>
              )}

              {/* Simulador */}

              <article className="planner-result__card">
                <div className="planner-result__card-header">
                  <span className="planner-result__card-eyebrow">
                    Simule seu prazo
                  </span>

                  <h3 className="planner-result__card-title">
                    Veja outros cenários
                  </h3>

                  <p className="planner-result__card-description">
                    Ajuste quanto você conseguiria guardar por mês e veja como
                    isso muda o tempo necessário para alcançar sua meta.
                  </p>
                </div>

                <div className="planner-result__slider">
                  <div className="planner-result__slider-header">
                    <div className="planner-result__slider-question">
                      <span className="planner-result__slider-label">
                        Quanto você conseguiria guardar por mês?
                      </span>

                      <label className="planner-field__money">
                        <span>R$</span>
                        <input
                          aria-label="Contribuição mensal em reais"
                          inputMode="numeric"
                          value={formatCurrencyInput(simulationAmount.toFixed(2))}
                          onChange={(event) => {
                            const amount = parseCurrency(formatCurrencyInput(event.target.value));
                            if (amount <= MAX_PLANNER_AMOUNT) handleSimulationChange(amount);
                          }}
                          aria-invalid={invalidAmount}
                          aria-describedby={saveRestriction ? "planner-save-eligibility" : undefined}
                        />
                      </label>
                    </div>

                    <span className="planner-result__slider-current">
                      Sugestão inicial: {formatCurrency(referenceRange.initial)}
                    </span>
                  </div>

                  <input
                    className="planner-result__range"
                    type="range"
                    min={simulationMin}
                    max={simulationMax}
                    step="0.01"
                    value={simulationAmount}
                    onChange={(event) => handleSimulationChange(Number(event.target.value))}
                    aria-valuetext={formatCurrency(simulationAmount)}
                    aria-invalid={invalidAmount}
                    aria-describedby={saveRestriction ? "planner-save-eligibility" : undefined}
                    aria-label="Valor mensal para simulação"
                  />

                  <div className="planner-result__slider-scale">
                    <span>{formatCurrency(simulationMin)}</span>

                    <span>{formatCurrency(simulationMax)}</span>
                  </div>

                  <div className="planner-result__simulation">
                    <div className="planner-result__simulation-main">
                      <span className="planner-result__simulation-label">
                        Prazo estimado para alcançar a meta
                      </span>

                      <strong className="planner-result__simulation-value">
                        {estimatedMonths ? formatPlannerDuration(estimatedMonths) : "—"}
                      </strong>
                    </div>
                  </div>
                </div>
              </article>

              {/* Insight do cenário */}

              <article className={`planner-result__insight${exceedsHorizon ? " planner-result__insight--horizon" : ""}`}>
                <span className="planner-result__insight-eyebrow">
                  Insight do cenário
                </span>

                <h3 className="planner-result__insight-title">
                  {simulationAmount === 0 ? "No seu tempo"
                    : invalidAmount ? "Confira a contribuição mensal"
                    : exceedsHorizon ? "Cada passo conta!"
                    : smallContribution ? "Um passo de cada vez" : deadlineDifference < 0
                    ? "Seu ritmo antecipa o prazo"
                    : deadlineDifference > 0
                      ? "Este ritmo pede mais tempo"
                      : "Seu ritmo acompanha o prazo"}
                </h3>

                <p id="planner-scenario-insight" aria-live="polite">{simulationDescription}</p>
              </article>
              <div className="planner-result__actions">
                {saveRestriction && <p id="planner-save-eligibility" role="status">{saveRestriction}</p>}
                {saveError && !writeUncertain && <p role="alert">{saveError}</p>}
                <Button onClick={handleSaveSimulation} aria-describedby={saveRestriction ? "planner-save-eligibility" : undefined} disabled={Boolean(saveRestriction) || isSaved || isSubmitting || isSaving || writeUncertain || !historyReady}>
                  <Save size={17} aria-hidden="true" />
                  {isSaving ? "Salvando…" : isSaved ? "Simulação salva" : "Salvar simulação"}
                </Button>
              </div>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
