"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import {
  ChevronDown,
  ChevronUp,
  Database,
  Laptop,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Square,
  ThumbsDown,
  ThumbsUp,
  X,
  Zap,
} from "lucide-react";
import { aiApi, productApi } from "@ecommerce/lib/api";
import { sanitizeChatHistory } from "@ecommerce/lib/ai-format";
import type {
  AiChatTurn,
  AiRagTrace,
  AiRecommendedProduct,
} from "@ecommerce/lib/types";
import { useAuthStore } from "@ecommerce/lib/store";
import { formatPrice } from "@ecommerce/lib/utils";
import { usePathname } from "@/i18n/navigation";
import { FormattedAiText } from "./FormattedAiText";

const MIN_TEXTAREA_HEIGHT = 40;
const MAX_TEXTAREA_HEIGHT = 120;
const MAX_PERSISTED_MESSAGES = 20;
const CHAT_STORAGE_PREFIX = "duot-ai-chat-v1:";

interface ChatBubble {
  id: string;
  role: "user" | "assistant";
  content: string;
  userQuery?: string;
  products?: AiRecommendedProduct[];
  retrievalMode?: string;
  ragTrace?: AiRagTrace;
  streaming?: boolean;
  feedback?: "UP" | "DOWN";
  isError?: boolean;
}

function parseProductIdFromPath(pathname: string | null): number | undefined {
  if (!pathname) return undefined;
  const match = pathname.match(/\/products\/(\d+)(?:\/)?$/);
  if (!match) return undefined;
  const parsed = Number(match[1]);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
}

function formatFilterBadge(key: string, value: string | number | boolean): string {
  if (key === "minPrice") return `≥ ${formatPrice(Number(value))}`;
  if (key === "maxPrice") return `≤ ${formatPrice(Number(value))}`;
  if (key === "minRamGb") return `RAM ≥ ${value}GB`;
  if (key === "minSsdGb") {
    const gb = Number(value);
    return `SSD ≥ ${gb >= 1024 ? `${gb / 1024}TB` : `${gb}GB`}`;
  }
  if (key === "screenInch") return `${value}"`;
  if (key === "maxWeightKg") return `≤ ${value}kg`;
  if (key === "inStockOnly") return "In stock";
  if (key === "sortBy") {
    const labels: Record<string, string> = {
      STRONGEST: "Top cấu hình",
      MOST_EXPENSIVE: "Giá cao nhất",
      CHEAPEST: "Giá thấp nhất",
      LIGHTEST: "Nhẹ nhất",
      HIGHEST_RAM: "RAM lớn nhất",
      HIGHEST_SSD: "SSD lớn nhất",
    };
    return labels[String(value)] ?? String(value);
  }
  return `${key}: ${String(value)}`;
}

function readPersistedMessages(storageKey: string): ChatBubble[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChatBubble[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (m) =>
          m &&
          !m.isError &&
          (m.role === "user" || m.role === "assistant") &&
          typeof m.content === "string" &&
          m.content.trim().length > 0
      )
      .slice(-MAX_PERSISTED_MESSAGES)
      .map((m, idx) => ({ ...m, id: `restored-${idx + 1}`, streaming: false }));
  } catch {
    return [];
  }
}

