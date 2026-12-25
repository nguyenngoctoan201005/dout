export interface AiSpecChip {
  label?: string;
  value: string;
}

export type AiInlineToken =
  | { type: "text"; text: string }
  | { type: "bold"; text: string }
  | { type: "italic"; text: string }
  | { type: "boldItalic"; text: string }
  | { type: "label"; text: string }
  | { type: "code"; text: string };

export interface AiQuoteLine {
  kind: "heading" | "bullet" | "text";
  content: string;
}

export type AiBlock =
  | { type: "spacer" }
  | { type: "divider" }
  | { type: "quoteGroup"; lines: AiQuoteLine[] }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "heading"; content: string }
  | {
      type: "productHeader";
      title: string;
      price: string;
      rest: string;
      isTopItemStart: boolean;
    }
  | { type: "specs"; chips: AiSpecChip[] }
  | { type: "bullet"; content: string; nested: boolean; isTopItemStart: boolean }
  | { type: "ordered"; marker: string; content: string; nested: boolean }
  | { type: "subdetail"; content: string }
  | { type: "paragraph"; content: string };

const KNOWN_LABEL_NAMES =
  "CPU|GPU|RAM|SSD|Màn(?:\\s*hình)?|Cấu\\s*hình(?:\\s*chính)?|Trọng\\s*lượng|Pin|Lý\\s*do|Phù\\s*hợp|Ưu\\s*điểm|Nhược\\s*điểm|Lưu\\s*ý|Giá(?:\\s*bán)?|Tình\\s*trạng|Khuyến\\s*mãi|Ưu\\s*đãi|Bảo\\s*hành|Khuyên\\s*chọn|Tóm\\s*tắt(?:\\s*đánh\\s*giá\\s*khách\\s*hàng)?|Specs?|Reason|Pros?|Cons?";

const SUB_DETAIL_LABEL_RE = new RegExp(
  `^(?:\\*{1,3})?(?:${KNOWN_LABEL_NAMES})(?:\\*{1,3})?\\s*:(?:\\*{1,3})?`,
  "i"
);

const LEADING_DETAIL_LABEL_RE = new RegExp(
  `^(\\*{0,3}(?:Lý\\s*do|Phù\\s*hợp|Cấu\\s*hình(?:\\s*chính)?|Ưu\\s*điểm|Nhược\\s*điểm|Lưu\\s*ý|Khuyên\\s*chọn|Tóm\\s*tắt(?:\\s*đánh\\s*giá\\s*khách\\s*hàng)?|Giá(?:\\s*bán)?|Tình\\s*trạng|Khuyến\\s*mãi|Ưu\\s*đãi|Bảo\\s*hành|Reason|Pros?|Cons?)\\*{0,3}\\s*:\\*{0,3})\\s*(.*)$`,
  "i"
);

const SPEC_KEY_GLOBAL_RE =
  /(?:^|[|,])\s*(?:\*{0,3})?(?:CPU|GPU|RAM|SSD|Màn(?:\s*hình)?|Trọng\s*lượng|Pin)(?:\*{0,3})?\s*:/gi;

const PRODUCT_HEADER_RE =
  /^(.+?)\s*[–—-]\s*(\d{1,3}(?:\.\d{3})+\s*(?:VND|VNĐ|đ|₫))(.*)$/i;

