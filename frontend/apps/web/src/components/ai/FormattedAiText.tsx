"use client";

import React from "react";
import { ExternalLink } from "lucide-react";
import {
  extractLeadingLabel,
  matchRecommendedProduct,
  parseAiBlocks,
  parseAiInline,
  preventOrphanUnitBreaks,
  type AiInlineToken,
} from "@ecommerce/lib/ai-format";
import type { AiRecommendedProduct } from "@ecommerce/lib/types";
import { Link } from "@/i18n/navigation";

const LEADING_UNIT_RE =
  /^[ ]+(VND|VNĐ|đồng|dong|triệu|trieu|tr|củ|cu|GB|TB|MB|Hz|GHz|MHz|Wh|W|kg|g|inch|in|mm|cm|tháng|thang|ngày|ngay|năm|nam|phút|phut|giờ|gio|sao|nhân|nhan|luồng|luong|sRGB|nits)(?![A-Za-zÀ-ỹ0-9])/i;

function isCompactNumericSpan(text: string): boolean {
  return text.length <= 20 && /\d/.test(text);
}

function renderTokens(tokens: AiInlineToken[]): React.ReactNode[] {
  return tokens.map((tok, idx) => {
    let display = preventOrphanUnitBreaks(tok.text);

    // Prevent line breaks across inline tag boundaries like "**15.000.000** VND" or "**12** tháng"
    if (idx > 0 && tok.type === "text") {
      const prevText = tokens[idx - 1].text;
      if (/\d$/.test(prevText)) {
        if (/^[ ]+(đ|₫|%)(?![A-Za-zÀ-ỹ])/i.test(display)) {
          display = display.replace(/^[ ]+/, "");
        } else if (LEADING_UNIT_RE.test(display)) {
          display = display.replace(/^[ ]+/, "\u00a0");
        }
      } else if (/[≥≤><~]$/.test(prevText) && /^[ ]+\d/.test(display)) {
        display = display.replace(/^[ ]+/, "\u00a0");
      }
    }

    switch (tok.type) {
      case "boldItalic":
        return (
          <strong
            key={idx}
            className={`font-bold italic text-navy${isCompactNumericSpan(display) ? " whitespace-nowrap" : ""}`}
          >
            {display}
          </strong>
        );
      case "bold":
        return (
          <strong
            key={idx}
            className={`font-semibold text-navy${isCompactNumericSpan(display) ? " whitespace-nowrap" : ""}`}
          >
            {display}
          </strong>
        );
      case "code":
        return (
          <code
            key={idx}
            className="rounded-md bg-sky-50 px-1.5 py-0.5 font-mono text-[12px] font-semibold text-primary-700 whitespace-nowrap"
          >
            {display}
          </code>
        );
      case "label":
        return (
          <span key={idx} className="font-semibold text-slate-800">
            {display}
          </span>
        );
      case "italic":
        return (
          <em key={idx} className="italic text-slate-800">
            {display}
          </em>
        );
      case "text":
        return <React.Fragment key={idx}>{display}</React.Fragment>;
    }
  });
}

function renderInline(text: string): React.ReactNode[] {
  return renderTokens(parseAiInline(text));
}

function renderWithLeadingLabel(text: string): React.ReactNode {
  const extracted = extractLeadingLabel(text);
  if (extracted) {
    return (
      <>
        <span className="font-semibold text-slate-800">{extracted.label}</span>{" "}
        {renderInline(extracted.rest)}
      </>
    );
  }
  return renderInline(text);
}

