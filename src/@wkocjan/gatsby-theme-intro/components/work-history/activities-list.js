import React, { useMemo, useState } from "react"
import { arrayOf, shape, ActivityType } from "../../types"
import {
  buildActivityYearFilter,
  formatDateRange,
  groupActivitiesByYear,
  parseActivityYear,
} from "./career-utils"

const CATEGORY_TABS = ["All", "Talk", "Workshop", "Training"]
const YEAR_ACCORDION_THRESHOLD = 12
const DEFAULT_OPEN_YEAR_GROUPS = 2

function CategoryBadge({ category }) {
  const normalized = String(category || "").trim().toLowerCase()
  let styleClass =
    "bg-back-light dark:bg-back-light-dark border border-line dark:border-line-dark text-front dark:text-front-dark"

  if (normalized === "training") {
    styleClass =
      "bg-lead dark:bg-lead-dark text-lead-text dark:text-lead-text-dark"
  } else if (normalized === "workshop") {
    styleClass =
      "border border-lead dark:border-lead-dark text-lead dark:text-lead-dark"
  }

  return (
    <span
      className={`inline-block text-xs font-medium px-2 py-0.5 mr-2 rounded whitespace-nowrap transition-colors duration-500 ${styleClass}`}
    >
      {category}
    </span>
  )
}

function ActivityRow({ title, category, host, department, date, endDate, url, notes }) {
  const period = formatDateRange(date, endDate)
  const hostLine = department ? `${host} · ${department}` : host

  return (
    <div className="mb-2 text-front dark:text-front-dark transition-colors duration-500">
      <div className="border-l-4 border-line dark:border-line-dark pl-3 py-0.5">
        <div className="flex flex-col lg:flex-row lg:items-baseline justify-between">
          <div className="flex flex-row flex-wrap items-center">
            <CategoryBadge category={category} />
            {url ? (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-normal hover:opacity-75 transition-opacity duration-150 text-sm"
              >
                {title}
              </a>
            ) : (
              <h4 className="font-normal text-sm">{title}</h4>
            )}
          </div>

          <div className="flex flex-row flex-wrap items-baseline mt-1 lg:mt-0 lg:ml-3">
            {hostLine && (
              <span className="text-xs font-light opacity-80 lg:border-l-2 lg:pl-2 border-line dark:border-line-dark">
                {hostLine}
              </span>
            )}
            {period && (
              <span className="text-xs font-light opacity-50 ml-2 pl-2 border-l-2 border-line dark:border-line-dark whitespace-nowrap">
                {period}
              </span>
            )}
          </div>
        </div>
        {notes && (
          <p className="text-xs font-light opacity-60 mt-0.5">{notes}</p>
        )}
      </div>
    </div>
  )
}

