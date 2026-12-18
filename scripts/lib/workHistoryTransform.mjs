/**
 * 將舊版 workHistory 資料轉換為新版三集合（experiences / teaching / activities）的純函式模組。
 * 供 migrate-work-history.mjs 與 sync-from-firebase.mjs 共用。
 */

const INSTITUTION_MAP = new Map([
  [
    "臺北科技大學",
    { en: "National Taipei University of Technology", zh: "臺北科技大學" },
  ],
  [
    "台北科技大學",
    { en: "National Taipei University of Technology", zh: "臺北科技大學" },
  ],
  [
    "national taipei university of technology",
    { en: "National Taipei University of Technology", zh: "臺北科技大學" },
  ],
  [
    "臺南藝術大學",
    { en: "Tainan National University of the Arts", zh: "臺南藝術大學" },
  ],
  [
    "台南藝術大學",
    { en: "Tainan National University of the Arts", zh: "臺南藝術大學" },
  ],
  [
    "tainan national university of the arts",
    { en: "Tainan National University of the Arts", zh: "臺南藝術大學" },
  ],
  [
    "tainan national university",
    { en: "Tainan National University of the Arts", zh: "臺南藝術大學" },
  ],
  [
    "臺科大",
    {
      en: "National Taiwan University of Science and Technology",
      zh: "臺灣科技大學",
    },
  ],
  [
    "臺灣科技大學",
    {
      en: "National Taiwan University of Science and Technology",
      zh: "臺灣科技大學",
    },
  ],
  [
    "national taiwan university of science and technology",
    {
      en: "National Taiwan University of Science and Technology",
      zh: "臺灣科技大學",
    },
  ],
  ["東吳大學", { en: "Soochow University", zh: "東吳大學" }],
  ["soochow university", { en: "Soochow University", zh: "東吳大學" }],
  [
    "國立成功大學",
    { en: "National Cheng Kung University", zh: "國立成功大學" },
  ],
  ["成功大學", { en: "National Cheng Kung University", zh: "國立成功大學" }],
  [
    "national cheng kung university",
    { en: "National Cheng Kung University", zh: "國立成功大學" },
  ],
  ["國立中央大學", { en: "National Central University", zh: "國立中央大學" }],
  ["中央大學", { en: "National Central University", zh: "國立中央大學" }],
  [
    "national central university",
    { en: "National Central University", zh: "國立中央大學" },
  ],
  [
    "中華科大",
    { en: "China University of Science and Technology", zh: "中華科技大學" },
  ],
  [
    "中華科技大學",
    { en: "China University of Science and Technology", zh: "中華科技大學" },
  ],
  [
    "china university of science and technology",
    { en: "China University of Science and Technology", zh: "中華科技大學" },
  ],
  [
    "台藝大",
    { en: "National Taiwan University of Arts", zh: "國立臺灣藝術大學" },
  ],
  [
    "臺藝大",
    { en: "National Taiwan University of Arts", zh: "國立臺灣藝術大學" },
  ],
  [
    "國立臺灣藝術大學",
    { en: "National Taiwan University of Arts", zh: "國立臺灣藝術大學" },
  ],
  [
    "national taiwan university of arts",
    { en: "National Taiwan University of Arts", zh: "國立臺灣藝術大學" },
  ],
  [
    "國北教大",
    { en: "National Taipei University of Education", zh: "國立臺北教育大學" },
  ],
  [
    "國立臺北教育大學",
    { en: "National Taipei University of Education", zh: "國立臺北教育大學" },
  ],
  [
    "national taipei university of education",
    { en: "National Taipei University of Education", zh: "國立臺北教育大學" },
  ],
  [
    "美國在臺協會",
    { en: "American Institute in Taiwan (AIT)", zh: "美國在臺協會" },
  ],
  [
    "美國在台協會",
    { en: "American Institute in Taiwan (AIT)", zh: "美國在臺協會" },
  ],
  [
    "american institute in taiwan (ait)",
    { en: "American Institute in Taiwan (AIT)", zh: "美國在臺協會" },
  ],
  [
    "南科 ai robot 自造基地",
    { en: "STSP AI_ROBOT Maker Space", zh: "南科 AI Robot 自造基地" },
  ],
  [
    "stsp ai_robot maker space",
    { en: "STSP AI_ROBOT Maker Space", zh: "南科 AI Robot 自造基地" },
  ],
  [
    "海山高中",
    { en: "New Taipei Municipal Haishan High School", zh: "海山高中" },
  ],
  [
    "new taipei municipal haishan high school",
    { en: "New Taipei Municipal Haishan High School", zh: "海山高中" },
  ],
  [
    "臺北市青少年發展處",
    { en: "Taipei City Youth Development Office", zh: "臺北市青少年發展處" },
  ],
  [
    "台北市青少年發展處",
    { en: "Taipei City Youth Development Office", zh: "臺北市青少年發展處" },
  ],
  [
    "taipei city youth development office",
    { en: "Taipei City Youth Development Office", zh: "臺北市青少年發展處" },
  ],
  ["臺灣電力公司", { en: "Taiwan Power Company", zh: "臺灣電力公司" }],
  ["台灣電力公司", { en: "Taiwan Power Company", zh: "臺灣電力公司" }],
  ["taiwan power company", { en: "Taiwan Power Company", zh: "臺灣電力公司" }],
  ["trend micro", { en: "Trend Micro", zh: "趨勢科技" }],
  ["趨勢科技", { en: "Trend Micro", zh: "趨勢科技" }],
  ["htc", { en: "HTC", zh: "宏達電" }],
  ["宏達電", { en: "HTC", zh: "宏達電" }],
])