export function normalizeAiText(raw: string): string {
  return raw
    // Replace non-breaking hyphen with standard hyphen
    .replace(/\u2011/g, "-")
    // Convert narrow/non-breaking spaces inside grouped numbers (e.g. 9 990 000 -> 9.990.000)
    .replace(/(\d)[\u00a0\u202f](?=\d{3}\b)/g, "$1.")
    // Normalize plain spaces in VND prices like "9 990 000 VND" or "**15 000 000 đ**"
    .replace(/\b(\d{1,3}(?: \d{3})+)(?=[\u00a0\u202f ]?(?:VND|VNĐ|đ|₫)(?![A-Za-zÀ-ỹ]))/gi, (m) =>
      m.replace(/ /g, ".")
    )
    // Normalize remaining non-breaking spaces to normal spaces
    .replace(/[\u00a0\u202f]/g, " ")
    // Pull trailing currency/percent symbols inside bold/italic markers when split like "**15.000.000** đ" or "**10** %"
    .replace(/(\d)(\*{1,3})[ ]+(đ|₫)(?![A-Za-zÀ-ỹ])/gi, "$1$3$2")
    .replace(/(\d)(\*{1,3})[ ]+%/g, "$1%$2")
    // Remove stray space before % (e.g. "10 %" -> "10%") and before đ/₫ (e.g. "**15.000.000 đ**" -> "**15.000.000đ**")
    .replace(/(\d)[ ]+%/g, "$1%")
    .replace(/(\d)[ ]+(đ|₫)(?![A-Za-zÀ-ỹ])/gi, "$1$2")
    // Remove stray spaces before colons, commas, semicolons, exclamation/question marks, and single periods
    .replace(/([A-Za-zÀ-ỹ0-9)*`])[ ]+([:,;!?])/g, "$1$2")
    .replace(/([A-Za-zÀ-ỹ0-9)*`])[ ]+\.(?!\.)/g, "$1.")
    // Ensure a single space after colon when followed by text/digits (skip URLs like http:// and times like 8:00)
    .replace(/([A-Za-zÀ-ỹ*])[ ]*:[ ]*(?=[A-Za-zÀ-ỹ0-9])/g, "$1: ");
}

const NON_BREAKING_UNIT_RE =
  /(\d)[ ]+(VND|VNĐ|đồng|dong|triệu|trieu|tr|củ|cu|GB|TB|MB|Hz|GHz|MHz|Wh|W|kg|g|inch|in|mm|cm|tháng|thang|ngày|ngay|năm|nam|phút|phut|giờ|gio|sao|nhân|nhan|luồng|luong|chiếc|chiec|máy|may|lượt|luot|sRGB|nits)(?![A-Za-zÀ-ỹ0-9])/gi;

const CHAINED_SPEC_UNIT_RE = /(\b(?:GB|TB))[ ]+(RAM|SSD|NVMe)\b/gi;

const MODEL_NUMBER_PAIR_RE =
  /\b(Core|Ultra|Ryzen|RTX|GTX|RX|Apple|Gen|Windows|USB|HDMI|DDR|LPDDR|Wi-Fi)[ ]+(i[3579]|M[1-4]|4\d{3}|3\d{3}|2\d{3}|1\d{3}|[0-9]{1,2}[A-Za-z]?)\b/gi;

const HOTLINE_PAIR_RE = /\b(1[89]00)[ ]+(\d{4})\b/g;

/**
 * Replaces breakable spaces between numbers/operators/models and their units with
 * non-breaking spaces (\u00a0) so narrow chat bubbles never orphan "đ", "VND", "GB",
 * "tháng", "kg", etc. onto the next line.
 */
export function preventOrphanUnitBreaks(text: string): string {
  if (!text) return "";
  return text
    .replace(/(\d)[ ]+(đ|₫)(?![A-Za-zÀ-ỹ])/gi, "$1$2")
    .replace(/(\d)[ ]+%/g, "$1%")
    .replace(NON_BREAKING_UNIT_RE, "$1\u00a0$2")
    .replace(CHAINED_SPEC_UNIT_RE, "$1\u00a0$2")
    .replace(/([≥≤><~])[ ]+(?=\d)/g, "$1\u00a0")
    .replace(HOTLINE_PAIR_RE, "$1\u00a0$2")
    .replace(MODEL_NUMBER_PAIR_RE, "$1\u00a0$2");
}

function stripAllAsterisks(s: string): string {
  return s.replace(/\*/g, "").trim();
}

