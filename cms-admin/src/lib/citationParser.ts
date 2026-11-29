import type {
  PublicationItem,
  PublicationVenueType,
} from "../types/portfolio"

export type CitationFormat = "auto" | "bibtex" | "apa"

export interface ParsedCitation {
  sourceFormat: "bibtex" | "apa"
  rawKey?: string
  title: string
  authors: string
  proceedings: string | null
  published: string | null
  venueType: PublicationVenueType | null
  dwlink: string | null
  warnings: string[]
}

export type MergeAction = "create" | "fill-missing" | "overwrite-bib" | "skip"

export interface PlannedImportItem {
  tempId: string
  parsed: ParsedCitation
  matchedExisting: PublicationItem | null
  matchReason: "doi" | "exact-title" | "similar-title" | null
  matchScore: number
  action: MergeAction
  fillFields: string[]
  overwriteFields: string[]
  venueTypeOverride: PublicationVenueType | null
}

const MONTH_MAP: Record<string, string> = {
  jan: "1",
  january: "1",
  feb: "2",
  february: "2",
  mar: "3",
  march: "3",
  apr: "4",
  april: "4",
  may: "5",
  jun: "6",
  june: "6",
  jul: "7",
  july: "7",
  aug: "8",
  august: "8",
  sep: "9",
  sept: "9",
  september: "9",
  oct: "10",
  october: "10",
  nov: "11",
  november: "11",
  dec: "12",
  december: "12",
}