const DEPARTMENT_FIXES = new Map([
  ["department of game design", "Department of Game Design"],
  ["history of the arts", "Department of Art History"],
])

function strOrNull(val) {
  if (val === undefined || val === null) return null
  const s = String(val).trim()
  return s === "" ? null : s
}

export function normalizeInstitution(rawName) {
  const cleaned = strOrNull(rawName)
  if (!cleaned) return { en: "", zh: null }
  const hit =
    INSTITUTION_MAP.get(cleaned) || INSTITUTION_MAP.get(cleaned.toLowerCase())
  if (hit) return { ...hit }
  return { en: cleaned, zh: null }
}

function normalizeDepartment(rawDept) {
  const cleaned = strOrNull(rawDept)
  if (!cleaned) return null
  const fixed = DEPARTMENT_FIXES.get(cleaned.toLowerCase())
  return fixed || cleaned
}

function termRank(term) {
  const m = String(term || "")
    .trim()
    .match(/^(\d{4})(?:\s+(Spring|Summer|Fall))?$/i)
  if (!m) return 0
  const year = Number(m[1])
  const season = (m[2] || "").toLowerCase()
  const seasonWeight =
    season === "fall" ? 3 : season === "summer" ? 2 : season === "spring" ? 1 : 0
  return year * 10 + seasonWeight
}

export function sortTermsDesc(terms) {
  const seen = new Set()
  const deduped = []
  for (const t of terms || []) {
    const clean = String(t || "").trim()
    if (!clean || seen.has(clean.toLowerCase())) continue
    seen.add(clean.toLowerCase())
    deduped.push(clean)
  }
  return deduped.sort((a, b) => termRank(b) - termRank(a))
}

function dateRank(dateStr) {
  const clean = String(dateStr || "").trim()
  if (!clean) return 0
  if (clean.toLowerCase() === "present") return 99999999
  const parts = clean.split(/[/-]/).map(n => Number(n) || 0)
  const y = parts[0] || 0
  const m = parts[1] || 0
  const d = parts[2] || 0
  return y * 10000 + m * 100 + d
}

function parseNoteEntry(note) {
  const clean = String(note || "").trim()
  const match = clean.match(/^(\d{4}(?:\s+(?:Spring|Summer|Fall))?)\s*,\s*(.+)$/i)
  if (!match) {
    return { term: null, text: clean }
  }
  const rawTerm = match[1].trim()
  const termParts = rawTerm.split(/\s+/)
  const normalizedTerm =
    termParts.length === 2
      ? `${termParts[0]} ${termParts[1][0].toUpperCase()}${termParts[1].slice(1).toLowerCase()}`
      : termParts[0]
  return { term: normalizedTerm, text: match[2].trim() }
}

