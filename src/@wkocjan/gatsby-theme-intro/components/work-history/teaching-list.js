import React, { useMemo, useState } from "react"
import { arrayOf, shape, TeachingType } from "../../types"
import { formatTermsSummary, groupTeachingBySchool } from "./career-utils"

const ROLE_TABS = ["All", "Lecturer", "Industry Mentor", "Guest Lecturer"]
const MAX_VISIBLE_COURSES_DEFAULT = 3
const COURSE_COLLAPSE_THRESHOLD = 4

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

  return (
    <div className="border-t border-line dark:border-line-dark">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isExpanded}
        className="w-full text-left py-2 px-2 flex flex-col sm:flex-row sm:items-baseline justify-between hover:opacity-80 transition-opacity duration-150 focus:outline-none"
      >
        <div className="flex flex-row flex-wrap items-baseline pr-2">
          <span
            className="inline-block w-3 mr-1.5 text-xs text-lead dark:text-lead-dark select-none"
            aria-hidden="true"
          >
            {isExpanded ? "▾" : "▸"}
          </span>
          <span className="text-sm font-normal">{course.courseName}</span>
          {showRole && course.role && (
            <span className="text-xs font-normal text-lead dark:text-lead-dark ml-2">
              {course.role}
            </span>
          )}
          {showDepartment && course.department && (
            <span className="text-xs font-light opacity-60 ml-2">
              · {course.department}
            </span>
          )}
        </div>

        {summary && (
          <span className="text-xs font-light opacity-60 ml-4 sm:ml-auto mt-0.5 sm:mt-0 whitespace-nowrap">
            {summary}
          </span>
        )}
      </button>

      {isExpanded && (
        <div className="pl-6 pr-2 pb-2.5 pt-0.5">
          {course.terms && course.terms.length > 0 && (
            <div className="flex flex-row flex-wrap items-center">
              {course.terms.map(term => (
                <span
                  key={term}
                  className="inline-block text-xs font-light px-2 py-0.5 mr-1.5 mb-1 rounded border border-line dark:border-line-dark opacity-80"
                >
                  {term}
                </span>
              ))}
            </div>
          )}

          {course.notes && (
            <p className="text-xs font-light opacity-75 mt-1">{course.notes}</p>
          )}

          {showCourseLink && (
            <a
              href={course.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block text-xs text-lead dark:text-lead-dark underline mt-1 hover:opacity-75 transition-opacity duration-150"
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
    <div className="mb-3 text-front dark:text-front-dark transition-colors duration-500">
      <div className="p-4 border-t-4 border-line bg-back-light dark:border-line-dark dark:bg-back-light-dark transition-colors duration-500">
        <div className="flex flex-col pb-2">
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
              {school.singleRole && (
                <span
                  className={`text-lead dark:text-lead-dark font-normal ${
                    school.singleDepartment ? "ml-2" : ""
                  }`}
                >
                  {school.singleDepartment ? `· ${school.singleRole}` : school.singleRole}
                </span>
              )}
            </div>
            <span className="text-xs font-light opacity-50 ml-auto mx-2">
              {courseCountLabel}
              {termCountLabel}
            </span>
          </div>
        </div>

        <div className="mx-1 mt-1">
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
          <div className="mt-2 pt-1 flex flex-row justify-end">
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
            return (
              <button
                key={role}
                type="button"
                onClick={() => setActiveRole(role)}
                className={`text-xs font-header font-medium px-2.5 py-0.5 ml-1.5 mt-1 rounded transition-colors duration-200 ${
                  isActive
                    ? "bg-lead dark:bg-lead-dark text-lead-text dark:text-lead-text-dark"
                    : "border border-line dark:border-line-dark opacity-70 hover:opacity-100"
                }`}
              >
                {role} ({count})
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
