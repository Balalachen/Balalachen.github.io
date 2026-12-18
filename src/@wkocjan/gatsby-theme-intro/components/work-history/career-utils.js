const SEASON_WEIGHT = {
  spring: 1,
  summer: 2,
  fall: 3,
}

const SEASON_RANGE = {
  spring: { startMonth: "02", endMonth: "06" },
  summer: { startMonth: "07", endMonth: "08" },
  fall: { startMonth: "09", endMonth: "12" },
}

export function parseTerm(termStr) {
  const raw = String(termStr || "").trim()
  const match = raw.match(/^(\d{4})(?:\s+(Spring|Summer|Fall))?$/i)
  if (!match) {
    return {
      raw,
      year: null,
      season: null,
      rank: 0,
      startDate: null,
      endDate: null,
    }
  }
  const year = Number(match[1])
  const seasonKey = match[2] ? match[2].toLowerCase() : null
  const season = seasonKey
    ? seasonKey.charAt(0).toUpperCase() + seasonKey.slice(1)
    : null
  const rank = year * 10 + (seasonKey ? SEASON_WEIGHT[seasonKey] || 0 : 0)
  const range = seasonKey ? SEASON_RANGE[seasonKey] : null
  return {
    raw,
    year,
    season,
    rank,
    startDate: `${year}/${range ? range.startMonth : "01"}`,
    endDate: `${year}/${range ? range.endMonth : "12"}`,
  }
}

export function sortTermsDesc(terms) {
  const list = Array.isArray(terms) ? terms : []
  const seen = new Set()
  const deduped = []
  for (let i = 0; i < list.length; i += 1) {
    const clean = String(list[i] || "").trim()
    if (!clean || seen.has(clean.toLowerCase())) continue
    seen.add(clean.toLowerCase())
    deduped.push(clean)
  }
  return deduped.sort((a, b) => parseTerm(b).rank - parseTerm(a).rank)
}

export function formatTermsSummary(terms) {
  const sorted = sortTermsDesc(terms)
  if (sorted.length === 0) return ""
  if (sorted.length === 1) return sorted[0]

  const parsed = sorted.map(parseTerm).filter(p => p.year !== null)
  if (parsed.length === 0) {
    return `${sorted.length} terms`
  }

  const years = parsed.map(p => p.year)
  const minYear = Math.min.apply(null, years)
  const maxYear = Math.max.apply(null, years)

  const seasons = []
  for (let i = 0; i < parsed.length; i += 1) {
    if (parsed[i].season && seasons.indexOf(parsed[i].season) === -1) {
      seasons.push(parsed[i].season)
    }
  }

  const allHaveSameSeason =
    seasons.length === 1 && parsed.every(p => p.season === seasons[0])

  if (allHaveSameSeason) {
    if (minYear === maxYear) {
      return `${minYear} ${seasons[0]}`
    }
    return `${minYear}–${maxYear} ${seasons[0]} (${sorted.length}x)`
  }

  if (minYear === maxYear) {
    return `${minYear} (${sorted.length} terms)`
  }
  return `${minYear}–${maxYear} (${sorted.length} terms)`
}

export function groupTeachingBySchool(teachingItems) {
  const list = Array.isArray(teachingItems) ? teachingItems : []
  const map = new Map()

  for (let i = 0; i < list.length; i += 1) {
    const item = list[i]
    if (!item || !item.institution) continue
    const key = item.institution.trim().toLowerCase()
    const sortedTerms = sortTermsDesc(item.terms)
    const parsedTerms = sortedTerms.map(parseTerm).filter(p => p.year !== null)
    const latestRank =
      parsedTerms.length > 0 ? parsedTerms[0].rank : 0

    const courseEntry = {
      ...item,
      terms: sortedTerms,
      parsedTerms,
      latestRank,
      originalIndex: i,
    }

    if (!map.has(key)) {
      map.set(key, {
        key,
        institution: item.institution.trim(),
        institutionZh: item.institutionZh || null,
        url: item.url || null,
        courses: [],
      })
    }

    const group = map.get(key)
    if (!group.institutionZh && item.institutionZh) {
      group.institutionZh = item.institutionZh
    }
    if (!group.url && item.url) {
      group.url = item.url
    }
    group.courses.push(courseEntry)
  }

  const groups = Array.from(map.values()).map(group => {
    const sortedCourses = group.courses.slice().sort((a, b) => {
      if (b.latestRank !== a.latestRank) return b.latestRank - a.latestRank
      return a.originalIndex - b.originalIndex
    })

    const departments = []
    const roles = []
    const allParsedTerms = []
    let totalTerms = 0

    for (let i = 0; i < sortedCourses.length; i += 1) {
      const c = sortedCourses[i]
      totalTerms += c.terms.length
      if (c.department && departments.indexOf(c.department) === -1) {
        departments.push(c.department)
      }
      if (c.role && roles.indexOf(c.role) === -1) {
        roles.push(c.role)
      }
      for (let j = 0; j < c.parsedTerms.length; j += 1) {
        allParsedTerms.push(c.parsedTerms[j])
      }
    }

    allParsedTerms.sort((a, b) => a.rank - b.rank)
    const earliest = allParsedTerms.length > 0 ? allParsedTerms[0] : null
    const latest =
      allParsedTerms.length > 0
        ? allParsedTerms[allParsedTerms.length - 1]
        : null

    let periodLabel = ""
    if (earliest && latest) {
      periodLabel =
        earliest.year === latest.year
          ? String(earliest.year)
          : `${earliest.year} – ${latest.year}`
    }

    return {
      ...group,
      courses: sortedCourses,
      departments,
      singleDepartment: departments.length === 1 ? departments[0] : null,
      roles,
      singleRole: roles.length === 1 ? roles[0] : null,
      totalTerms,
      periodLabel,
      latestRank: latest ? latest.rank : 0,
      timelineFrom: earliest ? earliest.startDate : null,
      timelineTo: latest ? latest.endDate : null,
      selection: sortedCourses.some(c => Boolean(c.selection)),
      showInTimeline: sortedCourses.some(c => Boolean(c.showInTimeline)),
    }
  })

  return groups.sort((a, b) => {
    if (b.latestRank !== a.latestRank) return b.latestRank - a.latestRank
    if (a.selection !== b.selection) return a.selection ? -1 : 1
    return a.institution.localeCompare(b.institution)
  })
}