function isEducationItem(item) {
  const pos = (item.position || "").toLowerCase()
  return (
    item.label === "summery" ||
    pos.includes("ph.d") ||
    pos.includes("ph. d") ||
    pos.includes("master") ||
    pos.includes("bachelor")
  )
}

function isUniversityTeachingItem(item) {
  if (item.label === "short") return false
  if (isEducationItem(item)) return false
  const notes = Array.isArray(item.notes) ? item.notes.filter(Boolean) : []
  if (notes.length > 0) return true
  const pos = (item.position || "").toLowerCase()
  return pos === "lecturer" || pos === "speaker"
}

function classifyShortCategory(item, hostEn) {
  const pos = (item.position || "").trim().toLowerCase()
  const title = (item.company || "").trim()

  if (pos === "internal training" || pos === "training") {
    return "Training"
  }
  if (pos === "workshop") {
    return "Workshop"
  }
  if (pos === "speach" || pos === "speech" || pos === "talk") {
    return "Talk"
  }
  // Speaker：若為實作型課程 / 工作坊 / 研習（含 AIT Unity 課程），歸為 Workshop，其餘為 Talk
  if (
    /工作坊|課程|研習|製作/.test(title) ||
    (hostEn === "American Institute in Taiwan (AIT)" && /unity/i.test(title))
  ) {
    return "Workshop"
  }
  return "Talk"
}

function inferTeachingRole(institutionEn, oldPosition, courseName) {
  const instLower = institutionEn.toLowerCase()
  if (instLower.includes("china university of science and technology")) {
    return "Guest Lecturer"
  }
  if (
    /深耕計畫業界教師|業界教師|業師/.test(courseName) ||
    instLower.includes("soochow university")
  ) {
    return "Industry Mentor"
  }
  if ((oldPosition || "").toLowerCase() === "speaker") {
    return "Guest Lecturer"
  }
  return "Lecturer"
}

function cleanCourseTitle(rawText) {
  const trimmed = rawText.trim()
  if (/深耕計畫業界教師/.test(trimmed)) {
    return trimmed
  }
  return trimmed.replace(/講師$/, "").trim()
}

function isMovedWorkshopNote(institutionEn, noteText) {
  const lowerInst = institutionEn.toLowerCase()
  if (/高峰會/.test(noteText)) {
    return { action: "dedupe" }
  }
  if (
    /研習|工作坊/.test(noteText) &&
    (lowerInst.includes("soochow university") ||
      lowerInst.includes("national taiwan university of arts") ||
      lowerInst.includes("national taipei university of education"))
  ) {
    return { action: "move-workshop" }
  }
  return { action: "teaching" }
}

function normalizeExperienceRole(rawRole) {
  const clean = strOrNull(rawRole)
  if (!clean) return ""
  if (/^ph\.\s*d\.?$/i.test(clean)) return "Ph.D."
  return clean
}

/**
 * 轉換舊版 workHistory 陣列為 { experiences, teaching, activities, log }
 */
