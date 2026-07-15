export function parsePageRange(input: string, pageCount: number) {
  const pages = parsePageRangeSyntax(input);
  if (pages.some((page) => page > pageCount)) throw new Error(`Page number cannot exceed total pages ${pageCount}`);
  return pages;
}

export function parsePageRangeSyntax(input: string) {
  const normalized = input.replace(/\s+/g, "");
  if (!normalized) throw new Error("Page range cannot be empty");

  const pages: number[] = [];
  for (const part of normalized.split(",")) {
    if (!part) throw new Error("Invalid page range format");
    if (part.includes("-")) {
      const [startRaw, endRaw] = part.split("-");
      const start = Number(startRaw);
      const end = Number(endRaw);
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < start) {
        throw new Error("Invalid page range format");
      }
      for (let page = start; page <= end; page += 1) pages.push(page);
    } else {
      const page = Number(part);
      if (!Number.isInteger(page) || page < 1) throw new Error("Invalid page range format");
      pages.push(page);
    }
  }

  const unique = Array.from(new Set(pages));
  if (unique.length !== pages.length) throw new Error("Page numbers cannot repeat");
  return unique;
}

export function getRemainingPages(pageCount: number, pagesToRemove: number[]) {
  const removeSet = new Set(pagesToRemove);
  const remaining = Array.from({ length: pageCount }, (_, index) => index + 1).filter((page) => !removeSet.has(page));
  if (!remaining.length) throw new Error("PDF_DELETE_ALL_PAGES");
  return remaining;
}

export function formatPageRange(pages: number[]) {
  if (!pages.length) throw new Error("PDF_PAGE_RANGE_EMPTY");
  const groups: string[] = [];
  let start = pages[0];
  let previous = pages[0];
  for (const page of pages.slice(1)) {
    if (page === previous + 1) {
      previous = page;
      continue;
    }
    groups.push(start === previous ? String(start) : `${start}-${previous}`);
    start = page;
    previous = page;
  }
  groups.push(start === previous ? String(start) : `${start}-${previous}`);
  return groups.join(",");
}
