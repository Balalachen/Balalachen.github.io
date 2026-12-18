import React, { useMemo, useState } from "react"
import { arrayOf, shape, TeachingType } from "../../types"
import { formatTermsSummary, groupTeachingBySchool } from "./career-utils"

const ROLE_TABS = ["All", "Lecturer", "Industry Mentor", "Guest Lecturer"]
const MAX_VISIBLE_COURSES_DEFAULT = 3
const COURSE_COLLAPSE_THRESHOLD = 4

const ROLE_THEME = {
  Lecturer: {
    border: "border-lead dark:border-lead-dark",
    text: "text-lead dark:text-lead-dark",
    activeTab:
      "bg-lead dark:bg-lead-dark text-lead-text dark:text-lead-text-dark",
  },
  "Industry Mentor": {
    border: "border-skill-2 dark:border-skill-2-dark",
    text: "text-skill-2 dark:text-skill-2-dark",
    activeTab:
      "bg-skill-2 dark:bg-skill-2-dark text-lead-text dark:text-lead-text-dark",
  },
  "Guest Lecturer": {
    border: "border-skill-3 dark:border-skill-3-dark",
    text: "text-skill-3 dark:text-skill-3-dark",
    activeTab:
      "bg-skill-3 dark:bg-skill-3-dark text-lead-text dark:text-lead-text-dark",
  },
}

function getRoleTheme(role) {
  return ROLE_THEME[role] || ROLE_THEME.Lecturer
}