export function transformWorkHistoryRecords(rawRecords) {
  const experiences = []
  const teachingMap = new Map()
  const activities = []
  const log = []

  const records = Array.isArray(rawRecords) ? rawRecords : []

  for (const item of records) {
    if (!item || !item.company) continue

    if (item.label === "short") {
      const hostInfo = normalizeInstitution(item.department)
      const category = classifyShortCategory(item, hostInfo.en)
      const fromtime = strOrNull(item.fromtime)
      const totime = strOrNull(item.totime)
      const date = fromtime || totime || ""
      const endDate = fromtime && totime && fromtime !== totime ? totime : null

      activities.push({
        title: String(item.company).trim(),
        category,
        host: hostInfo.en || "",
        hostZh: hostInfo.zh,
        department: null,
        date,
        endDate,
        url: strOrNull(item.url),
        selection: Boolean(item.selection),
        notes: null,
      })
      continue
    }

    if (isUniversityTeachingItem(item)) {
      const instInfo = normalizeInstitution(item.company)
      const dept = normalizeDepartment(item.department)
      const notes = Array.isArray(item.notes) ? item.notes.filter(Boolean) : []
      const showInTimeline = item.label === "all" || item.label === "summery"

      for (const note of notes) {
        const { term, text } = parseNoteEntry(note)
        const disposition = isMovedWorkshopNote(instInfo.en, text)

        if (disposition.action === "dedupe") {
          log.push(
            `[去重] 略過「${instInfo.en}」notes 中的重複活動「${note}」（保留於 activities）`
          )
          continue
        }

        if (disposition.action === "move-workshop") {
          const cleanTitle = text.replace(/講師$/, "").trim()
          const fromtime = strOrNull(item.fromtime)
          const totime = strOrNull(item.totime)
          // 東吳 2017 Spring 研習對應該筆紀錄的起始時間 2017/04；其餘單筆學校取其區間
          const isSoochow = instInfo.en.toLowerCase().includes("soochow")
          const date = isSoochow ? fromtime || "2017/04" : fromtime || totime || ""
          const endDate =
            !isSoochow && fromtime && totime && fromtime !== totime
              ? totime
              : null

          activities.push({
            title: cleanTitle,
            category: "Workshop",
            host: instInfo.en,
            hostZh: instInfo.zh,
            department: dept,
            date,
            endDate,
            url: strOrNull(item.url),
            selection: Boolean(item.selection),
            notes: null,
          })
          log.push(
            `[移入 Workshop] 「${instInfo.en}」的「${note}」已轉移至 activities (Workshop)`
          )
          continue
        }

        const courseName = cleanCourseTitle(text)
        const role = inferTeachingRole(instInfo.en, item.position, courseName)
        const key = `${instInfo.en.toLowerCase()}||${(dept || "").toLowerCase()}||${courseName.toLowerCase()}`

        if (!teachingMap.has(key)) {
          teachingMap.set(key, {
            institution: instInfo.en,
            institutionZh: instInfo.zh,
            department: dept,
            courseName,
            role,
            terms: [],
            url: strOrNull(item.url),
            showInTimeline,
            selection: Boolean(item.selection),
            notes: null,
          })
        }
        const target = teachingMap.get(key)
        if (term) {
          target.terms.push(term)
        }
      }
      continue
    }

    // 職場經歷與學歷（Experience）
    const isEdu = isEducationItem(item)
    experiences.push({
      type: isEdu ? "education" : "work",
      organization: String(item.company).trim(),
      department: normalizeDepartment(item.department),
      role: normalizeExperienceRole(item.position),
      startDate: strOrNull(item.fromtime),
      endDate: strOrNull(item.totime),
      url: strOrNull(item.url),
      showInTimeline: item.label === "all" || item.label === "summery",
      selection: Boolean(item.selection),
      highlights: [],
    })
  }

  // 整理排序與 order
  const orderedExperiences = experiences.map((item, idx) => ({
    ...item,
    order: idx,
  }))

  const teachingList = Array.from(teachingMap.values()).map(item => ({
    ...item,
    terms: sortTermsDesc(item.terms),
  }))

  // Teaching 依最新開課學期降冪排序，保持同校相鄰
  teachingList.sort((a, b) => {
    const rankDiff = termRank(b.terms[0]) - termRank(a.terms[0])
    if (rankDiff !== 0) return rankDiff
    return a.institution.localeCompare(b.institution)
  })
  const orderedTeaching = teachingList.map((item, idx) => ({
    ...item,
    order: idx,
  }))

  // Activities 依 date 降冪排序
  activities.sort((a, b) => {
    const diff = dateRank(b.date) - dateRank(a.date)
    if (diff !== 0) return diff
    return dateRank(b.endDate) - dateRank(a.endDate)
  })
  const orderedActivities = activities.map((item, idx) => ({
    ...item,
    order: idx,
  }))

  return {
    experiences: orderedExperiences,
    teaching: orderedTeaching,
    activities: orderedActivities,
    log,
  }
}
