import React, { useState } from "react"
import { arrayOf, shape, ExperienceType } from "../../types"
import { formatDateRange } from "./career-utils"

function ExperienceCard({
  type,
  organization,
  department,
  role,
  startDate,
  endDate,
  url,
  highlights,
}) {
  const period = formatDateRange(startDate, endDate || "present")
  const hasHighlights = Array.isArray(highlights) && highlights.length > 0

  return (
    <div className="mb-2 text-front dark:text-front-dark transition-colors duration-500">
      <div className="p-4 border-t-4 border-line bg-back-light dark:border-line-dark dark:bg-back-light-dark transition-colors duration-500">
        <div className="flex flex-col">
          <div className="flex flex-row flex-wrap items-baseline">
            <div className="flex flex-row flex-wrap items-center mx-2">
              {url ? (
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium hover:opacity-75 transition-opacity duration-150"
                >
                  {organization}
                </a>
              ) : (
                <h4 className="font-medium">{organization}</h4>
              )}
              {type === "education" && (
                <span className="inline-block text-xs font-medium px-2 py-0.5 ml-2 rounded border border-line dark:border-line-dark opacity-75">
                  Education
                </span>
              )}
            </div>
            {role && (
              <h4 className="text-lead dark:text-lead-dark font-normal ml-auto mx-2">
                {role}
              </h4>
            )}
          </div>

          <div className="flex flex-row flex-wrap items-baseline mt-0.5">
            {department && (
              <h4 className="text-xs font-normal mx-2 opacity-80">
                {department}
              </h4>
            )}
            {period && (
              <span className="text-xs font-light opacity-50 ml-auto mx-2 uppercase">
                {period}
              </span>
            )}
          </div>
        </div>

        {hasHighlights && (
          <ul className="pr-2 mx-2 mt-2">
            {highlights.map((note, idx) => (
              <li
                key={`${note}_${idx}`}
                className="inline-block px-1.5 mr-2 mt-1 font-light text-xs border-l-2 border-lead dark:border-lead-dark opacity-75"
              >
                {note}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

const ExperienceList = ({ experiences }) => {
  const [isCollapsed, setIsCollapsed] = useState(true)
  const list = Array.isArray(experiences) ? experiences : []

  if (list.length === 0) return null

  const selectedList = list.filter(item => item.selection)
  const hasHiddenItems =
    selectedList.length > 0 && selectedList.length < list.length
  const visibleItems =
    isCollapsed && hasHiddenItems ? selectedList : list

  return (
    <section className="pb-6">
      <div className="flex flex-row items-center text-front dark:text-front-dark transition-colors duration-500">
        <h5
          className="font-header font-semibold text-sm uppercase mb-3"
          id="experience"
        >
          Experience
        </h5>
        {hasHiddenItems && !isCollapsed && (
          <button
            className="font-header ml-2 font-semibold underline opacity-50 text-sm uppercase mb-3 hover:opacity-25 transition-opacity duration-100"
            type="button"
            onClick={() => setIsCollapsed(true)}
          >
            ( - Fold)
          </button>
        )}
      </div>

      <div className="flex flex-col">
        {visibleItems.map((exp, i) => (
          <ExperienceCard key={`exp_${exp.organization}_${i}`} {...exp} />
        ))}
      </div>

      {hasHiddenItems && (
        <div className="flex flex-row text-front dark:text-front-dark transition-colors duration-500">
          <button
            className="font-header font-semibold underline opacity-50 text-sm uppercase mb-2 ml-auto hover:opacity-25 transition-opacity duration-100"
            type="button"
            onClick={() => setIsCollapsed(!isCollapsed)}
          >
            {isCollapsed
              ? `... See Complete Experience List (${list.length})`
              : "Fold Some Experience"}
          </button>
        </div>
      )}
    </section>
  )
}

ExperienceList.propTypes = {
  experiences: arrayOf(shape(ExperienceType)),
}

export default ExperienceList