function cleanLatexText(input: string): string {
  return input
    .replace(/\\&/g, "&")
    .replace(/\\_/g, "_")
    .replace(/\\%/g, "%")
    .replace(/---/g, "—")
    .replace(/--/g, "-")
    .replace(/\\['"`^~=.uvHcdbtr]\{?([a-zA-Z])\}?/g, "$1")
    .replace(/[{}]/g, "")
    .replace(/\s+/g, " ")
    .trim()
}

function normalizeMonth(monthRaw?: string): string | null {
  if (!monthRaw) return null
  const cleaned = cleanLatexText(monthRaw).toLowerCase().replace(/\./g, "")
  if (/^\d{1,2}$/.test(cleaned)) return String(Number(cleaned))
  return MONTH_MAP[cleaned] || null
}

function buildPublishedDate(
  year?: string,
  month?: string,
  day?: string
): string | null {
  const y = year ? cleanLatexText(year).match(/\d{4}/)?.[0] : null
  if (!y) return null
  const m = normalizeMonth(month)
  const d = day ? cleanLatexText(day).match(/\d{1,2}/)?.[0] : null
  if (m && d) return `${y}/${m}/${Number(d)}`
  if (m) return `${y}/${m}`
  return y
}

function inferVenueType(
  entryType: string | null,
  title: string,
  venue: string | null,
  rawVenueContext = ""
): PublicationVenueType | null {
  const combined = `${title} ${venue || ""} ${rawVenueContext}`.toLowerCase()

  if (
    /\b(demo|demos|demonstration|demonstrations|vr village|art gallery|emerging technologies|exhibition|showcase)\b/i.test(
      combined
    )
  ) {
    return "Demo"
  }

  if (
    /\b(poster|posters|extended abstracts?|adjunct|work[- ]in[- ]progress|wip)\b/i.test(
      combined
    )
  ) {
    return "Conference (Poster)"
  }

  if (entryType) {
    const t = entryType.toLowerCase()
    if (t === "article") return "Journal"
    if (t === "inproceedings" || t === "conference" || t === "proceedings") {
      return "Conference (Oral)"
    }
  }

  if (
    /\b(proceedings|conference|symposium|workshop|siggraph|vrst|uist|chi|ieee vr|ismar|whc|3dui|eurographics|pacific graphics|iccv|cvpr)\b/i.test(
      combined
    ) ||
    /^\s*in\s+/i.test(rawVenueContext)
  ) {
    return "Conference (Oral)"
  }

  if (
    /,\s*\d+\s*\(\d+\)/.test(rawVenueContext) ||
    /\b(journal|transactions|letters|magazine|computer graphics and applications|cg&a|tvcg|tog)\b/i.test(
      combined
    )
  ) {
    return "Journal"
  }

  return null
}

function formatSingleBibAuthor(raw: string): string {
  const cleaned = cleanLatexText(raw)
  if (!cleaned) return ""
  if (cleaned.includes(",")) {
    const parts = cleaned.split(",").map(p => p.trim()).filter(Boolean)
    if (parts.length >= 2) {
      return `${parts.slice(1).join(" ")} ${parts[0]}`.replace(/\s+/g, " ").trim()
    }
  }
  return cleaned
}

function normalizeBibAuthors(raw: string): string {
  const parts = raw
    .split(/\s+and\s+/i)
    .map(formatSingleBibAuthor)
    .filter(Boolean)
  return parts.join(", ")
}

function parseBibTeXEntries(text: string): Array<{
  entryType: string
  citationKey: string
  fields: Record<string, string>
}> {
  const entries: Array<{
    entryType: string
    citationKey: string
    fields: Record<string, string>
  }> = []

  const len = text.length
  let i = 0

  while (i < len) {
    const atIdx = text.indexOf("@", i)
    if (atIdx === -1) break

    let cursor = atIdx + 1
    while (cursor < len && /\s/.test(text[cursor])) cursor++

    const typeStart = cursor
    while (cursor < len && /[a-zA-Z]/.test(text[cursor])) cursor++
    const entryType = text.slice(typeStart, cursor).toLowerCase()

    while (cursor < len && /\s/.test(text[cursor])) cursor++
    if (!entryType || (text[cursor] !== "{" && text[cursor] !== "(")) {
      i = atIdx + 1
      continue
    }

    const openChar = text[cursor]
    const closeChar = openChar === "{" ? "}" : ")"
    cursor++

    // Find matching closing delimiter for the entry
    let depth = 1
    const bodyStart = cursor
    let inQuotes = false
    while (cursor < len && depth > 0) {
      const ch = text[cursor]
      if (ch === '"' && text[cursor - 1] !== "\\") {
        inQuotes = !inQuotes
      } else if (!inQuotes) {
        if (ch === openChar) depth++
        else if (ch === closeChar) depth--
      }
      cursor++
    }

    const body = text.slice(bodyStart, cursor - 1)
    i = cursor

    if (entryType === "comment" || entryType === "preamble" || entryType === "string") {
      continue
    }

    const firstComma = body.indexOf(",")
    if (firstComma === -1) continue

    const citationKey = body.slice(0, firstComma).trim()
    const fieldsStr = body.slice(firstComma + 1)
    const fields: Record<string, string> = {}

    let fIdx = 0
    const fLen = fieldsStr.length

    while (fIdx < fLen) {
      while (fIdx < fLen && /[\s,]/.test(fieldsStr[fIdx])) fIdx++
      if (fIdx >= fLen) break

      const keyStart = fIdx
      while (fIdx < fLen && /[a-zA-Z0-9_-]/.test(fieldsStr[fIdx])) fIdx++
      const fieldName = fieldsStr.slice(keyStart, fIdx).toLowerCase()

      while (fIdx < fLen && /\s/.test(fieldsStr[fIdx])) fIdx++
      if (!fieldName || fieldsStr[fIdx] !== "=") {
        // Advance past malformed token
        while (fIdx < fLen && fieldsStr[fIdx] !== ",") fIdx++
        continue
      }
      fIdx++ // skip '='
      while (fIdx < fLen && /\s/.test(fieldsStr[fIdx])) fIdx++

      let value = ""
      if (fieldsStr[fIdx] === "{") {
        fIdx++
        const valStart = fIdx
        let bDepth = 1
        while (fIdx < fLen && bDepth > 0) {
          if (fieldsStr[fIdx] === "{" && fieldsStr[fIdx - 1] !== "\\") bDepth++
          else if (fieldsStr[fIdx] === "}" && fieldsStr[fIdx - 1] !== "\\") bDepth--
          fIdx++
        }
        value = fieldsStr.slice(valStart, fIdx - 1)
      } else if (fieldsStr[fIdx] === '"') {
        fIdx++
        const valStart = fIdx
        while (fIdx < fLen) {
          if (fieldsStr[fIdx] === '"' && fieldsStr[fIdx - 1] !== "\\") {
            fIdx++
            break
          }
          fIdx++
        }
        value = fieldsStr.slice(valStart, fIdx - 1)
      } else {
        const valStart = fIdx
        while (fIdx < fLen && fieldsStr[fIdx] !== ",") fIdx++
        value = fieldsStr.slice(valStart, fIdx).trim()
      }

      if (fieldName) {
        fields[fieldName] = value.trim()
      }
    }

    entries.push({ entryType, citationKey, fields })
  }

  return entries
}

export function parseBibTeX(input: string): ParsedCitation[] {
  const rawEntries = parseBibTeXEntries(input)
  return rawEntries
    .map(entry => {
      const f = entry.fields
      const warnings: string[] = []
      const title = f.title ? cleanLatexText(f.title) : ""
      const authors = f.author ? normalizeBibAuthors(f.author) : ""
      const proceedingsRaw = f.booktitle || f.journal || f.series || f.publisher || ""
      const proceedings = proceedingsRaw ? cleanLatexText(proceedingsRaw) : null
      const published = buildPublishedDate(f.year, f.month, f.day)

      let dwlink: string | null = null
      if (f.doi) {
        const cleanDoi = cleanLatexText(f.doi).replace(
          /^https?:\/\/(dx\.)?doi\.org\//i,
          ""
        )
        dwlink = cleanDoi ? `https://doi.org/${cleanDoi}` : null
      } else if (f.url) {
        dwlink = cleanLatexText(f.url) || null
      }

      const venueType = inferVenueType(entry.entryType, title, proceedings)

      if (!title) warnings.push("缺少標題 (title)")
      if (!authors) warnings.push("缺少作者 (author)")

      return {
        sourceFormat: "bibtex" as const,
        rawKey: entry.citationKey,
        title,
        authors,
        proceedings,
        published,
        venueType,
        dwlink,
        warnings,
      }
    })
    .filter(item => item.title || item.authors)
}

function buildOwnerInitialPattern(ownerFullname?: string): RegExp | null {
  if (!ownerFullname) return null
  const parts = ownerFullname.trim().split(/\s+/).filter(Boolean)
  if (parts.length < 2) return null
  const last = parts[parts.length - 1]
  const firstTokens = parts
    .slice(0, -1)
    .join(" ")
    .split(/[\s-]+/)
    .filter(Boolean)
  const initials = firstTokens.map(t => t[0]).join("[\\.\\s-]*")
  const escapedLast = last.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  // Matches "Y. S. Chen", "Y.-S. Chen", "Y. Chen"
  return new RegExp(
    `^(${initials}\\.?|${firstTokens[0][0]}\\.?)\\s+${escapedLast}$`,
    "i"
  )
}

function parseApaAuthors(rawAuthors: string, ownerFullname?: string): {
  authors: string
  hasAbbreviated: boolean
} {
  const cleaned = rawAuthors
    .replace(/\.\.\./g, ",")
    .replace(/,\s*&\s*/g, ", ")
    .replace(/\s+&\s+/g, ", ")
    .replace(/,\s+and\s+/gi, ", ")
    .replace(/\s+and\s+/gi, ", ")
    .trim()
    .replace(/\.$/, "")

  // APA style: "Last, F. M., Last2, F. M." -> pair chunks where odd chunks are initials
  const segments = cleaned
    .split(",")
    .map(s => s.trim())
    .filter(Boolean)

  const ownerPattern = buildOwnerInitialPattern(ownerFullname)
  const names: string[] = []
  let hasAbbreviated = false

  let i = 0
  while (i < segments.length) {
    const cur = segments[i]
    const next = segments[i + 1]
    // Detect "Last, F. M." pattern where next segment looks like initials (e.g., "Y. S." or "Y.-S." or "P. H.")
    if (
      next &&
      /^(?:[A-Z]\.?(?:[-\s]+[A-Z]\.?)*)$/.test(next.replace(/\s+/g, " "))
    ) {
      let combined = `${next} ${cur}`.replace(/\s+/g, " ").trim()
      if (ownerPattern && ownerFullname && ownerPattern.test(combined)) {
        combined = ownerFullname.trim()
      } else {
        hasAbbreviated = true
      }
      names.push(combined)
      i += 2
    } else {
      if (ownerPattern && ownerFullname && ownerPattern.test(cur)) {
        names.push(ownerFullname.trim())
      } else {
        if (/^[A-Z]\.\s/.test(cur)) hasAbbreviated = true
        names.push(cur)
      }
      i += 1
    }
  }

  return {
    authors: names.join(", "),
    hasAbbreviated,
  }
}

function parseSingleApa(line: string, ownerFullname?: string): ParsedCitation | null {
  const text = line.replace(/\s+/g, " ").trim()
  if (!text) return null

  const warnings: string[] = []
  let working = text
  let dwlink: string | null = null

  // Extract trailing URL or DOI
  const urlMatch = working.match(/(https?:\/\/\S+|doi:\s*\S+)\s*$/i)
  if (urlMatch) {
    const rawLink = urlMatch[1].replace(/[.)]+$/, "")
    dwlink = /^doi:/i.test(rawLink)
      ? `https://doi.org/${rawLink.replace(/^doi:\s*/i, "")}`
      : rawLink
    working = working.slice(0, urlMatch.index).trim()
  }

  // Match "(2020)", "(2018, November)", "(2018, November 28)"
  const yearRegex = /\(\s*(\d{4})(?:[a-z])?(?:,\s*([A-Za-z]+)(?:\s+(\d{1,2}))?)?\s*\)\.?/
  const yearMatch = working.match(yearRegex)

  if (!yearMatch || yearMatch.index === undefined) {
    return null
  }

  const authorsRaw = working.slice(0, yearMatch.index).trim()
  const { authors, hasAbbreviated } = parseApaAuthors(authorsRaw, ownerFullname)
  const published = buildPublishedDate(yearMatch[1], yearMatch[2], yearMatch[3])

  const afterYear = working
    .slice(yearMatch.index + yearMatch[0].length)
    .trim()

  // Split title and venue at sentence end (. ? !)
  let title = afterYear
  let venueRaw = ""
  const splitMatch = afterYear.match(/^(.+?[.?!])(?:\s+|$)(.*)$/)
  if (splitMatch) {
    title = splitMatch[1].replace(/\.$/, "").trim()
    venueRaw = splitMatch[2].trim()
  }

  const venueType = inferVenueType(null, title, venueRaw, venueRaw)

  let proceedings: string | null = null
  if (venueRaw) {
    const cleanedVenue = venueRaw
      .replace(/^In\s+/i, "")
      .replace(/\s*\(pp?\.\s*[\d–-]+\)\.?/gi, "")
      .replace(/,\s*\d+\s*\(\d+\)\s*,\s*[\d–-]+\.?$/i, "")
      .replace(/,\s*pp?\.\s*[\d–-]+\.?$/i, "")
      .replace(/\.\s*(ACM|IEEE|Springer|Elsevier)\.?\s*$/i, "")
      .replace(/\.$/, "")
      .trim()
    proceedings = cleanedVenue || null
  }

  if (hasAbbreviated) {
    warnings.push("APA 來源的共同作者為縮寫格式，建議儲存前確認是否補齊全名")
  }
  if (!proceedings) {
    warnings.push("未能自動辨識會議／期刊名稱，請手動補填")
  }

  return {
    sourceFormat: "apa",
    title,
    authors,
    proceedings,
    published,
    venueType,
    dwlink,
    warnings,
  }
}

export function parseAPA(
  input: string,
  ownerFullname?: string
): ParsedCitation[] {
  const blocks = input
    .split(/\n+/)
    .map(b => b.trim())
    .filter(Boolean)

  const results: ParsedCitation[] = []
  for (const block of blocks) {
    const parsed = parseSingleApa(block, ownerFullname)
    if (parsed && (parsed.title || parsed.authors)) {
      results.push(parsed)
    }
  }
  return results
}

export function parseCitations(
  input: string,
  format: CitationFormat = "auto",
  ownerFullname?: string
): ParsedCitation[] {
  const trimmed = input.trim()
  if (!trimmed) return []

  if (format === "bibtex") return parseBibTeX(trimmed)
  if (format === "apa") return parseAPA(trimmed, ownerFullname)

  // Auto-detect
  if (/@[a-zA-Z]+\s*[{(]/.test(trimmed)) {
    return parseBibTeX(trimmed)
  }
  return parseAPA(trimmed, ownerFullname)
}

export function normalizeTitleForMatch(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, " ")
    .trim()
}

export function extractDoi(link: string | null | undefined): string | null {
  if (!link) return null
  const match = link.match(/10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+/)
  return match ? match[0].toLowerCase().replace(/[.)]+$/, "") : null
}

function titleTokenSimilarity(a: string, b: string): number {
  const tokensA = new Set(a.split(" ").filter(t => t.length > 1))
  const tokensB = new Set(b.split(" ").filter(t => t.length > 1))
  if (tokensA.size === 0 || tokensB.size === 0) return 0
  let common = 0
  for (const t of tokensA) {
    if (tokensB.has(t)) common++
  }
  return (2 * common) / (tokensA.size + tokensB.size)
}

function findBestMatch(
  parsed: ParsedCitation,
  existingList: PublicationItem[]
): {
  item: PublicationItem | null
  reason: "doi" | "exact-title" | "similar-title" | null
  score: number
} {
  const parsedDoi = extractDoi(parsed.dwlink)
  if (parsedDoi) {
    const doiHit = existingList.find(ex => extractDoi(ex.dwlink) === parsedDoi)
    if (doiHit) {
      return { item: doiHit, reason: "doi", score: 1 }
    }
  }

  const normParsed = normalizeTitleForMatch(parsed.title)
  if (!normParsed) return { item: null, reason: null, score: 0 }

  for (const ex of existingList) {
    if (normalizeTitleForMatch(ex.title) === normParsed) {
      return { item: ex, reason: "exact-title", score: 1 }
    }
  }

  let bestItem: PublicationItem | null = null
  let bestScore = 0
  for (const ex of existingList) {
    const normEx = normalizeTitleForMatch(ex.title)
    const score = titleTokenSimilarity(normParsed, normEx)
    if (score > bestScore) {
      bestScore = score
      bestItem = ex
    }
  }

  if (bestItem && bestScore >= 0.85) {
    return { item: bestItem, reason: "similar-title", score: bestScore }
  }

  return { item: null, reason: null, score: 0 }
}

function computeMergeDiff(
  parsed: ParsedCitation,
  existing: PublicationItem,
  venueTypeOverride: PublicationVenueType | null
): { fillFields: string[]; overwriteFields: string[] } {
  const fillFields: string[] = []
  const overwriteFields: string[] = []

  const effectiveVenueType = venueTypeOverride ?? parsed.venueType

  if (parsed.title && parsed.title !== existing.title) {
    overwriteFields.push("title")
  }
  if (parsed.authors && parsed.authors !== existing.authors) {
    if (!existing.authors) fillFields.push("authors")
    overwriteFields.push("authors")
  }
  if (parsed.proceedings && parsed.proceedings !== existing.proceedings) {
    if (!existing.proceedings) fillFields.push("proceedings")
    overwriteFields.push("proceedings")
  }
  if (parsed.published && parsed.published !== existing.published) {
    if (!existing.published) fillFields.push("published")
    overwriteFields.push("published")
  }
  if (effectiveVenueType && effectiveVenueType !== existing.venueType) {
    if (!existing.venueType) fillFields.push("venueType")
    overwriteFields.push("venueType")
  }
  if (parsed.dwlink && parsed.dwlink !== existing.dwlink) {
    if (!existing.dwlink) fillFields.push("dwlink")
    overwriteFields.push("dwlink")
  }

  return { fillFields, overwriteFields }
}

export function buildImportPlan(
  parsedList: ParsedCitation[],
  existingList: PublicationItem[]
): PlannedImportItem[] {
  const seenExistingIds = new Set<string>()

  return parsedList.map((parsed, idx) => {
    const match = findBestMatch(parsed, existingList)
    const matchedExisting =
      match.item && !seenExistingIds.has(match.item.id) ? match.item : null

    if (matchedExisting) {
      seenExistingIds.add(matchedExisting.id)
      const diff = computeMergeDiff(parsed, matchedExisting, parsed.venueType)
      return {
        tempId: `imp-${idx}`,
        parsed,
        matchedExisting,
        matchReason: match.reason,
        matchScore: match.score,
        // Safe default: only fill missing fields if there are any; otherwise skip
        action: diff.fillFields.length > 0 ? "fill-missing" : "skip",
        fillFields: diff.fillFields,
        overwriteFields: diff.overwriteFields,
        venueTypeOverride: parsed.venueType,
      }
    }

    return {
      tempId: `imp-${idx}`,
      parsed,
      matchedExisting: null,
      matchReason: null,
      matchScore: 0,
      action: "create",
      fillFields: [],
      overwriteFields: [],
      venueTypeOverride: parsed.venueType,
    }
  })
}

export function recomputeItemDiff(item: PlannedImportItem): PlannedImportItem {
  if (!item.matchedExisting) return item
  const diff = computeMergeDiff(
    item.parsed,
    item.matchedExisting,
    item.venueTypeOverride
  )
  return {
    ...item,
    fillFields: diff.fillFields,
    overwriteFields: diff.overwriteFields,
  }
}

export function computeMergedPublicationPayload(
  planItem: PlannedImportItem
): Omit<PublicationItem, "id"> | null {
  const { parsed, matchedExisting, action, venueTypeOverride } = planItem
  const venueType = venueTypeOverride ?? parsed.venueType

  if (action === "skip") return null

  if (!matchedExisting || action === "create") {
    return {
      order: 0, // caller assigns final order
      title: parsed.title,
      authors: parsed.authors,
      proceedings: parsed.proceedings,
      published: parsed.published,
      venueType,
      selection: false,
      award: null,
      dwlink: parsed.dwlink,
      videolink: null,
    }
  }

  if (action === "fill-missing") {
    return {
      order: matchedExisting.order,
      title: matchedExisting.title || parsed.title,
      authors: matchedExisting.authors || parsed.authors,
      proceedings: matchedExisting.proceedings || parsed.proceedings,
      published: matchedExisting.published || parsed.published,
      venueType: matchedExisting.venueType || venueType,
      selection: matchedExisting.selection,
      award: matchedExisting.award,
      dwlink: matchedExisting.dwlink || parsed.dwlink,
      videolink: matchedExisting.videolink,
    }
  }

  // overwrite-bib: updates bibliographic fields while preserving manual curation (selection, award, videolink, order)
  return {
    order: matchedExisting.order,
    title: parsed.title || matchedExisting.title,
    authors: parsed.authors || matchedExisting.authors,
    proceedings: parsed.proceedings || matchedExisting.proceedings,
    published: parsed.published || matchedExisting.published,
    venueType: venueType || matchedExisting.venueType,
    selection: matchedExisting.selection,
    award: matchedExisting.award,
    dwlink: parsed.dwlink || matchedExisting.dwlink,
    videolink: matchedExisting.videolink,
  }
}