export default function AiChatWidget() {
  const t = useTranslations("AiChat");
  const userId = useAuthStore((s) => s.user?.id);
  const [open, setOpen] = useState(false);
  const storageKey = `${CHAT_STORAGE_PREFIX}${userId ?? "guest"}`;

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t("buttonLabel")}
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-full bg-gradient-to-r from-sky-500 to-blue-600 px-4 py-3 text-sm font-bold text-white shadow-xl shadow-sky-600/30 hover:from-sky-600 hover:to-blue-700 hover:scale-[1.03] active:scale-[0.98] transition-all cursor-pointer"
        >
          <Sparkles className="h-4 w-4" />
          <span>{t("buttonLabel")}</span>
        </button>
      )}

      {open && (
        <AiChatPanel
          key={storageKey}
          storageKey={storageKey}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function AiChatPanel({
  storageKey,
  onClose,
}: {
  storageKey: string;
  onClose: () => void;
}) {
  const t = useTranslations("AiChat");
  const pathname = usePathname();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatBubble[]>(() =>
    readPersistedMessages(storageKey)
  );
  const [expandedTraces, setExpandedTraces] = useState<Record<string, boolean>>({});
  const [detachedProductId, setDetachedProductId] = useState<number | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const nextIdRef = useRef(MAX_PERSISTED_MESSAGES + 1);

  const routeProductId = useMemo(() => parseProductIdFromPath(pathname), [pathname]);
  const activeProductId =
    routeProductId && detachedProductId !== routeProductId ? routeProductId : undefined;

  const { data: activeProduct } = useQuery({
    queryKey: ["product", activeProductId],
    queryFn: () => productApi.getById(activeProductId!).then((res) => res.data),
    enabled: Boolean(activeProductId),
    staleTime: 60_000,
  });

  // Persist completed messages
  useEffect(() => {
    if (loading || messages.some((m) => m.streaming)) return;
    try {
      if (messages.length === 0) {
        localStorage.removeItem(storageKey);
      } else {
        const serializable = messages
          .filter((m) => !m.isError && m.content.trim().length > 0)
          .slice(-MAX_PERSISTED_MESSAGES)
          .map((m) => ({ ...m, streaming: false }));
        if (serializable.length === 0) {
          localStorage.removeItem(storageKey);
        } else {
          localStorage.setItem(storageKey, JSON.stringify(serializable));
        }
      }
    } catch {
      // ignore quota errors
    }
  }, [messages, loading, storageKey]);

  // Cleanup any in-flight stream on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    if (!input) {
      el.style.height = `${MIN_TEXTAREA_HEIGHT}px`;
      el.style.overflowY = "hidden";
      return;
    }
    el.style.height = "auto";
    const nextHeight = Math.min(Math.max(el.scrollHeight, MIN_TEXTAREA_HEIGHT), MAX_TEXTAREA_HEIGHT);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > MAX_TEXTAREA_HEIGHT ? "auto" : "hidden";
  }, [input]);

  const quickPrompts = useMemo(() => {
    const list: string[] = [];
    if (activeProductId) {
      list.push(t("quickCurrentProsCons"), t("quickCurrentCheaper"));
    } else {
      list.push(t("quick1"), t("quick2"), t("quick3"));
    }
    list.push(t("quick4"));
    if (isAuthenticated) {
      list.push(t("quickOrders"), t("quickWarranty"));
    }
    return list;
  }, [activeProductId, isAuthenticated, t]);

  const stopStreaming = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setMessages((prev) =>
      prev
        .filter((m) => m.role !== "assistant" || m.content.trim().length > 0)
        .map((m) => (m.streaming ? { ...m, streaming: false } : m))
    );
    setLoading(false);
  };

  const resetConversation = () => {
    stopStreaming();
    setMessages([]);
    setExpandedTraces({});
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
  };

  const handleFeedback = async (bubble: ChatBubble, rating: "UP" | "DOWN") => {
    if (bubble.feedback === rating) return;
    setMessages((prev) =>
      prev.map((m) => (m.id === bubble.id ? { ...m, feedback: rating } : m))
    );
    try {
      await aiApi.feedback({
        rating,
        query: bubble.userQuery?.slice(0, 1400),
        answer: bubble.content.slice(0, 3800),
        retrievalMode: bubble.retrievalMode,
        currentProductId: activeProductId,
      });
    } catch {
      // non-blocking telemetry
    }
  };

  const sendMessage = async (text: string) => {
    const trimmed = text.trim().slice(0, 1500);
    if (!trimmed || loading) return;

    const userBubble: ChatBubble = {
      id: `u-${++nextIdRef.current}`,
      role: "user",
      content: trimmed,
    };
    const assistantId = `a-${++nextIdRef.current}`;
    const history: AiChatTurn[] = sanitizeChatHistory(messages);

    const controller = new AbortController();
    abortRef.current = controller;

    setMessages((prev) => [...prev, userBubble]);
    setInput("");
    setLoading(true);

    const requestPayload = {
      message: trimmed,
      history,
      currentProductId: activeProductId,
    };

    const resolveErrorMessage = (status?: number) => {
      if (status === 429) return t("errorRateLimit");
      if (status === 400) return t("errorBadRequest");
      return t("error");
    };

    let streamStatus: number | undefined;
    try {
      const response = await aiApi.streamChat(requestPayload, controller.signal);

      if (!response.ok || !response.body) {
        streamStatus = response.status;
        throw new Error(`Stream status ${response.status}`);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: assistantId,
          role: "assistant",
          content: "",
          userQuery: trimmed,
          streaming: true,
        },
      ]);

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";
      let currentEvent = "message";

      const handleEvent = (eventName: string, dataLine: string) => {
        if (!dataLine) return;
        try {
          const parsed = JSON.parse(dataLine) as Record<string, unknown>;
          if (eventName === "meta") {
            const mode = typeof parsed.retrievalMode === "string" ? parsed.retrievalMode : undefined;
            const ragTrace = parsed.ragTrace as AiRagTrace | undefined;
            const products = Array.isArray(parsed.recommendedProducts)
              ? (parsed.recommendedProducts as AiRecommendedProduct[])
              : undefined;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, retrievalMode: mode, ragTrace, products }
                  : m
              )
            );
          } else if (eventName === "token") {
            const chunk = typeof parsed.text === "string" ? parsed.text : "";
            if (chunk) {
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, content: m.content + chunk } : m))
              );
            }
          } else if (eventName === "done") {
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, streaming: false } : m))
            );
          }
        } catch {
          // ignore non-JSON SSE keepalive lines
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (line.startsWith("event:")) {
            currentEvent = line.slice(6).trim();
          } else if (line.startsWith("data:")) {
            handleEvent(currentEvent, line.slice(5).trim());
          } else if (line === "") {
            currentEvent = "message";
          }
        }
      }

      setMessages((prev) =>
        prev.map((m) => (m.id === assistantId ? { ...m, streaming: false } : m))
      );
    } catch (err) {
      if (
        controller.signal.aborted ||
        (err instanceof DOMException && err.name === "AbortError")
      ) {
        setMessages((prev) =>
          prev
            .filter((m) => m.id !== assistantId || m.content.trim().length > 0)
            .map((m) => (m.id === assistantId ? { ...m, streaming: false } : m))
        );
        return;
      }

      if (streamStatus === 429 || streamStatus === 400) {
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== assistantId),
          {
            id: `err-${++nextIdRef.current}`,
            role: "assistant",
            content: resolveErrorMessage(streamStatus),
            isError: true,
          },
        ]);
        return;
      }

      // Fallback cleanly to standard JSON POST /api/ai/chat if SSE is interrupted
      try {
        const res = await aiApi.chat(requestPayload);
        const data = res.data;
        setMessages((prev) => {
          const exists = prev.some((m) => m.id === assistantId);
          const bubble: ChatBubble = {
            id: assistantId,
            role: "assistant",
            content: data.answer,
            userQuery: trimmed,
            products: data.recommendedProducts,
            retrievalMode: data.retrievalMode,
            ragTrace: data.ragTrace,
            streaming: false,
          };
          return exists ? prev.map((m) => (m.id === assistantId ? bubble : m)) : [...prev, bubble];
        });
      } catch (fallbackErr) {
        const fallbackStatus =
          typeof fallbackErr === "object" &&
          fallbackErr !== null &&
          "response" in fallbackErr &&
          typeof (fallbackErr as { response?: { status?: unknown } }).response?.status === "number"
            ? (fallbackErr as { response: { status: number } }).response.status
            : undefined;
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== assistantId),
          {
            id: `err-${++nextIdRef.current}`,
            role: "assistant",
            content: resolveErrorMessage(fallbackStatus),
            isError: true,
          },
        ]);
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setLoading(false);
    }
  };

  return (
    <section
      aria-label={t("title")}
      className="fixed bottom-4 right-4 z-50 flex h-[600px] max-h-[86vh] w-[calc(100vw-2rem)] sm:w-[436px] flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-2xl shadow-sky-950/20"
    >
      <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-sky-500 to-blue-600 px-4 py-3.5 text-white">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/20 backdrop-blur-xs">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold leading-tight">{t("title")}</p>
            <p className="truncate text-[11px] text-sky-100">{t("subtitle")}</p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {messages.length > 0 && (
            <button
              type="button"
              title={t("reset")}
              aria-label={t("reset")}
              onClick={resetConversation}
              className="rounded-lg p-1.5 text-white/85 hover:bg-white/15 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            aria-label="Close AI Advisor"
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/85 hover:bg-white/15 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {activeProduct && (
        <div className="flex items-center justify-between gap-2 border-b border-sky-100 bg-sky-50/80 px-3.5 py-1.5 text-[11.5px] text-sky-900">
          <div className="flex min-w-0 items-center gap-1.5">
            <Laptop className="h-3.5 w-3.5 shrink-0 text-primary-600" />
            <span className="truncate font-semibold">
              {t("viewingContext", { title: activeProduct.productTitle })}
            </span>
          </div>
          <button
            type="button"
            title={t("clearContext")}
            aria-label={t("clearContext")}
            onClick={() => setDetachedProductId(activeProduct.productId)}
            className="rounded-md p-0.5 text-slate-400 hover:bg-sky-100 hover:text-slate-600 transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div ref={scrollRef} className="flex-1 overflow-y-auto bg-slate-50/70 p-4 space-y-3.5">
        <div className="rounded-2xl rounded-tl-md border border-slate-200/80 bg-white p-3.5 text-sm text-slate-700 shadow-2xs">
          <p className="leading-relaxed">{t("welcome")}</p>
          {messages.length === 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendMessage(prompt)}
                  className="rounded-full border border-sky-200 bg-sky-50/70 px-3 py-1 text-left text-xs font-semibold text-primary-700 hover:bg-sky-100 transition-colors cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}
        </div>

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
          >
            <div
              className={
                msg.role === "user"
                  ? "max-w-[85%] rounded-2xl rounded-tr-md bg-gradient-to-r from-sky-500 to-blue-600 px-3.5 py-2.5 text-sm text-white shadow-xs"
                  : "max-w-[96%] rounded-2xl rounded-tl-md border border-slate-200/80 bg-white p-3.5 text-sm text-slate-700 shadow-2xs"
              }
            >
              {msg.role === "user" ? (
                <p className="whitespace-pre-line leading-relaxed">{msg.content}</p>
              ) : msg.content ? (
                <div>
                  <FormattedAiText
                    text={msg.content}
                    products={msg.products}
                    onProductNavigate={onClose}
                  />
                  {msg.streaming && (
                    <span className="inline-block ml-1 h-3.5 w-1.5 animate-pulse rounded-xs bg-primary-500 align-middle" />
                  )}
                </div>
              ) : (
                <span className="inline-flex items-center gap-2 text-xs text-slate-500">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-primary-500" />
                  {t("thinking")}
                </span>
              )}

              {/* Retrieval Mode Badge, Feedback Thumbs, and Expandable RAG Trace */}
              {msg.role === "assistant" && !msg.streaming && !msg.isError && msg.content && (
                <div className="mt-2.5 border-t border-slate-100 pt-2">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      {msg.retrievalMode && (
                        <span
                          className={
                            msg.retrievalMode === "GUARDRAIL_BLOCKED"
                              ? "inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-700"
                              : msg.retrievalMode === "AGENT_TOOL"
                                ? "inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700"
                                : "inline-flex items-center gap-1 rounded-full bg-sky-50 border border-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-700"
                          }
                        >
                          {msg.retrievalMode === "GUARDRAIL_BLOCKED" ? (
                            <ShieldAlert className="h-2.5 w-2.5" />
                          ) : msg.retrievalMode === "AGENT_TOOL" ? (
                            <Zap className="h-2.5 w-2.5" />
                          ) : (
                            <Database className="h-2.5 w-2.5" />
                          )}
                          {msg.retrievalMode === "HYBRID_RRF"
                            ? t("modeHybrid")
                            : msg.retrievalMode === "RAG_PGVECTOR"
                              ? t("modeVector")
                              : msg.retrievalMode === "AGENT_TOOL"
                                ? t("modeTool")
                                : msg.retrievalMode === "GUARDRAIL_BLOCKED"
                                  ? t("modeGuardrail")
                                  : t("modeFallback")}
                          {msg.ragTrace ? ` · ${msg.ragTrace.retrievalLatencyMs}ms` : ""}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        title={t("helpfulUp")}
                        aria-label={t("helpfulUp")}
                        onClick={() => void handleFeedback(msg, "UP")}
                        className={`rounded-md p-1 transition-colors cursor-pointer ${
                          msg.feedback === "UP"
                            ? "bg-emerald-50 text-emerald-600"
                            : "text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                        }`}
                      >
                        <ThumbsUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        title={t("helpfulDown")}
                        aria-label={t("helpfulDown")}
                        onClick={() => void handleFeedback(msg, "DOWN")}
                        className={`rounded-md p-1 transition-colors cursor-pointer ${
                          msg.feedback === "DOWN"
                            ? "bg-rose-50 text-rose-600"
                            : "text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                        }`}
                      >
                        <ThumbsDown className="h-3 w-3" />
                      </button>

                      {msg.ragTrace && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedTraces((prev) => ({
                              ...prev,
                              [msg.id]: !prev[msg.id],
                            }))
                          }
                          className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-slate-500 hover:text-primary-600 transition-colors cursor-pointer"
                        >
                          <span>{t("traceToggle")}</span>
                          {expandedTraces[msg.id] ? (
                            <ChevronUp className="h-3 w-3" />
                          ) : (
                            <ChevronDown className="h-3 w-3" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {msg.ragTrace && expandedTraces[msg.id] && (
                    <div className="mt-2 space-y-1.5 rounded-xl border border-slate-200/80 bg-slate-50/90 p-2.5 text-[11px] text-slate-600">
                      <div className="flex items-center justify-between text-[10px] font-medium text-slate-500">
                        <span>
                          {t("traceHits", {
                            vector: msg.ragTrace.vectorHits,
                            lexical: msg.ragTrace.lexicalHits,
                          })}
                        </span>
                        <span>{msg.ragTrace.retrievalLatencyMs} ms</span>
                      </div>

                      {msg.ragTrace.rewrittenQuery !== msg.ragTrace.originalQuery && (
                        <div>
                          <span className="font-semibold text-slate-700">
                            {t("traceRewritten")}:{" "}
                          </span>
                          <span className="italic text-slate-600">
                            {msg.ragTrace.rewrittenQuery}
                          </span>
                        </div>
                      )}

                      {msg.ragTrace.appliedFilters &&
                        Object.keys(msg.ragTrace.appliedFilters).length > 0 && (
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="font-semibold text-slate-700">
                              {t("traceFilters")}:
                            </span>
                            {Object.entries(msg.ragTrace.appliedFilters).map(([k, v]) => (
                              <span
                                key={k}
                                className="rounded-md bg-white border border-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-700"
                              >
                                {formatFilterBadge(k, v)}
                              </span>
                            ))}
                          </div>
                        )}

                      {msg.ragTrace.topSources.length > 0 && (
                        <div className="space-y-1">
                          <p className="font-semibold text-slate-700">
                            {t("traceSources")}:
                          </p>
                          {msg.ragTrace.topSources.map((src, idx) => (
                            <div
                              key={`${src.title}-${idx}`}
                              className="flex items-center justify-between gap-2 rounded-lg bg-white px-2 py-1 border border-slate-100"
                            >
                              <span className="truncate font-medium text-slate-700">
                                {src.title}
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[9px] font-bold text-sky-700">
                                  {src.matchedBy}
                                </span>
                                <span className="text-[10px] font-semibold text-slate-500">
                                  {Math.round(src.score * 100)}%
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}

        {loading && !messages.some((m) => m.streaming) && (
          <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-500 shadow-2xs">
            <span className="h-2 w-2 animate-pulse rounded-full bg-primary-500" />
            {t("thinking")}
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className="flex items-end gap-2 border-t border-slate-200/80 bg-white p-3"
      >
        <textarea
          ref={textareaRef}
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void sendMessage(input);
            }
          }}
          placeholder={t("placeholder")}
          maxLength={1500}
          disabled={loading}
          className={`flex-1 resize-none min-h-[40px] max-h-[120px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm leading-5 text-navy placeholder:text-slate-400 focus:border-primary-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 ${
            input ? "overflow-y-hidden" : "h-10 whitespace-nowrap overflow-hidden"
          }`}
        />
        {loading ? (
          <button
            type="button"
            onClick={stopStreaming}
            title={t("stopGenerating")}
            aria-label={t("stopGenerating")}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500 text-white shadow-xs hover:bg-rose-600 transition-all cursor-pointer"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!input.trim()}
            aria-label="Send message"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-xs hover:from-sky-600 hover:to-blue-700 disabled:opacity-40 transition-all cursor-pointer"
          >
            <Send className="h-4 w-4" />
          </button>
        )}
      </form>
    </section>
  );
}
