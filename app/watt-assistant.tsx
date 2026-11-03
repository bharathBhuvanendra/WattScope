import { useEffect, useRef, useState } from "react";
import "./watt-assistant.css";

import {
  summarizePortfolio,
  monthlyTotals,
  formatChange,
  type PortfolioBuilding as Building,
} from "../lib/portfolio";

type Insight = {
  title: string;
  text: string;
  points?: string[];
  sources: Building[];
  caveat?: string;
};

function previewInsight(
  question: string,
  buildings: Building[],
  year: number,
): Insight {
  const {
    completeBuildings: complete,
    gapBuildings: gaps,
    usageBuildings: increases,
    annualTotal: total,
    zeroBaselines,
    validComparisons,
  } = summarizePortfolio(buildings);
  if (question === "What are the monthly highs and lows?") {
    const totals = monthlyTotals(buildings).filter((row) => row.total !== null);
    const ranked = totals.sort((a, b) => (b.total ?? 0) - (a.total ?? 0));
    const high = ranked[0];
    const low = ranked.at(-1);
    return {
      title: "Monthly electricity readings",
      text:
        high && low
          ? ranked.length +
            " of 12 months in " +
            year +
            " have a reading for every building in this scope."
          : "No month in " +
            year +
            " has a complete set of readings for this scope.",
      points:
        high && low
          ? [
              "Highest: " +
                high.month +
                " · " +
                high.total?.toLocaleString("en-CA") +
                " kWh",
              "Lowest: " +
                low.month +
                " · " +
                low.total?.toLocaleString("en-CA") +
                " kWh",
            ]
          : undefined,
      caveat:
        "Months with missing or invalid readings are excluded. Recorded zeros count as readings.",
      sources: high ? buildings : [],
    };
  }
  const noPriorReadings =
    buildings.length > 0 &&
    buildings.every(
      (building) =>
        !building.readings.some((reading) => reading.year === year - 1),
    );
  if (question === "How reliable is this data?")
    return {
      title: "Comparison coverage",
      text:
        gaps.length +
        " of " +
        buildings.length +
        " buildings have incomplete annual comparisons for " +
        year +
        ".",
      points: [
        complete.length +
          " of " +
          buildings.length +
          " buildings have complete " +
          year +
          " readings.",
        ...(noPriorReadings
          ? [
              "No " +
                (year - 1) +
                " readings are available for this scope, so a year-over-year comparison is unavailable.",
            ]
          : []),
      ],
      sources: gaps,
    };
  if (question === "Which buildings need attention?")
    return {
      title: "Buildings to investigate",
      text:
        increases.length +
        " valid usage increases and " +
        gaps.length +
        " incomplete comparisons for " +
        year +
        ".",
      sources: [...increases, ...gaps],
      caveat: "A usage increase is a signal to investigate.",
    };
  if (
    !/^(Summarize my electricity portfolio|Summarize this view|Summarize .+)$/i.test(
      question,
    )
  )
    return {
      title: "Free-form questions are coming later",
      text: "Try one of the suggested questions to preview the experience.",
      sources: [],
    };
  return {
    title:
      buildings.length === 1
        ? buildings[0].name
        : "Electricity portfolio briefing",
    text: complete.length
      ? total.toLocaleString("en-CA") +
        " kWh across " +
        complete.length +
        " complete annual totals for " +
        year +
        "."
      : "No complete annual totals are available for this scope and year.",
    points: [
      validComparisons + " valid annual comparisons",
      increases.length
        ? increases.length +
          " valid usage increases. Largest: " +
          increases[0].name +
          " (" +
          formatChange(increases[0]) +
          ")."
        : "No valid usage increases.",
      gaps.length + " incomplete annual comparisons",
      zeroBaselines.length + " zero baselines",
    ],
    sources: buildings,
  };
}

export function Spark({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m12 3 2.6 6.4L21 12l-6.4 2.6L12 21l-2.6-6.4L3 12l6.4-2.6L12 3Z" />
      <path d="m20 2 .8 2.2L23 5l-2.2.8L20 8l-.8-2.2L17 5l2.2-.8L20 2Z" />
    </svg>
  );
}

type DataSource = "synthetic" | "api";
const sourceLabel = {
  synthetic: "Synthetic data",
  api: "BDG2 historical data",
};

type Message = {
  contextKey?: string;
  source: DataSource;
  year: number;
  scopeLabel: string;
  question: string;
  insight: Insight;
};
export type Scope = "portfolio" | "view" | "building";

type Props = {
  source: DataSource;
  portfolio: Building[];
  year: number;
  rows: Building[];
  selected: Building | null;
  request: {
    question: string;
    scope: "portfolio" | "view" | "building";
  } | null;
  onSource: (b: Building) => void;
};

