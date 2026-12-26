import { MONTHLY_METHOD, scoreMonth } from "@/services/finance/monthlyBalance";
import { useEffect, useState } from "react";
import { getSessionSnapshot } from "@/services/auth/session";
import { currentCivilMonth } from "@/services/finance/finance-provider-store";
import { loadOfficialHealthScore } from "@/services/finance/financeHealth";

export default function useHealthScore(finance, blocked = false) {
  const [read, setRead] = useState(null);
  const { summary, period, status, coverage, refreshRequired } = finance;
  const owner = getSessionSnapshot()?.generation;
  const local = currentCivilMonth();
  const [official, setOfficial] = useState(() => scoreMonth());
  useEffect(() => {
    const syncMonth = () => {
      const next = scoreMonth();
      setOfficial(previous => previous.from === next.from ? previous : next);
    };
    const timer = window.setInterval(syncMonth, 60000);
    window.addEventListener("focus", syncMonth);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", syncMonth);
    };
  }, []);
  const matchesLocal = period?.from === local.from && period?.to === local.to;
  const matchesOfficial = period?.from === official.from && period?.to === official.to;
  const eligible = owner && !blocked && !refreshRequired && !finance.pending && coverage?.complete === true && !!summary
    && ["success", "empty"].includes(status) && (matchesLocal || matchesOfficial);
  useEffect(() => {
    if (!eligible) return;
    const controller = new AbortController();
    let active = true;
    loadOfficialHealthScore(period, summary, { signal: controller.signal, sessionGeneration: owner })
      .then((value) => {
        if (active && getSessionSnapshot()?.generation === owner) setRead({
          summary, period, owner, matchesOfficial, value, methodology: value?.methodology ?? MONTHLY_METHOD, status: value === null ? "outside" : "ready",
        });
      }).catch((error) => {
        if (active && getSessionSnapshot()?.generation === owner) setRead(previous => ({
          summary, period, owner, matchesOfficial, status: "error",
          methodology: error?.methodology ?? (previous?.owner === owner ? previous.methodology : undefined),
          failure: ["ERR_API_RESPONSE", "ERR_SIGNED_MONEY"].includes(error?.code) || error instanceof SyntaxError
            ? "contract" : "network",
        }));
      });
    return () => { active = false; controller.abort(); };
  }, [eligible, summary, period, owner, matchesOfficial]);
  const methodology = owner && read?.owner === owner ? read.methodology : undefined;
  if (!blocked && owner && !matchesLocal && !matchesOfficial && period) return { status: "outside" };
  if (!eligible) return { methodology, status: !blocked && ["idle", "loading"].includes(status) ? "loading" : "unavailable" };
  if (read?.summary !== summary || read?.owner !== owner || read.period !== period || read.matchesOfficial !== matchesOfficial) return { methodology, status: "loading" };
  if (read.value?.methodology === MONTHLY_METHOD && !matchesOfficial) return { status: "outside" };
  if (read.value && read.value.methodology !== MONTHLY_METHOD && !matchesLocal) return { status: "unavailable" };
  return read;
}
