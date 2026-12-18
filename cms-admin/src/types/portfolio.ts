export interface ProfileData {
  initials: string
  name: string
  fullname: string
  profession: string
  image: string | null
  location: string
  relocation: boolean
  company: string
  for_hire: boolean
  focus: string
  focus_url: string | null
  about: string
  skills: string[]
  tools: string[]
}

export const SOCIAL_PLATFORMS = [
  "behance",
  "dribbble",
  "facebook",
  "github",
  "goodreads",
  "instagram",
  "linkedin",
  "medium",
  "producthunt",
  "twitter",
  "youtube",
  "xing",
] as const

export interface SocialItem {
  id: string
  order: number
  name: string
  url: string | null
}

// ── Experience (Work & Education) ────────────────────────────────────────────

export type ExperienceType = "work" | "education"

export const EXPERIENCE_TYPE_OPTIONS: Array<{
  value: ExperienceType
  label: string
}> = [
  { value: "work", label: "Work（工作／顧問經歷）" },
  { value: "education", label: "Education（學歷）" },
]

export interface ExperienceItem {
  id: string
  order: number
  type: ExperienceType
  organization: string
  department: string | null
  role: string
  startDate: string | null
  endDate: string | null
  url: string | null
  showInTimeline: boolean
  selection: boolean
  highlights: string[]
}

// ── Teaching (Course-level records, auto-grouped by institution) ─────────────

export type TeachingRole = "Lecturer" | "Industry Mentor" | "Guest Lecturer"

export const TEACHING_ROLE_OPTIONS: Array<{
  value: TeachingRole
  label: string
}> = [
  { value: "Lecturer", label: "Lecturer（整學期講師）" },
  { value: "Industry Mentor", label: "Industry Mentor（業師／協同教學）" },
  { value: "Guest Lecturer", label: "Guest Lecturer（客座系列講師）" },
]

export const TEACHING_SEASON_OPTIONS = ["Spring", "Summer", "Fall"] as const
export type TeachingSeason = (typeof TEACHING_SEASON_OPTIONS)[number]

export interface TeachingItem {
  id: string
  order: number
  institution: string
  institutionZh: string | null
  department: string | null
  courseName: string
  role: TeachingRole
  terms: string[]
  url: string | null
  showInTimeline: boolean
  selection: boolean
  notes: string | null
}

function termRank(term: string): number {
  const m = term.trim().match(/^(\d{4})(?:\s+(Spring|Summer|Fall))?$/i)
  if (!m) return 0
  const year = Number(m[1])
  const season = (m[2] || "").toLowerCase()
  const w = season === "fall" ? 3 : season === "summer" ? 2 : season === "spring" ? 1 : 0
  return year * 10 + w
}

export function sortTeachingTermsDesc(terms: string[]): string[] {
  const seen = new Set<string>()
  const deduped: string[] = []
  for (const raw of terms) {
    const clean = raw.trim()
    if (!clean || seen.has(clean.toLowerCase())) continue
    seen.add(clean.toLowerCase())
    deduped.push(clean)
  }
  return deduped.sort((a, b) => termRank(b) - termRank(a))
}

export function formatTeachingTermsSummary(terms: string[]): string {
  const sorted = sortTeachingTermsDesc(terms)
  if (sorted.length === 0) return "尚未填寫學期"
  if (sorted.length === 1) return sorted[0]

  const parsed = sorted
    .map(t => {
      const m = t.match(/^(\d{4})(?:\s+(Spring|Summer|Fall))?$/i)
      if (!m) return null
      return {
        year: Number(m[1]),
        season: m[2]
          ? `${m[2][0].toUpperCase()}${m[2].slice(1).toLowerCase()}`
          : null,
      }
    })
    .filter((v): v is { year: number; season: string | null } => Boolean(v))

  if (parsed.length === 0) return `${sorted.length} 學期`
  const years = parsed.map(p => p.year)
  const minY = Math.min(...years)
  const maxY = Math.max(...years)
  const uniqueSeasons = Array.from(
    new Set(parsed.map(p => p.season).filter(Boolean))
  )

  if (uniqueSeasons.length === 1 && parsed.every(p => p.season === uniqueSeasons[0])) {
    return minY === maxY
      ? `${minY} ${uniqueSeasons[0]}`
      : `${minY}–${maxY} ${uniqueSeasons[0]} (${sorted.length}x)`
  }
  return minY === maxY
    ? `${minY} (${sorted.length} terms)`
    : `${minY}–${maxY} (${sorted.length} terms)`
}

// ── Activities (Talks, Workshops & Corporate Training) ───────────────────────

export type ActivityCategory = "Talk" | "Workshop" | "Training"

export const ACTIVITY_CATEGORY_OPTIONS: Array<{
  value: ActivityCategory
  label: string
}> = [
  { value: "Talk", label: "Talk（演講／論壇）" },
  { value: "Workshop", label: "Workshop（工作坊／研習）" },
  { value: "Training", label: "Training（企業內訓）" },
]

export interface ActivityItem {
  id: string
  order: number
  title: string
  category: ActivityCategory
  host: string
  hostZh: string | null
  department: string | null
  date: string
  endDate: string | null
  url: string | null
  selection: boolean
  notes: string | null
}

export function activityDateRank(dateStr: string | null | undefined): number {
  const clean = String(dateStr || "").trim()
  if (!clean) return 0
  if (clean.toLowerCase() === "present") return 99999999
  const parts = clean.split(/[/-]/).map(n => Number(n) || 0)
  return (parts[0] || 0) * 10000 + (parts[1] || 0) * 100 + (parts[2] || 0)
}

export function extractActivityYear(dateStr: string | null | undefined): string | null {
  const m = String(dateStr || "").match(/(\d{4})/)
  return m ? m[1] : null
}

// ── Projects & Publications ──────────────────────────────────────────────────

export interface ProjectItem {
  id: string
  order: number
  name: string
  description: string
  selection: boolean
  status: string | null
  position: string | null
  tags: string[]
  image: string | null
  url: string[]
  awards: string[]
  exhibitions: string[]
}

export type PublicationVenueType =
  | "Journal"
  | "Conference (Oral)"
  | "Conference (Poster)"
  | "Demo"

export type PublicationMainCategory = "Journal" | "Conference" | "Demo"

export const PUBLICATION_VENUE_OPTIONS: Array<{
  value: PublicationVenueType
  label: string
  category: PublicationMainCategory
}> = [
  { value: "Journal", label: "Journal", category: "Journal" },
  {
    value: "Conference (Oral)",
    label: "Conference (Oral)",
    category: "Conference",
  },
  {
    value: "Conference (Poster)",
    label: "Conference (Poster)",
    category: "Conference",
  },
  { value: "Demo", label: "Demo", category: "Demo" },
]

export function getPublicationMainCategory(
  venueType: string | null | undefined
): PublicationMainCategory | null {
  if (!venueType) return null
  const normalized = venueType.trim().toLowerCase()
  if (normalized === "journal") return "Journal"
  if (normalized.startsWith("conference")) return "Conference"
  if (normalized === "demo") return "Demo"
  return null
}

export interface PublicationItem {
  id: string
  order: number
  title: string
  authors: string
  proceedings: string | null
  published: string | null
  venueType: PublicationVenueType | null
  selection: boolean
  award: string | null
  dwlink: string | null
  videolink: string | null
}

export interface StorageImageEntry {
  path: string
  name: string
  url: string
}
