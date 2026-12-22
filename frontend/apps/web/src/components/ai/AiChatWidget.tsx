"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Sparkles, X, Send, RotateCcw, Laptop, ShoppingCart, ExternalLink, ChevronDown, ChevronUp, Database } from "lucide-react";
import { aiApi } from "@ecommerce/lib/api";
import type { AiChatTurn, AiRagTrace, AiRecommendedProduct, Product } from "@ecommerce/lib/types";
import { useAuthStore, useCartStore, toast } from "@ecommerce/lib/store";
import { formatPrice } from "@ecommerce/lib/utils";
import { Link } from "@/i18n/navigation";
import { FormattedAiText } from "./FormattedAiText";

interface ChatBubble {
  id: string;
  role: "user" | "assistant";
  content: string;
  products?: AiRecommendedProduct[];
  retrievalMode?: string;
  ragTrace?: AiRagTrace;
  streaming?: boolean;
}

export default function AiChatWidget() {
  const t = useTranslations("AiChat");
  const { addItem } = useCartStore();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatBubble[]>([]);
  const [expandedTraces, setExpandedTraces] = useState<Record<string, boolean>>({});
  const scrollRef = useRef<HTMLDivElement>(null);
  const nextIdRef = useRef(0);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, open]);

  const quickPrompts = isAuthenticated
    ? [t("quick1"), t("quick2"), t("quick3"), t("quick4"), t("quickOrders")]
    : [t("quick1"), t("quick2"), t("quick3"), t("quick4")];

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userBubble: ChatBubble = {
      id: `u-${++nextIdRef.current}`,
      role: "user",
      content: trimmed,
    };
    const assistantId = `a-${++nextIdRef.current}`;
    const history: AiChatTurn[] = messages.slice(-6).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userBubble]);
    setInput("");
    setLoading(true);

    try {
      const response = await fetch(aiApi.streamChatUrl(), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
          ...aiApi.optionalAuthHeaders(),
        },
        body: JSON.stringify({ message: trimmed, history }),
      });

      if (!response.ok || !response.body) {
        throw new Error(`Stream status ${response.status}`);
      }

      setMessages((prev) => [
        ...prev,
        { id: assistantId, role: "assistant", content: "", streaming: true },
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
            const products = (parsed.recommendedProducts as AiRecommendedProduct[] | undefined) ?? [];
            const mode = typeof parsed.retrievalMode === "string" ? parsed.retrievalMode : undefined;
            const ragTrace = parsed.ragTrace as AiRagTrace | undefined;
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, products, retrievalMode: mode, ragTrace } : m))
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
    } catch {
      // Fallback cleanly to standard JSON POST /api/ai/chat if SSE is interrupted
      try {
        const res = await aiApi.chat({ message: trimmed, history });
        const data = res.data;
        setMessages((prev) => {
          const exists = prev.some((m) => m.id === assistantId);
          const bubble: ChatBubble = {
            id: assistantId,
            role: "assistant",
            content: data.answer,
            products: data.recommendedProducts,
            retrievalMode: data.retrievalMode,
            ragTrace: data.ragTrace,
            streaming: false,
          };
          return exists ? prev.map((m) => (m.id === assistantId ? bubble : m)) : [...prev, bubble];
        });
      } catch {
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== assistantId),
          {
            id: `err-${++nextIdRef.current}`,
            role: "assistant",
            content: t("error"),
          },
        ]);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleQuickAdd = (item: AiRecommendedProduct) => {
    if (item.quantity <= 0) return;
    const product: Product = {
      productId: item.productId,
      productTitle: item.productTitle,
      brand: item.brand ?? undefined,
      priceUnit: Number(item.priceUnit),
      originalPrice: item.originalPrice != null ? Number(item.originalPrice) : undefined,
      imageUrl: item.imageUrl ?? undefined,
      cpu: item.cpu ?? undefined,
      gpu: item.gpu ?? undefined,
      ramGb: item.ramGb ?? undefined,
      ssdGb: item.ssdGb ?? undefined,
      screen: item.screen ?? undefined,
      quantity: item.quantity,
    };
    addItem(product, 1);
    toast.success(t("addedToast"), item.productTitle);
  };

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
        <section
          aria-label={t("title")}
          className="fixed bottom-4 right-4 z-50 flex h-[560px] max-h-[84vh] w-[calc(100vw-2rem)] sm:w-[420px] flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-2xl shadow-sky-950/20"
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
                  onClick={() => setMessages([])}
                  className="rounded-lg p-1.5 text-white/85 hover:bg-white/15 transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                aria-label="Close AI Advisor"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-white/85 hover:bg-white/15 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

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
                      : "max-w-[95%] rounded-2xl rounded-tl-md border border-slate-200/80 bg-white p-3.5 text-sm text-slate-700 shadow-2xs"
                  }
                >
                  {msg.role === "user" ? (
                    <p className="whitespace-pre-line leading-relaxed">{msg.content}</p>
                  ) : msg.content ? (
                    <div>
                      <FormattedAiText text={msg.content} />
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
                  {msg.retrievalMode && !msg.streaming && (
                    <div className="mt-2.5 border-t border-slate-100 pt-2">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 border border-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                          <Database className="h-2.5 w-2.5" />
                          {msg.retrievalMode === "HYBRID_RRF"
                            ? t("modeHybrid")
                            : msg.retrievalMode === "RAG_PGVECTOR"
                              ? t("modeVector")
                              : t("modeFallback")}
                          {msg.ragTrace ? ` · ${msg.ragTrace.retrievalLatencyMs}ms` : ""}
                        </span>
                        {msg.ragTrace && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedTraces((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }))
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
                              <span className="font-semibold text-slate-700">{t("traceRewritten")}: </span>
                              <span className="italic text-slate-600">{msg.ragTrace.rewrittenQuery}</span>
                            </div>
                          )}

                          {msg.ragTrace.appliedFilters && Object.keys(msg.ragTrace.appliedFilters).length > 0 && (
                            <div className="flex flex-wrap items-center gap-1">
                              <span className="font-semibold text-slate-700">{t("traceFilters")}:</span>
                              {Object.entries(msg.ragTrace.appliedFilters).map(([k, v]) => (
                                <span
                                  key={k}
                                  className="rounded-md bg-white border border-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-700"
                                >
                                  {k === "maxPrice"
                                    ? `≤ ${formatPrice(Number(v))}`
                                    : k === "minRamGb"
                                      ? `RAM ≥ ${v}GB`
                                      : `${k}: ${String(v)}`}
                                </span>
                              ))}
                            </div>
                          )}

                          {msg.ragTrace.topSources.length > 0 && (
                            <div className="space-y-1">
                              <p className="font-semibold text-slate-700">{t("traceSources")}:</p>
                              {msg.ragTrace.topSources.map((src, idx) => (
                                <div
                                  key={`${src.title}-${idx}`}
                                  className="flex items-center justify-between gap-2 rounded-lg bg-white px-2 py-1 border border-slate-100"
                                >
                                  <span className="truncate font-medium text-slate-700">{src.title}</span>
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

                {msg.products && msg.products.length > 0 && (
                  <div className="mt-2 w-full space-y-2">
                    {msg.products.map((item) => (
                      <div
                        key={item.productId}
                        className="flex items-center gap-3 rounded-2xl border border-primary-100 bg-white p-2.5 shadow-2xs hover:border-primary-300 transition-colors"
                      >
                        <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center">
                          {item.imageUrl ? (
                            <Image
                              src={item.imageUrl}
                              alt={item.productTitle}
                              fill
                              sizes="56px"
                              className="object-contain p-1"
                            />
                          ) : (
                            <Laptop className="h-6 w-6 text-slate-400" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/products/${item.productId}`}
                            onClick={() => setOpen(false)}
                            className="line-clamp-1 text-xs font-bold text-navy hover:text-primary-600"
                          >
                            {item.productTitle}
                          </Link>
                          <p className="truncate text-[11px] text-slate-500 mt-0.5">
                            {[
                              item.ramGb ? `${item.ramGb}GB` : null,
                              item.ssdGb ? `${item.ssdGb}GB SSD` : null,
                              item.gpu,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                          <div className="mt-1 flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-primary-600">
                              {formatPrice(Number(item.priceUnit))}
                            </span>
                            <div className="flex items-center gap-1">
                              <Link
                                href={`/products/${item.productId}`}
                                onClick={() => setOpen(false)}
                                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 transition-colors"
                              >
                                <ExternalLink className="h-3 w-3" />
                                {t("viewDetail")}
                              </Link>
                              <button
                                type="button"
                                disabled={item.quantity <= 0}
                                onClick={() => handleQuickAdd(item)}
                                className="inline-flex items-center gap-1 rounded-lg bg-primary-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-primary-700 disabled:opacity-40 transition-colors cursor-pointer"
                              >
                                <ShoppingCart className="h-3 w-3" />
                                {t("addToCart")}
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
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
            className="flex items-center gap-2 border-t border-slate-200/80 bg-white p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t("placeholder")}
              disabled={loading}
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-navy placeholder:text-slate-400 focus:border-primary-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-xs hover:from-sky-600 hover:to-blue-700 disabled:opacity-40 transition-all cursor-pointer"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </section>
      )}
    </>
  );
}