export function parseSpecChips(line: string): AiSpecChip[] | null {
  // Pattern A: "Cấu hình chính: Intel Core i7 / NVIDIA GeForce RTX 4060 / 32 GB RAM / 1 TB SSD"
  const slashSummary = line.match(
    /^(?:\*{0,3})?(?:Cấu\s*hình(?:\s*chính)?|Thông\s*số(?:\s*chính)?)(?:\*{0,3})?\s*:\s*(.+)$/i
  );
  if (slashSummary && slashSummary[1].includes("/")) {
    const slashParts = slashSummary[1]
      .split(/\s*\/\s*/)
      .map((p) => stripAllAsterisks(p).replace(/[.;]+$/, "").trim())
      .filter(Boolean);
    if (slashParts.length >= 3) {
      return slashParts.map((value) => ({ value }));
    }
  }

  const matches = line.match(SPEC_KEY_GLOBAL_RE);
  const hasColonSpecs = Boolean(matches && matches.length >= 2);
  // Pattern B: bare hardware specs without colons, e.g. "CPU i3-1315U, GPU Intel UHD, 8 GB RAM, 512 GB SSD, màn 15.6\" FHD"
  const bareHardwareHints =
    (line.match(/\b(?:CPU|GPU|RAM|SSD|RTX|GTX|NVMe)\b/gi) || []).length >= 3 &&
    /^(?:\*{0,3})?(?:CPU|GPU|Intel|AMD|Apple|\d+\s*GB)\b/i.test(line.trim());

  if (!hasColonSpecs && !bareHardwareHints) return null;

  const baseParts = line.includes("|") ? line.split(/\s*\|\s*/) : [line];
  const expandedParts: string[] = [];
  for (const part of baseParts) {
    const subParts = hasColonSpecs
      ? part.split(
          /,\s*(?=(?:\*{0,3})?(?:CPU|GPU|RAM|SSD|Màn(?:\s*hình)?|Trọng\s*lượng|Pin)(?:\*{0,3})?(?:\s*:|\s+\d|\s+[A-Z]))/i
        )
      : part.split(/,\s*/);
    expandedParts.push(...subParts);
  }

  const chips: AiSpecChip[] = [];
  for (const part of expandedParts) {
    const cleaned = part.trim().replace(/[.;]+$/, "");
    if (!cleaned) continue;
    const kv = cleaned.match(/^(\*{0,3}[^:]{1,24}\*{0,3}):\s*(.+)$/);
    if (kv) {
      const label = stripAllAsterisks(kv[1]);
      const value = stripAllAsterisks(kv[2]);
      if (label && value) {
        chips.push({ label, value });
      }
      continue;
    }
    const bareCpuGpu = cleaned.match(/^(?:\*{0,3})?(CPU|GPU)(?:\*{0,3})?\s+(.+)$/i);
    if (bareCpuGpu) {
      chips.push({ label: bareCpuGpu[1].toUpperCase(), value: stripAllAsterisks(bareCpuGpu[2]) });
      continue;
    }
    const bareScreen = cleaned.match(/^(?:\*{0,3})?(màn(?:\s*hình)?)(?:\*{0,3})?\s+(.+)$/i);
    if (bareScreen) {
      chips.push({ label: "Màn hình", value: stripAllAsterisks(bareScreen[2]) });
      continue;
    }
    const bareWeight = cleaned.match(/^(?:\*{0,3})?(trọng\s*lượng)(?:\*{0,3})?\s+(.+)$/i);
    if (bareWeight) {
      chips.push({ label: "Trọng lượng", value: stripAllAsterisks(bareWeight[2]) });
      continue;
    }
    chips.push({ value: stripAllAsterisks(cleaned) });
  }
  return chips.length >= 2 ? chips : null;
}

export function extractLeadingLabel(text: string): { label: string; rest: string } | null {
  const m = text.match(LEADING_DETAIL_LABEL_RE);
  if (!m) return null;
  const cleanLabel = stripAllAsterisks(m[1]).replace(/\s*:\s*$/, "") + ":";
  return { label: cleanLabel, rest: m[2].trim() };
}