export function FormattedAiText({
  text,
  products,
  onProductNavigate,
}: {
  text: string;
  products?: AiRecommendedProduct[];
  onProductNavigate?: () => void;
}) {
  const blocks = parseAiBlocks(text);

  return (
    <div className="space-y-1.5 text-[13.5px] leading-relaxed text-slate-700 break-words">
      {blocks.map((block, idx) => {
        switch (block.type) {
          case "spacer":
            return <div key={idx} className="h-0.5" />;
          case "divider":
            return <hr key={idx} className="my-2 border-slate-100" />;
          case "quoteGroup":
            return (
              <div
                key={idx}
                className="mt-2 space-y-1 rounded-xl border border-sky-200/70 border-l-3 border-l-primary-500 bg-sky-50/70 px-3 py-2 text-[12.5px] leading-relaxed text-slate-700"
              >
                {block.lines.map((qLine, qIdx) => {
                  if (qLine.kind === "heading") {
                    return (
                      <p key={qIdx} className="text-[12.5px] font-bold text-navy">
                        {preventOrphanUnitBreaks(qLine.content)}
                      </p>
                    );
                  }
                  if (qLine.kind === "bullet") {
                    return (
                      <div key={qIdx} className="flex items-start gap-2">
                        <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary-500" />
                        <span className="min-w-0 flex-1">{renderWithLeadingLabel(qLine.content)}</span>
                      </div>
                    );
                  }
                  return <p key={qIdx}>{renderWithLeadingLabel(qLine.content)}</p>;
                })}
              </div>
            );
          case "table":
            return (
              <div
                key={idx}
                className="my-2 overflow-x-auto rounded-xl border border-slate-200/90 bg-white shadow-2xs"
              >
                <table className="w-full border-collapse text-left text-[12px] leading-snug">
                  <thead>
                    <tr className="border-b border-slate-200 bg-sky-50/90 text-navy">
                      {block.headers.map((header, hIdx) => {
                        const matched = hIdx > 0 ? matchRecommendedProduct(header, products) : undefined;
                        return (
                          <th
                            key={hIdx}
                            className={`px-2.5 py-2 font-bold align-top ${
                              hIdx === 0 ? "whitespace-nowrap text-slate-600" : "min-w-[110px]"
                            }`}
                          >
                            {matched ? (
                              <Link
                                href={`/products/${matched.productId}`}
                                onClick={onProductNavigate}
                                className="inline-flex items-center gap-1 text-navy hover:text-primary-600 hover:underline transition-colors"
                              >
                                <span>{preventOrphanUnitBreaks(header)}</span>
                                <ExternalLink className="h-2.5 w-2.5 shrink-0 text-primary-500" />
                              </Link>
                            ) : (
                              preventOrphanUnitBreaks(header)
                            )}
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {block.rows.map((row, rIdx) => (
                      <tr key={rIdx} className={rIdx % 2 === 1 ? "bg-slate-50/40" : "bg-white"}>
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className={`px-2.5 py-1.5 align-top ${
                              cIdx === 0
                                ? "whitespace-nowrap bg-slate-50/70 font-semibold text-slate-800"
                                : "text-slate-700"
                            }`}
                          >
                            {renderInline(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case "heading":
            return (
              <p key={idx} className="pt-1 text-sm font-bold text-navy">
                {renderInline(block.content)}
              </p>
            );
          case "productHeader": {
            const matchedProduct = matchRecommendedProduct(block.title, products);
            return (
              <div
                key={idx}
                className={block.isTopItemStart ? "mt-2.5 border-t border-slate-100 pt-2.5" : ""}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-1 items-start gap-2 font-bold leading-snug text-navy">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary-500" />
                    {matchedProduct ? (
                      <Link
                        href={`/products/${matchedProduct.productId}`}
                        onClick={onProductNavigate}
                        className="group inline-flex min-w-0 items-center gap-1 break-words text-navy hover:text-primary-600 hover:underline transition-colors"
                      >
                        <span className="min-w-0 break-words">{block.title}</span>
                        <ExternalLink className="h-3 w-3 shrink-0 text-primary-500 opacity-75 group-hover:opacity-100" />
                      </Link>
                    ) : (
                      <span className="min-w-0 break-words">{block.title}</span>
                    )}
                  </div>
                  <span className="shrink-0 inline-flex items-center rounded-md border border-sky-200/80 bg-sky-50 px-2 py-0.5 text-[11.5px] font-bold text-primary-700 whitespace-nowrap">
                    {preventOrphanUnitBreaks(block.price)}
                  </span>
                </div>
                {block.rest && (
                  <p className="mt-0.5 pl-3.5 text-[12.5px] text-slate-600">
                    {renderInline(block.rest)}
                  </p>
                )}
              </div>
            );
          }
          case "specs":
            return (
              <div key={idx} className="flex flex-wrap gap-1.5 pl-3.5 py-0.5">
                {block.chips.map((chip, cIdx) => (
                  <span
                    key={cIdx}
                    className="inline-flex items-baseline gap-1 rounded-lg border border-slate-200/80 bg-slate-50 px-2 py-0.5 text-[12px] leading-snug text-slate-700"
                  >
                    {chip.label && (
                      <span className="font-semibold text-slate-800">{chip.label}:</span>
                    )}
                    <span>{preventOrphanUnitBreaks(chip.value)}</span>
                  </span>
                ))}
              </div>
            );
          case "bullet":
            if (block.nested) {
              return (
                <div key={idx} className="flex items-start gap-2 pl-4 text-[13px] text-slate-600">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-slate-400" />
                  <span className="min-w-0 flex-1">{renderWithLeadingLabel(block.content)}</span>
                </div>
              );
            }
            return (
              <div
                key={idx}
                className={`flex items-start gap-2 ${
                  block.isTopItemStart ? "mt-2.5 border-t border-slate-100 pt-2.5" : ""
                }`}
              >
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary-500" />
                <span className="min-w-0 flex-1">{renderWithLeadingLabel(block.content)}</span>
              </div>
            );
          case "ordered":
            return (
              <div
                key={idx}
                className={`flex items-start gap-2 ${block.nested ? "pl-4 text-[13px] text-slate-600" : ""}`}
              >
                <span className="shrink-0 font-semibold text-primary-600">{block.marker}</span>
                <span className="min-w-0 flex-1">{renderWithLeadingLabel(block.content)}</span>
              </div>
            );
          case "subdetail":
            return (
              <p key={idx} className="pl-3.5 text-[13px] leading-relaxed text-slate-600">
                {renderWithLeadingLabel(block.content)}
              </p>
            );
          case "paragraph":
            return <p key={idx}>{renderWithLeadingLabel(block.content)}</p>;
        }
      })}
    </div>
  );
}
