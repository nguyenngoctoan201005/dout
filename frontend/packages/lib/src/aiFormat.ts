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
    // Normalize plain spaces in VND prices like "9 990 000 VND" or "14 790 000 đ"
    .replace(/\b(\d{1,3}(?: \d{3})+)(?=[\u00a0\u202f ]?(?:VND|VNĐ|đ|₫)(?:\b|[^\wÀ-ỹ]|$))/gi, (m) =>
      m.replace(/ /g, ".")
    )
    // Normalize remaining non-breaking spaces to normal spaces
    .replace(/[\u00a0\u202f]/g, " ")
    // Remove stray space before % (e.g. "10 %" -> "10%") and before đ (e.g. "15.000.000 đ" -> "15.000.000đ")
    .replace(/(\d)[ ]+%/g, "$1%")
    .replace(/(\d)[ ]+(đ|₫)(?=$|[\s.,;!?)\]])/gi, "$1$2")
    // Remove stray spaces before colons, commas, semicolons (e.g. "RAM : 16 GB" -> "RAM: 16 GB")
    .replace(/([A-Za-zÀ-ỹ0-9)*`])[ ]+([:,;])/g, "$1$2")
    // Ensure a single space after colon when followed by text/digits (skip URLs like http:// and times like 8:00)
    .replace(/([A-Za-zÀ-ỹ*])[ ]*:[ ]*(?=[A-Za-zÀ-ỹ0-9])/g, "$1: ");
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
      // If we are between two blockquote lines (`> ...` blank `> ...`), keep them inside the same quoteGroup
      const prev = blocks[blocks.length - 1];
      if (prev?.type === "quoteGroup" && nextLine.startsWith(">")) {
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

    if (/^\|?[-:\s|]+\|?$/.test(line) && line.includes("---")) {
      if (!line.includes("|")) {
        blocks.push({ type: "divider" });
      }
      inBulletItem = false;
      continue;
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
          blocks.push({
            type: "productHeader",
            title: stripAllAsterisks(prodMatch[1]),
            price: prodMatch[2].trim(),
            rest: prodMatch[3].trim().replace(/^[–—,;-]\s*/, ""),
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