export function dateRank(dateStr) {
  const clean = String(dateStr || "").trim()
  if (!clean) return 0
  if (clean.toLowerCase() === "present") return 99999999
  const parts = clean.split(/[/-]/).map(n => Number(n) || 0)
  return (parts[0] || 0) * 10000 + (parts[1] || 0) * 100 + (parts[2] || 0)
}

export function buildTimelineEntries(experiences, teaching) {
  const expList = Array.isArray(experiences) ? experiences : []
  const teachGroups = groupTeachingBySchool(teaching)
  const combined = []

  for (let i = 0; i < expList.length; i += 1) {
    const e = expList[i]
    if (!e || !e.showInTimeline) continue
    combined.push({
      id: `exp_${i}`,
      company: e.organization,
      department: e.department || null,
      position: e.role || null,
      fromtime: e.startDate || null,
      totime: e.endDate || "present",
      url: e.url || null,
    })
  }

  for (let i = 0; i < teachGroups.length; i += 1) {
    const g = teachGroups[i]
    if (!g.showInTimeline || !g.timelineFrom) continue
    combined.push({
      id: `teach_${i}`,
      company: g.institution,
      department: g.singleDepartment || null,
      position: g.singleRole || "Lecturer",
      fromtime: g.timelineFrom,
      totime: g.timelineTo || g.timelineFrom,
      url: g.url || null,
    })
  }

  return combined.sort((a, b) => {
    const endDiff = dateRank(b.totime) - dateRank(a.totime)
    if (endDiff !== 0) return endDiff
    return dateRank(b.fromtime) - dateRank(a.fromtime)
  })
}

export function parseActivityYear(dateStr) {
  const match = String(dateStr || "").match(/(\d{4})/)
  return match ? Number(match[1]) : null
}

export function buildActivityYearFilter(activities) {
  const list = Array.isArray(activities) ? activities : []
  const yearCounts = new Map()

  for (let i = 0; i < list.length; i += 1) {
    const y = parseActivityYear(list[i].date)
    if (y !== null) {
      yearCounts.set(y, (yearCounts.get(y) || 0) + 1)
    }
  }

  const uniqueYears = Array.from(yearCounts.keys()).sort((a, b) => b - a)
  const pills = []

  if (uniqueYears.length <= 5) {
    for (let i = 0; i < uniqueYears.length; i += 1) {
      const y = uniqueYears[i]
      pills.push({
        key: String(y),
        label: String(y),
        count: yearCounts.get(y) || 0,
        matches: year => year === y,
      })
    }
  } else {
    const recentYears = uniqueYears.slice(0, 4)
    const cutoffYear = uniqueYears[4]
    for (let i = 0; i < recentYears.length; i += 1) {
      const y = recentYears[i]
      pills.push({
        key: String(y),
        label: String(y),
        count: yearCounts.get(y) || 0,
        matches: year => year === y,
      })
    }
    let olderCount = 0
    for (let i = 4; i < uniqueYears.length; i += 1) {
      olderCount += yearCounts.get(uniqueYears[i]) || 0
    }
    pills.push({
      key: `lte_${cutoffYear}`,
      label: `≤${cutoffYear}`,
      count: olderCount,
      matches: year => year !== null && year <= cutoffYear,
    })
  }

  return { uniqueYears, pills }
}

export function groupActivitiesByYear(activities) {
  const list = Array.isArray(activities) ? activities : []
  const map = new Map()

  for (let i = 0; i < list.length; i += 1) {
    const item = list[i]
    const year = parseActivityYear(item.date)
    const key = year !== null ? String(year) : "Other"
    if (!map.has(key)) {
      map.set(key, {
        yearKey: key,
        yearNum: year !== null ? year : -1,
        items: [],
      })
    }
    map.get(key).items.push(item)
  }

  return Array.from(map.values()).sort((a, b) => b.yearNum - a.yearNum)
}

export function formatDateRange(startDate, endDate) {
  const start = String(startDate || "").trim()
  const end = String(endDate || "").trim()
  if (start && end) {
    if (start.toLowerCase() === end.toLowerCase()) return start
    return `${start} – ${end}`
  }
  return start || end || ""
}