function CourseRow({
  course,
  showDepartment,
  showRole,
  schoolUrl,
  isExpanded,
  onToggle,
}) {
  const summary = formatTermsSummary(course.terms)
  const showCourseLink = Boolean(course.url && course.url !== schoolUrl)
  const roleTheme = getRoleTheme(course.role)

  return (
    <div
      className={`my-1.5 pl-2.5 border-l-2 transition-colors duration-300 ${roleTheme.border}`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isExpanded}
        title={isExpanded ? "Collapse term details" : "Expand term details"}
        className="w-full text-left py-0.5 flex flex-col sm:flex-row sm:items-baseline justify-between hover:opacity-75 transition-opacity duration-150 focus:outline-none"
      >
        <div className="flex flex-row flex-wrap items-baseline pr-2">
          <span className="text-sm font-normal leading-snug">
            {course.courseName}
          </span>
          {showRole && course.role && (
            <span className={`text-xs font-normal ml-2 ${roleTheme.text}`}>
              {course.role}
            </span>
          )}
          {showDepartment && course.department && (
            <span className="text-xs font-light opacity-60 ml-2">
              {course.department}
            </span>
          )}
        </div>

        {summary && (
          <span className="text-xs font-light opacity-60 sm:ml-auto mt-0.5 sm:mt-0 whitespace-nowrap">
            {summary}
          </span>
        )}
      </button>

      {isExpanded && (
        <div className="pt-1 pb-0.5">
          {course.terms && course.terms.length > 0 && (
            <ul className="flex flex-row flex-wrap items-center">
              {course.terms.map(term => (
                <li
                  key={term}
                  className="inline-block pl-1.5 mr-2.5 mb-0.5 font-light text-xs border-l-2 border-line dark:border-line-dark opacity-75"
                >
                  {term}
                </li>
              ))}
            </ul>
          )}

          {course.notes && (
            <p className="text-xs font-light opacity-75 mt-1">{course.notes}</p>
          )}

          {showCourseLink && (
            <a
              href={course.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-block text-xs underline mt-1 hover:opacity-75 transition-opacity duration-150 ${roleTheme.text}`}
            >
              Course / Department Link →
            </a>
          )}
        </div>
      )}
    </div>
  )
}

function SchoolCard({ school }) {
  const [expandedCourseKeys, setExpandedCourseKeys] = useState({})
  const [showAllCourses, setShowAllCourses] = useState(false)

  const needsCourseLimit = school.courses.length > COURSE_COLLAPSE_THRESHOLD
  const visibleCourses = useMemo(() => {
    if (!needsCourseLimit || showAllCourses) return school.courses
    const prioritized = school.courses.slice().sort((a, b) => {
      if (Boolean(a.selection) !== Boolean(b.selection)) {
        return a.selection ? -1 : 1
      }
      return b.latestRank - a.latestRank
    })
    return prioritized.slice(0, MAX_VISIBLE_COURSES_DEFAULT)
  }, [school.courses, needsCourseLimit, showAllCourses])

  const hiddenCount = school.courses.length - visibleCourses.length
  const showDeptPerCourse = !school.singleDepartment
  const showRolePerCourse = !school.singleRole
  const singleRoleTheme = school.singleRole
    ? getRoleTheme(school.singleRole)
    : null

  function toggleCourse(courseKey) {
    setExpandedCourseKeys(prev => ({
      ...prev,
      [courseKey]: !prev[courseKey],
    }))
  }

  const courseCountLabel = `${school.courses.length} ${
    school.courses.length === 1 ? "course" : "courses"
  }`
  const termCountLabel =
    school.totalTerms > 0
      ? ` · ${school.totalTerms} ${school.totalTerms === 1 ? "term" : "terms"}`
      : ""

  return (
    <div className="mb-2 text-front dark:text-front-dark transition-colors duration-500">
      <div className="px-4 py-3 border-t-4 border-line bg-back-light dark:border-line-dark dark:bg-back-light-dark transition-colors duration-500">
        <div className="flex flex-col pb-1">
          <div className="flex flex-row flex-wrap items-baseline">
            <div className="mx-2">
              {school.url ? (
                <a
                  href={school.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium hover:opacity-75 transition-opacity duration-150"
                >
                  {school.institution}
                </a>
              ) : (
                <h4 className="font-medium">{school.institution}</h4>
              )}
            </div>
            {school.periodLabel && (
              <span className="text-xs font-light opacity-50 ml-auto mx-2 uppercase">
                {school.periodLabel}
              </span>
            )}
          </div>

          <div className="flex flex-row flex-wrap items-baseline mt-0.5">
            <div className="text-xs mx-2 flex flex-row flex-wrap items-baseline">
              {school.singleDepartment && (
                <span className="font-normal opacity-80">
                  {school.singleDepartment}
                </span>
              )}
              {school.singleRole && singleRoleTheme && (
                <span
                  className={`font-normal ${singleRoleTheme.text} ${
                    school.singleDepartment ? "ml-2" : ""
                  }`}
                >
                  {school.singleDepartment
                    ? `· ${school.singleRole}`
                    : school.singleRole}
                </span>
              )}
            </div>
            <span className="text-xs font-light opacity-50 ml-auto mx-2">
              {courseCountLabel}
              {termCountLabel}
            </span>
          </div>
        </div>

        <div className="mx-2 mt-1">
          {visibleCourses.map((course, idx) => {
            const cKey = `${school.key}_${course.courseName}_${idx}`
            return (
              <CourseRow
                key={cKey}
                course={course}
                showDepartment={showDeptPerCourse}
                showRole={showRolePerCourse}
                schoolUrl={school.url}
                isExpanded={Boolean(expandedCourseKeys[cKey])}
                onToggle={() => toggleCourse(cKey)}
              />
            )
          })}
        </div>

        {needsCourseLimit && (
          <div className="mt-1.5 flex flex-row justify-end">
            <button
              type="button"
              onClick={() => setShowAllCourses(v => !v)}
              className="text-xs font-header font-semibold underline opacity-60 hover:opacity-100 transition-opacity duration-150 mx-2"
            >
              {showAllCourses
                ? "Show fewer courses"
                : `+ Show ${hiddenCount} more ${
                    hiddenCount === 1 ? "course" : "courses"
                  }`}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

const TeachingList = ({ teaching }) => {
  const [isCollapsed, setIsCollapsed] = useState(true)
  const [activeRole, setActiveRole] = useState("All")

  const courses = Array.isArray(teaching) ? teaching : []

  const filteredCourses = useMemo(() => {
    if (activeRole === "All") return courses
    return courses.filter(c => c.role === activeRole)
  }, [courses, activeRole])

  const schoolGroups = useMemo(
    () => groupTeachingBySchool(filteredCourses),
    [filteredCourses]
  )

  if (courses.length === 0) return null

  const countForRole = role =>
    role === "All"
      ? courses.length
      : courses.filter(c => c.role === role).length

  const selectedSchools = schoolGroups.filter(g => g.selection)
  const hasHiddenSchools =
    activeRole === "All" &&
    selectedSchools.length > 0 &&
    selectedSchools.length < schoolGroups.length

  const visibleSchools =
    isCollapsed && hasHiddenSchools ? selectedSchools : schoolGroups

  return (
    <section className="pb-6">
      <div className="flex flex-row flex-wrap items-center justify-between text-front dark:text-front-dark transition-colors duration-500 mb-3">
        <div className="flex flex-row items-center">
          <h5
            className="font-header font-semibold text-sm uppercase"
            id="teaching"
          >
            Teaching
          </h5>
          {hasHiddenSchools && !isCollapsed && (
            <button
              className="font-header ml-2 font-semibold underline opacity-50 text-sm uppercase hover:opacity-25 transition-opacity duration-100"
              type="button"
              onClick={() => setIsCollapsed(true)}
            >
              ( - Fold)
            </button>
          )}
        </div>

        <div className="flex flex-row flex-wrap items-center mt-2 sm:mt-0">
          {ROLE_TABS.map(role => {
            const count = countForRole(role)
            if (role !== "All" && count === 0) return null
            const isActive = activeRole === role
            const roleTheme = role === "All" ? null : getRoleTheme(role)
            const activeClass = roleTheme
              ? roleTheme.activeTab
              : "bg-lead dark:bg-lead-dark text-lead-text dark:text-lead-text-dark"

            return (
              <button
                key={role}
                type="button"
                onClick={() => setActiveRole(role)}
                className={`inline-flex items-center text-xs font-header font-medium px-2.5 py-0.5 ml-1.5 mt-1 rounded transition-colors duration-200 ${
                  isActive
                    ? activeClass
                    : "border border-line dark:border-line-dark opacity-75 hover:opacity-100"
                }`}
              >
                {!isActive && roleTheme && (
                  <span
                    className={`inline-block h-2.5 mr-1.5 border-l-2 ${roleTheme.border}`}
                    aria-hidden="true"
                  />
                )}
                <span>
                  {role} ({count})
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {visibleSchools.length === 0 ? (
        <p className="text-sm opacity-50 pb-4 dark:text-front-dark">
          No teaching records in {activeRole} yet.
        </p>
      ) : (
        <div className="flex flex-col">
          {visibleSchools.map(school => (
            <SchoolCard key={school.key} school={school} />
          ))}
        </div>
      )}

      {hasHiddenSchools && (
        <div className="flex flex-row text-front dark:text-front-dark transition-colors duration-500">
          <button
            className="font-header font-semibold underline opacity-50 text-sm uppercase mb-2 ml-auto hover:opacity-25 transition-opacity duration-100"
            type="button"
            onClick={() => setIsCollapsed(!isCollapsed)}
          >
            {isCollapsed
              ? `... See All Schools (${schoolGroups.length})`
              : "Fold Some Teaching"}
          </button>
        </div>
      )}
    </section>
  )
}

TeachingList.propTypes = {
  teaching: arrayOf(shape(TeachingType)),
}

export default TeachingList
