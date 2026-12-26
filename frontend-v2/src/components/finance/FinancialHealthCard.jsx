import { MONTHLY_METHOD } from "@/services/finance/monthlyBalance";
import { formatMoneyBRL } from "@/services/finance/signed-money";
import { useId, useState } from "react";
import { Activity, ChevronDown } from "lucide-react";
import { HEALTH_METHODOLOGY, HEALTH_COLORS, HEALTH_INSUFFICIENT } from "@/services/finance/financeHealth";
import "./FinancialHealthCard.css";

function formatPercent(value) {
  const [whole, fraction] = value.split(".");
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "," + fraction + "%";
}

const TITLE = "Score de Equilíbrio Financeiro Mensal";
const reasons = {
  NO_RECORDS: "Registre suas receitas e despesas para acompanhar seu equilíbrio financeiro mensal.",
  NO_INCOME_RECORDS: "Registre suas receitas deste mês para acompanhar seu equilíbrio financeiro.",
  NO_EXPENSE_RECORDS: "Registre suas despesas deste mês para acompanhar seu equilíbrio financeiro.",
};
const states = {
  SURPLUS: "Saldo positivo",
  EVEN: "Saldo equilibrado",
  DEFICIT: "Saldo negativo",
};

function MonthlyDetails({ value }) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  return <div className="financial-health__details">
    <button type="button" aria-expanded={expanded} aria-controls={id}
      onClick={() => setExpanded(open => !open)}>
      Detalhes do equilíbrio mensal
      <ChevronDown size={18} aria-hidden="true" />
    </button>
    <div id={id} hidden={!expanded}>
      <dl className="financial-health__metrics">
        <div><dt>Margem registrada</dt><dd>{formatPercent(value.marginPct)}</dd></div>
        <div><dt>Saldo mensal</dt><dd>{formatMoneyBRL(value.balance)}</dd></div>
      </dl>
    </div>
  </div>;
}

function MonthlyCard({ value }) {
  const calculated = value?.status === "CALCULATED";
  const color = value?.balanceState === "DEFICIT" ? "var(--amber-400)" : "var(--purple-300)";
  const caption = value ? "Até " + value.asOf.split("-").reverse().join("/") + " · Horário de Brasília" : null;
  return <section className="assistant__widget assistant__widget--health financial-health financial-health--monthly"
    aria-label={TITLE} style={{ "--health-color": color }}>
    <header className="financial-health__heading"><Activity size={22} aria-hidden="true" /><h2>{TITLE}</h2></header>
    {calculated && <>
      <div className="financial-health__top">
        <div className="financial-health__score"><strong>{value.score}</strong><span>/ 100</span></div>
        <strong className="financial-health__status">{states[value.balanceState]}</strong>
      </div>
      <div className="financial-health__bar" role="progressbar" aria-label={TITLE}
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={value.score}>
        <span style={{ width: value.score + "%" }} />
      </div>
      <dl className="financial-health__metrics">
        <div><dt>Comprometimento da receita</dt><dd>{formatPercent(value.commitmentPct)}</dd></div>
      </dl>
      <MonthlyDetails value={value} />
    </>}
    <p className="financial-health__message" role="status">{calculated
      ? "Avaliação preliminar com base nas movimentações registradas no mês."
      : value ? reasons[value.reason] : "O indicador está disponível apenas para o mês atual no horário de Brasília."}</p>
    {caption && <p className="financial-health__caption">{caption}</p>}
  </section>;
}

/** Composition adapted from the approved landing health widget; no score calculation. */
export default function FinancialHealthCard({ health, onRetry }) {
  if (health.status === "outside" || (health.status === "ready" && health.value?.methodology === MONTHLY_METHOD)) {
    return <MonthlyCard value={health.value} />;
  }
  const value = health.status === "ready" ? health.value : null;
  const title = value || health.methodology === HEALTH_METHODOLOGY ? "Saúde financeira"
    : health.methodology === MONTHLY_METHOD ? TITLE : "Indicador financeiro";
  const calculated = value?.status === "CALCULATED";
  const insufficient = value?.status === "INSUFFICIENT_DATA";
  const color = calculated ? HEALTH_COLORS[value.classification] : "var(--gray-400)";
  const label = calculated ? value.classification : insufficient ? "Em avaliação"
    : health.status === "loading" ? "Carregando" : "Indisponível";
  return <section className="assistant__widget assistant__widget--health financial-health" aria-label={title} style={{ "--health-color": color }}>
    <header className="financial-health__heading"><Activity size={22} aria-hidden="true" /><h2>{title}</h2></header>
    {value && <>
      <div className="financial-health__top">
        <div><span className="financial-health__caption">Seu score</span>
          <div className="financial-health__score"><strong>{calculated ? value.score : "—"}</strong>{calculated && <span>/ 100</span>}</div>
        </div>
        <strong className="financial-health__status">{label}</strong>
      </div>
      <div className="financial-health__bar" {...(calculated ? { role: "progressbar", "aria-label": "Health Score", "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": value.score } : { "aria-hidden": true })}>
        <span style={{ width: `${calculated ? value.score : insufficient ? 50 : 0}%` }} />
      </div>
      <div className="financial-health__scale"><span>Precisa de atenção</span><span>Saudável</span></div>
    </>}
    {value && <p className="financial-health__caption">{value.from.split("-").reverse().join("/")} a {value.to.split("-").reverse().join("/")}</p>}
    <p className="financial-health__message" role="status">{insufficient ? HEALTH_INSUFFICIENT
      : calculated ? "Indicador educativo e simplificado de organização financeira. Não é score de crédito nem diagnóstico financeiro."
      : health.status === "loading" ? "Consultando o indicador oficial do mês…" : health.failure === "contract"
        ? "Os dados do indicador não conferem com o painel. Atualize para tentar novamente."
        : "Não foi possível confirmar o indicador atual."}</p>
    {health.status === "error" && <button type="button" onClick={onRetry}>Atualizar indicador</button>}
  </section>;
}