export default function WattAssistant({
  source,
  portfolio,
  year,
  rows,
  selected,
  request,
  onSource,
}: Props) {
  const [scope, setScope] = useState<Scope>(request?.scope ?? "portfolio");
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState<(() => void) | null>(null);
  const inFlight = useRef<AbortController | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const context = (value: Scope) =>
    value === "view"
      ? rows
      : value === "building"
        ? selected
          ? [selected]
          : []
        : portfolio;
  const [messages, setMessages] = useState<Message[]>([]);
  const [handledRequest, setHandledRequest] = useState<Props["request"]>(null);
  const scopeLabel = (value: Scope) =>
    value === "view"
      ? "Current table · " +
        rows.length +
        (rows.length === 1 ? " building" : " buildings")
      : value === "building"
        ? (selected?.name ?? "No building selected")
        : "Entire portfolio";
  const activeScope = scope === "building" && !selected ? "portfolio" : scope;
  const scopedIds = (value: Scope) =>
    value === "portfolio"
      ? []
      : context(value)
          .map((building) => building.id)
          .sort();
  const conversationKey = (value: Scope) =>
    JSON.stringify([source, year, value, scopedIds(value)]);
  function makeMessage(question: string, value: Scope): Message {
    return {
      question,
      source,
      year,
      scopeLabel: scopeLabel(value),
      contextKey: conversationKey(value),
      insight: previewInsight(question, context(value), year),
    };
  }
  if (request !== handledRequest) {
    setHandledRequest(request);
    if (request) {
      setScope(request.scope);
      setMessages([...messages, makeMessage(request.question, request.scope)]);
      setDraft("");
    }
  }
  const ask = (question: string) => {
    const text = question.trim();
    if (!text) return;
    const message = makeMessage(text, activeScope);
    setMessages((previous) => [...previous, message]);
    setDraft("");
  };
  function cancelQuestion() {
    inFlight.current?.abort();
    inFlight.current = null;
    setPending(false);
  }

  useEffect(() => () => inFlight.current?.abort(), []);

  function askModel() {
    const question = draft.trim();
    if (!question || inFlight.current) return;
    const scoped = context(activeScope);
    const buildingIds = scopedIds(activeScope);
    const contextKey = conversationKey(activeScope);
    const answerContext = {
      question,
      source,
      year,
      scopeLabel: scopeLabel(activeScope),
      contextKey,
    };
    const history = messages
      .filter((message) => message.contextKey === contextKey)
      .slice(-4)
      .map((message) => ({
        question: message.question,
        answer: [
          message.insight.title,
          message.insight.text,
          ...(message.insight.points ?? []),
          "Evidence buildings: " +
            message.insight.sources.map((building) => building.name).join(", "),
        ]
          .join("\n")
          .slice(0, 900),
      }));
    const payload = {
      question,
      source,
      year,
      scope: activeScope,
      buildingIds,
      history,
    };

    async function send() {
      if (inFlight.current) return;
      const controller = new AbortController();
      inFlight.current = controller;
      setPending(true);
      setError("");
      setRetry(null);
      try {
        const response = await fetch("/api/assistant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify(payload),
        });
        const answer = await response.json();
        if (controller.signal.aborted) return;
        if (!response.ok) {
          setError(answer.error || "Could not generate an answer.");
          if (response.status >= 500 || response.status === 429)
            setRetry(() => send);
          return;
        }
        const ids = new Set<string>(answer.buildingIds);
        const insight = {
          title: answer.title,
          text: answer.text,
          points: answer.points,
          caveat: answer.caveat,
          sources: scoped.filter((building) => ids.has(building.id)),
        };
        setMessages((previous) => [...previous, { ...answerContext, insight }]);
        setDraft((current) => (current.trim() === question ? "" : current));
      } catch {
        if (!controller.signal.aborted) {
          setError("Could not reach the assistant. Try again.");
          setRetry(() => send);
        }
      } finally {
        if (inFlight.current === controller) {
          inFlight.current = null;
          setPending(false);
        }
      }
    }
    void send();
  }
  useEffect(() => {
    if (messages.length)
      bottom.current?.scrollIntoView?.({
        block: "nearest",
        behavior: "smooth",
      });
  }, [messages]);
  function renderInsight(insight: Insight, canOpenEvidence = true) {
    return (
      <div className="ai-answer">
        <h3>{insight.title}</h3>
        <p>{insight.text}</p>
        {insight.points && (
          <ol>
            {insight.points.map((point, i) => (
              <li key={i}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                <p>{point}</p>
              </li>
            ))}
          </ol>
        )}
        {insight.sources.length > 0 && (
          <div className="ai-sources">
            <span>BASED ON {insight.sources.length} BUILDING RECORDS</span>
            <div>
              {insight.sources.map((b) => (
                <button
                  key={b.id}
                  aria-label={"Open evidence for " + b.name}
                  disabled={!canOpenEvidence}
                  title={
                    !canOpenEvidence
                      ? "Switch to the answer’s data source and year to open this record"
                      : undefined
                  }
                  onClick={() => onSource(b)}
                >
                  <svg
                    width="11"
                    height="11"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M4 14V2h8v12M2 14h12M6 5h4M6 8h4M6 11h4" />
                  </svg>
                  {b.name}
                  <span aria-hidden="true">↗</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {insight.caveat && (
          <div className="ai-caveat">
            <span>i</span>
            {insight.caveat}
          </div>
        )}
      </div>
    );
  }
  return (
    <aside className="assistant-panel" aria-label="Ask Wattscope assistant">
      <header className="assistant-header">
        <div className="assistant-logo">
          <Spark size={20} />
        </div>
        <div>
          <h2>
            Ask Wattscope <span>AI</span>
          </h2>
          <p>A little clarity. A smarter next step.</p>
        </div>
      </header>
      <div className="assistant-context">
        <span className="context-indicator" />
        <label htmlFor="ai-scope">CONTEXT</label>
        <select
          id="ai-scope"
          value={activeScope}
          onChange={(e) => setScope(e.target.value as typeof scope)}
        >
          <option value="portfolio">Entire portfolio · {year}</option>
          <option value="view">Current table · {rows.length} buildings</option>
          {selected && (
            <option value="building">
              {selected.name} · {year}
            </option>
          )}
        </select>
      </div>
      <div
        className="assistant-conversation"
        role="log"
        aria-label="Assistant conversation"
        aria-live="polite"
      >
        <div className="ai-response-label">
          <Spark size={14} />
          <span>YOUR PORTFOLIO BRIEFING</span>
          <span className="ai-preview-badge">PREVIEW</span>
        </div>
        <p className="ai-answer-context">
          {sourceLabel[source]} · {year} · Entire portfolio
        </p>
        {renderInsight(
          previewInsight("Summarize my electricity portfolio", portfolio, year),
        )}
        {messages.map((message, i) => (
          <div className="ai-exchange" key={i}>
            <div className="ai-user-question">{message.question}</div>
            <div className="ai-response-label">
              <Spark size={14} />
              <span>WATTSCOPE INSIGHT</span>
            </div>
            <p className="ai-answer-context">
              {sourceLabel[message.source]} · {message.year} ·{" "}
              {message.scopeLabel}
            </p>
            {renderInsight(
              message.insight,
              message.source === source && message.year === year,
            )}
          </div>
        ))}
        <div ref={bottom} />
      </div>
      <div className="assistant-compose" id="wattscope-ai-composer">
        <div className="composer-intro">
          <div className="composer-spark">
            <Spark size={17} />
          </div>
          <div>
            <div className="composer-kicker">
              ASK WATTSCOPE <span>AI PREVIEW</span>
            </div>
            <h3>Ask about your energy data</h3>
            <p className="composer-description">
              Explore usage, changes, and next steps with AI.
            </p>
          </div>
        </div>
        <div className="ai-followup-heading">
          <span>
            {messages.length ? "KEEP EXPLORING" : "START WITH A QUESTION"}
          </span>
          {(messages.length > 0 || pending || error) && (
            <button
              onClick={() => {
                cancelQuestion();
                setMessages([]);
                setDraft("");
                setError("");
                setRetry(null);
              }}
            >
              New chat
            </button>
          )}
        </div>
        <div className="ai-suggestions">
          {[
            "Which buildings need attention?",
            "How reliable is this data?",
            "What are the monthly highs and lows?",
          ].map((q) => (
            <button key={q} onClick={() => ask(q)}>
              {q}
              <span aria-hidden="true">↗</span>
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void askModel();
          }}
        >
          <textarea
            ref={input}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="What would you like to know?"
            aria-label="Ask about your electricity data"
            rows={2}
            maxLength={1000}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                void askModel();
              }
            }}
          />
          <div className="compose-bottom">
            <span>
              <span className="context-indicator" />
              {sourceLabel[source]} · {year} · {scopeLabel(activeScope)}
            </span>
            <button
              type="submit"
              disabled={!draft.trim() || pending}
              aria-label="Send question"
            >
              {pending ? "Thinking…" : "Ask"}
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                <path d="M12 19V5m-5 5 5-5 5 5" />
              </svg>
            </button>
          </div>
        </form>
        {pending && (
          <p role="status" className="ai-disclaimer assistant-request-status">
            Generating an answer…{" "}
            <button type="button" onClick={cancelQuestion}>
              Cancel
            </button>
          </p>
        )}
        {error && (
          <p role="alert" className="reading-issue assistant-request-status">
            {error}
            {retry && (
              <button type="button" onClick={retry}>
                Retry question
              </button>
            )}
          </p>
        )}
        <p className="ai-disclaimer">
          Free-form questions and scoped readings are sent to OpenAI. Verify
          answers against the building records.
        </p>
      </div>
    </aside>
  );
}
