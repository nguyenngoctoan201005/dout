"use client";

import React from "react";

function renderInline(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((tok, idx) => {
    if (tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
      return (
        <strong key={idx} className="font-bold text-navy">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith("`") && tok.endsWith("`") && tok.length > 2) {
      return (
        <code key={idx} className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[12px] text-primary-700">
          {tok.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{tok}</React.Fragment>;
  });
}

export function FormattedAiText({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  return (
    <div className="space-y-1.5 leading-relaxed text-sm text-slate-700">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) return <div key={idx} className="h-1" />;
        if (/^\|?[-:\s|]+\|?$/.test(line) && line.includes("---")) return null;

        if (line.startsWith(">")) {
          return (
            <div
              key={idx}
              className="rounded-xl border-l-3 border-primary-400 bg-sky-50/70 px-3 py-1.5 text-xs text-slate-700"
            >
              {renderInline(line.replace(/^>\s*/, ""))}
            </div>
          );
        }

        if (/^[-*•]\s+/.test(line)) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary-500" />
              <span className="flex-1">{renderInline(line.replace(/^[-*•]\s+/, ""))}</span>
            </div>
          );
        }

        if (/^#{1,4}\s+/.test(line)) {
          return (
            <p key={idx} className="font-extrabold text-navy pt-1">
              {renderInline(line.replace(/^#{1,4}\s+/, ""))}
            </p>
          );
        }

        return <p key={idx}>{renderInline(line)}</p>;
      })}
    </div>
  );
}