const ActivitiesList = ({ activities }) => {
  const [isCollapsed, setIsCollapsed] = useState(true)
  const [activeCategory, setActiveCategory] = useState("All")
  const [activeYearKey, setActiveYearKey] = useState("all")
  const [toggledYears, setToggledYears] = useState({})

  const list = Array.isArray(activities) ? activities : []

  const categoryFiltered = useMemo(() => {
    if (activeCategory === "All") return list
    return list.filter(item => item.category === activeCategory)
  }, [list, activeCategory])

  const yearFilterInfo = useMemo(
    () => buildActivityYearFilter(categoryFiltered),
    [categoryFiltered]
  )

  const selectedHighlights = useMemo(
    () => list.filter(item => item.selection),
    [list]
  )

  if (list.length === 0) return null

  const canFoldAll =
    activeCategory === "All" &&
    selectedHighlights.length > 0 &&
    selectedHighlights.length < list.length

  const isCompactMode = canFoldAll && isCollapsed

  const showYearFilter =
    !isCompactMode &&
    yearFilterInfo.pills.length > 1 &&
    categoryFiltered.length > 5

  const activePill = yearFilterInfo.pills.find(p => p.key === activeYearKey)

  const visibleItems = isCompactMode
    ? selectedHighlights
    : activePill
    ? categoryFiltered.filter(item =>
        activePill.matches(parseActivityYear(item.date))
      )
    : categoryFiltered

  const yearGroups = !isCompactMode ? groupActivitiesByYear(visibleItems) : []
  const useYearAccordion =
    !isCompactMode &&
    !activePill &&
    visibleItems.length > YEAR_ACCORDION_THRESHOLD &&
    yearGroups.length > DEFAULT_OPEN_YEAR_GROUPS

  function handleSelectCategory(cat) {
    setActiveCategory(cat)
    setActiveYearKey("all")
    setToggledYears({})
  }

  function handleToggleYearGroup(yearKey, defaultOpen) {
    setToggledYears(prev => {
      const current =
        prev[yearKey] !== undefined ? prev[yearKey] : defaultOpen
      return {
        ...prev,
        [yearKey]: !current,
      }
    })
  }

  const countForCategory = cat =>
    cat === "All"
      ? list.length
      : list.filter(item => item.category === cat).length

  return (
    <section className="pb-6">
      <div className="flex flex-row flex-wrap items-center justify-between text-front dark:text-front-dark transition-colors duration-500 mb-3">
        <div className="flex flex-row items-center">
          <h5
            className="font-header font-semibold text-sm uppercase"
            id="talks"
          >
            Talks &amp; Workshops
          </h5>
          {canFoldAll && !isCollapsed && (
            <button
              className="font-header ml-2 font-semibold underline opacity-50 text-sm uppercase hover:opacity-25 transition-opacity duration-100"
              type="button"
              onClick={() => {
                setIsCollapsed(true)
                setActiveYearKey("all")
              }}
            >
              ( - Fold)
            </button>
          )}
        </div>

        <div className="flex flex-row flex-wrap items-center mt-2 sm:mt-0">
          {CATEGORY_TABS.map(cat => {
            const isActive = activeCategory === cat
            const count = countForCategory(cat)
            return (
              <button
                key={cat}
                type="button"
                onClick={() => handleSelectCategory(cat)}
                className={`text-xs font-header font-medium px-2.5 py-0.5 ml-1.5 mt-1 rounded transition-colors duration-200 ${
                  isActive
                    ? "bg-lead dark:bg-lead-dark text-lead-text dark:text-lead-text-dark"
                    : "border border-line dark:border-line-dark opacity-70 hover:opacity-100"
                }`}
              >
                {cat} ({count})
              </button>
            )
          })}
        </div>
      </div>

      {showYearFilter && (
        <div className="flex flex-row flex-wrap items-center mb-3 text-front dark:text-front-dark">
          <button
            type="button"
            onClick={() => {
              setActiveYearKey("all")
              setToggledYears({})
            }}
            className={`text-xs font-header px-2 py-0.5 mr-1.5 mb-1 rounded transition-colors duration-150 ${
              activeYearKey === "all"
                ? "bg-front dark:bg-front-dark text-back-light dark:text-back-light-dark font-medium"
                : "border border-line dark:border-line-dark opacity-65 hover:opacity-100"
            }`}
          >
            All Years
          </button>
          {yearFilterInfo.pills.map(pill => {
            const isActive = activeYearKey === pill.key
            return (
              <button
                key={pill.key}
                type="button"
                onClick={() => setActiveYearKey(pill.key)}
                className={`text-xs font-header px-2 py-0.5 mr-1.5 mb-1 rounded transition-colors duration-150 ${
                  isActive
                    ? "bg-front dark:bg-front-dark text-back-light dark:text-back-light-dark font-medium"
                    : "border border-line dark:border-line-dark opacity-65 hover:opacity-100"
                }`}
              >
                {pill.label} ({pill.count})
              </button>
            )
          })}
        </div>
      )}

      {visibleItems.length === 0 ? (
        <p className="text-sm opacity-50 pb-4 dark:text-front-dark">
          No activities in {activeCategory} yet.
        </p>
      ) : isCompactMode ? (
        <div className="flex flex-col">
          {visibleItems.map((act, i) => (
            <ActivityRow
              key={`act_compact_${act.title}_${act.date}_${i}`}
              {...act}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col">
          {yearGroups.map((group, groupIdx) => {
            const defaultOpen =
              !useYearAccordion || groupIdx < DEFAULT_OPEN_YEAR_GROUPS
            const isOpen =
              toggledYears[group.yearKey] !== undefined
                ? toggledYears[group.yearKey]
                : defaultOpen

            return (
              <div key={group.yearKey} className="mb-3">
                <div className="flex flex-row items-center mb-2 text-front dark:text-front-dark">
                  {useYearAccordion ? (
                    <button
                      type="button"
                      onClick={() =>
                        handleToggleYearGroup(group.yearKey, defaultOpen)
                      }
                      aria-expanded={isOpen}
                      className="inline-flex items-center text-xs font-header font-semibold uppercase tracking-wider opacity-70 hover:opacity-100 transition-opacity duration-150 focus:outline-none"
                    >
                      <span className="w-3 mr-1" aria-hidden="true">
                        {isOpen ? "▾" : "▸"}
                      </span>
                      <span>
                        {group.yearKey} ({group.items.length})
                      </span>
                    </button>
                  ) : (
                    <span className="text-xs font-header font-semibold uppercase tracking-wider opacity-60">
                      {group.yearKey} ({group.items.length})
                    </span>
                  )}
                  <span className="flex-grow border-t border-line dark:border-line-dark ml-3 opacity-60" />
                </div>

                {isOpen && (
                  <div className="flex flex-col">
                    {group.items.map((act, i) => (
                      <ActivityRow
                        key={`act_${group.yearKey}_${act.title}_${i}`}
                        {...act}
                      />
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {canFoldAll && (
        <div className="flex flex-row text-front dark:text-front-dark transition-colors duration-500">
          <button
            className="font-header font-semibold underline opacity-50 text-sm uppercase mb-3 ml-auto hover:opacity-25 transition-opacity duration-100"
            type="button"
            onClick={() => {
              const next = !isCollapsed
              setIsCollapsed(next)
              if (next) setActiveYearKey("all")
            }}
          >
            {isCollapsed
              ? `... See Complete Activity List (${list.length})`
              : "Fold Some Activities"}
          </button>
        </div>
      )}
    </section>
  )
}

ActivitiesList.propTypes = {
  activities: arrayOf(shape(ActivityType)),
}

export default ActivitiesList