export function parseAiInline(text: string): AiInlineToken[] {
  const tokens: AiInlineToken[] = [];
  const pattern = /(\*\*\*[^*\n]+?\*\*\*|\*\*[^*\n]+?\*\*|`[^`\n]+?`|\*(?!\s)[^*\n]+?(?<!\s)\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    const start = match.index;
    const tok = match[0];

    // Skip single-asterisk inside math/dimensions like 1920*1080
    if (tok.startsWith("*") && !tok.startsWith("**")) {
      const prevChar = start > 0 ? text[start - 1] : "";
      const nextChar = start + tok.length < text.length ? text[start + tok.length] : "";
      if (/\w/.test(prevChar) && /\w/.test(nextChar)) {
        continue;
      }
    }

    if (start > lastIndex) {
      tokens.push({ type: "text", text: text.slice(lastIndex, start) });
    }

    if (tok.startsWith("***") && tok.endsWith("***") && tok.length > 6) {
      tokens.push({ type: "boldItalic", text: tok.slice(3, -3) });
    } else if (tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
      tokens.push({ type: "bold", text: tok.slice(2, -2) });
    } else if (tok.startsWith("`") && tok.endsWith("`") && tok.length > 2) {
      tokens.push({ type: "code", text: tok.slice(1, -1) });
    } else if (tok.startsWith("*") && tok.endsWith("*") && tok.length > 2) {
      const inner = tok.slice(1, -1);
      if (inner.endsWith(":")) {
        tokens.push({ type: "label", text: inner });
      } else {
        tokens.push({ type: "italic", text: inner });
      }
    } else {
      tokens.push({ type: "text", text: tok });
    }

    lastIndex = start + tok.length;
  }

  if (lastIndex < text.length) {
    tokens.push({ type: "text", text: text.slice(lastIndex) });
  }

  return tokens;
}

function classifyQuoteLine(rawContent: string, isFirstInGroup: boolean): AiQuoteLine {
  const trimmed = rawContent.trim();
  if (/^[-*•]\s+/.test(trimmed)) {
    return { kind: "bullet", content: trimmed.replace(/^[-*•]\s+/, "") };
  }
  if (/^#{1,4}\s+/.test(trimmed)) {
    return { kind: "heading", content: stripAllAsterisks(trimmed.replace(/^#{1,4}\s+/, "")) };
  }
  if (
    isFirstInGroup &&
    (trimmed.length <= 36 &&
      (/^\*{1,2}[^*]+\*{1,2}:?$/.test(trimmed) ||
        /^(?:Lưu\s*ý|Ghi\s*chú|Chú\s*ý|Khuyến\s*mãi|Ưu\s*đãi|Note|Tips?):?$/i.test(trimmed)))
  ) {
    return { kind: "heading", content: stripAllAsterisks(trimmed).replace(/:$/, "") };
  }
  return { kind: "text", content: trimmed };
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  return /^\|?(?:\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?$/.test(trimmed) || /^\|(?:\s*:?-{2,}:?\s*\|)+$/.test(trimmed);
}

function splitTableCells(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cell.trim());
}

function isPipeTableRow(line: string, nextLine: string, inTable: boolean): boolean {
  if (!line || line.startsWith(">") || /^[-*•]\s+/.test(line) || /^#{1,4}\s+/.test(line)) {
    return false;
  }
  const pipeCount = (line.match(/\|/g) || []).length;
  if (pipeCount === 0) return false;
  if (line.startsWith("|")) {
    return pipeCount >= 2 || (inTable && pipeCount >= 1);
  }
  if (nextLine && isTableSeparatorLine(nextLine)) {
    return true;
  }
  if (inTable && pipeCount >= 1) {
    return true;
  }
  return false;
}

export function parseAiBlocks(rawText: string): AiBlock[] {
  const normalized = normalizeAiText(rawText);
  const lines = normalized.split(/\r?\n/);
  const blocks: AiBlock[] = [];
  let inBulletItem = false;
  let currentItemHasSubContent = false;
  let prevItemHadSubContent = false;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const indent = rawLine.length - rawLine.trimStart().length;
    const line = rawLine.trim();

    if (!line) {
      let nextLine = "";
      let nextIndent = 0;
      for (let j = i + 1; j < lines.length; j++) {
        const candidate = lines[j].trim();
        if (candidate) {
          nextLine = candidate;
          nextIndent = lines[j].length - lines[j].trimStart().length;
          break;
        }
      }
      // Keep consecutive blockquotes or table rows unified across stray blank lines
      const prev = blocks[blocks.length - 1];
      if (prev?.type === "quoteGroup" && nextLine.startsWith(">")) {
        continue;
      }
      if (prev?.type === "table" && (nextLine.startsWith("|") || isTableSeparatorLine(nextLine))) {
        continue;
      }
      const nextStripped = nextLine.replace(/^[-*•]\s+/, "");
      const nextIsSubItem =
        inBulletItem &&
        (nextIndent >= 2 || SUB_DETAIL_LABEL_RE.test(nextStripped));
      if (!nextIsSubItem && prev && prev.type !== "spacer" && prev.type !== "divider") {
        blocks.push({ type: "spacer" });
      }
      continue;
    }

    if (isTableSeparatorLine(line)) {
      inBulletItem = false;
      continue;
    }

    if (/^[-:\s]+$/.test(line) && line.includes("---")) {
      blocks.push({ type: "divider" });
      inBulletItem = false;
      continue;
    }

    // Parse Markdown pipe tables into structured table blocks instead of raw `|` text
    const prevBlock = blocks[blocks.length - 1];
    const inTable = prevBlock?.type === "table";
    let nextNonEmptyLine = "";
    for (let j = i + 1; j < lines.length; j++) {
      const candidate = lines[j].trim();
      if (candidate) {
        nextNonEmptyLine = candidate;
        break;
      }
    }
    if (isPipeTableRow(line, nextNonEmptyLine, inTable)) {
      inBulletItem = false;
      currentItemHasSubContent = false;
      prevItemHadSubContent = false;
      const cells = splitTableCells(line);
      if (cells.length >= 2) {
        if (inTable && prevBlock.type === "table") {
          const width = prevBlock.headers.length;
          const normalizedRow = Array.from({ length: width }, (_, idx) => cells[idx] ?? "");
          prevBlock.rows.push(normalizedRow);
        } else {
          blocks.push({
            type: "table",
            headers: cells.map((h) => stripAllAsterisks(h)),
            rows: [],
          });
        }
        continue;
      }
    }

    // Group consecutive blockquote lines into a single callout box
    if (line.startsWith(">")) {
      inBulletItem = false;
      currentItemHasSubContent = false;
      prevItemHadSubContent = false;
      const quoteContent = line.replace(/^>\s*/, "").trim();
      if (!quoteContent) continue;

      const prev = blocks[blocks.length - 1];
      if (prev && prev.type === "quoteGroup") {
        prev.lines.push(classifyQuoteLine(quoteContent, false));
      } else {
        blocks.push({
          type: "quoteGroup",
          lines: [classifyQuoteLine(quoteContent, true)],
        });
      }
      continue;
    }

    if (/^#{1,4}\s+/.test(line)) {
      inBulletItem = false;
      currentItemHasSubContent = false;
      prevItemHadSubContent = false;
      blocks.push({ type: "heading", content: line.replace(/^#{1,4}\s+/, "") });
      continue;
    }

    if (/^[-*•]\s+/.test(line)) {
      const content = line.replace(/^[-*•]\s+/, "");
      const nested = indent >= 2 || (inBulletItem && SUB_DETAIL_LABEL_RE.test(content));

      if (!nested) {
        const isTopItemStart = prevItemHadSubContent || currentItemHasSubContent;
        prevItemHadSubContent = currentItemHasSubContent;
        currentItemHasSubContent = false;
        inBulletItem = true;

        const prodMatch = content.match(PRODUCT_HEADER_RE);
        if (prodMatch) {
          const cleanedRest = prodMatch[3]
            .trim()
            .replace(/^\*{1,3}\s*/, "")
            .replace(/^[–—,:;-]\s*/, "")
            .replace(/^\*{1,3}$/, "")
            .trim();
          blocks.push({
            type: "productHeader",
            title: stripAllAsterisks(prodMatch[1]),
            price: prodMatch[2].trim(),
            rest: cleanedRest,
            isTopItemStart,
          });
        } else {
          blocks.push({ type: "bullet", content, nested: false, isTopItemStart });
        }
      } else {
        currentItemHasSubContent = true;
        const chips = parseSpecChips(content);
        if (chips) {
          blocks.push({ type: "specs", chips });
        } else if (SUB_DETAIL_LABEL_RE.test(content)) {
          blocks.push({ type: "subdetail", content });
        } else {
          blocks.push({ type: "bullet", content, nested: true, isTopItemStart: false });
        }
      }
      continue;
    }

    const orderedMatch = line.match(/^(\d+)[.)]\s+(.*)$/);
    if (orderedMatch) {
      const nested = indent >= 2;
      if (!nested) {
        prevItemHadSubContent = currentItemHasSubContent;
        currentItemHasSubContent = false;
        inBulletItem = true;
      } else {
        currentItemHasSubContent = true;
      }
      blocks.push({
        type: "ordered",
        marker: `${orderedMatch[1]}.`,
        content: orderedMatch[2],
        nested,
      });
      continue;
    }

    if (inBulletItem && (indent >= 2 || SUB_DETAIL_LABEL_RE.test(line))) {
      currentItemHasSubContent = true;
      const chips = parseSpecChips(line);
      if (chips) {
        blocks.push({ type: "specs", chips });
      } else {
        blocks.push({ type: "subdetail", content: line });
      }
      continue;
    }

    inBulletItem = false;
    currentItemHasSubContent = false;
    prevItemHadSubContent = false;
    blocks.push({ type: "paragraph", content: line });
  }

  return blocks;
}

function normalizeMatchKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[*`"']/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function matchRecommendedProduct<T extends { productId: number; productTitle: string }>(
  headerTitle: string,
  products?: T[]
): T | undefined {
  if (!headerTitle || !products || products.length === 0) return undefined;
  const target = normalizeMatchKey(headerTitle);
  if (target.length < 4) return undefined;

  for (const item of products) {
    if (normalizeMatchKey(item.productTitle) === target) {
      return item;
    }
  }

  for (const item of products) {
    const candidate = normalizeMatchKey(item.productTitle);
    if (candidate.length >= 6 && (candidate.includes(target) || target.includes(candidate))) {
      return item;
    }
  }

  const targetTokens = target.split(" ").filter((t) => t.length >= 2);
  if (targetTokens.length < 2) return undefined;

  let best: T | undefined;
  let bestScore = 0;
  for (const item of products) {
    const candidateTokens = new Set(normalizeMatchKey(item.productTitle).split(" ").filter((t) => t.length >= 2));
    if (candidateTokens.size === 0) continue;
    let overlap = 0;
    for (const tok of targetTokens) {
      if (candidateTokens.has(tok)) overlap += 1;
    }
    const ratio = overlap / Math.min(targetTokens.length, candidateTokens.size);
    if (overlap >= 2 && ratio >= 0.75 && ratio > bestScore) {
      bestScore = ratio;
      best = item;
    }
  }
  return best;
}

export const MAX_AI_HISTORY_TURNS = 6;
export const MAX_AI_HISTORY_TURN_CHARS = 1800;

export function sanitizeChatHistory<
  T extends { role: "user" | "assistant"; content: string; isError?: boolean }
>(
  messages: T[],
  maxTurns = MAX_AI_HISTORY_TURNS,
  maxCharsPerTurn = MAX_AI_HISTORY_TURN_CHARS
): Array<{ role: "user" | "assistant"; content: string }> {
  return messages
    .filter((m) => !m.isError && typeof m.content === "string" && m.content.trim().length > 0)
    .slice(-maxTurns)
    .map((m) => {
      const trimmed = m.content.trim();
      if (trimmed.length <= maxCharsPerTurn) {
        return { role: m.role, content: trimmed };
      }
      return {
        role: m.role,
        content: `${trimmed.slice(0, Math.max(1, maxCharsPerTurn - 3)).trimEnd()}...`,
      };
    });
}
