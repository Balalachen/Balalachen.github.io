import { Link } from "gatsby"
import { bool, func } from "prop-types"
import React from "react"
import { GiLaurelsTrophy, GiLaurels } from "react-icons/gi"
import { ProjectModType } from "../../types"
import ProjectIcon from "./project-icon"
import ProjectStatus, { ProjectStatusIcon } from "./project-status"
import ProjectTags from "./project-tags"

function AwardLineHandler({ awardLine }) {
  const longAward = awardLine.split(" | ")

  return (
    <span className="flex-1 flex-wrap pl-2 text-xs font-light">
      {longAward.map(award => (
        <span key={award} className="inline-block pr-1">
          {award}
        </span>
      ))}
    </span>
  )
}

export function ProjectAwardsList({ awards }) {
  if (!awards || awards.length === 0) return null

  return (
    <ul className="py-2 flex flex-col w-full border-t border-line dark:border-line-dark">
      {awards.map(awardLine => (
        <li
          className="flex flex-row items-start font-medium my-1"
          key={awardLine}
        >
          {awardLine.includes("[a] ") ? (
            <GiLaurelsTrophy className="inline-block w-4 h-4 flex-shrink-0 text-lead dark:text-lead-dark" />
          ) : (
            <GiLaurels className="inline-block w-4 h-4 flex-shrink-0 opacity-75" />
          )}
          <AwardLineHandler awardLine={awardLine.replace("[a] ", "")} />
        </li>
      ))}
    </ul>
  )
}

export function ProjectExhibitionsList({ exhibitions }) {
  if (!exhibitions || exhibitions.length === 0) return null

  return (
    <ul className="py-2 flex flex-col w-full border-t border-line dark:border-line-dark">
      {exhibitions.map(exhib => (
        <li className="flex flex-row items-start font-medium mt-1" key={exhib}>
          <span className="w-2 h-2 mt-1.5 flex-shrink-0 bg-line dark:bg-line-dark rounded-full"></span>
          <span className="flex-1 pl-3 text-xs font-light">{exhib}</span>
        </li>
      ))}
    </ul>
  )
}

const Project = props => {
  const {
    name,
    url,
    description,
    status,
    position,
    tags,
    awards,
    exhibitions,
    isExpanded,
    onToggle,
  } = props

  const hasAwards = Array.isArray(awards) && awards.length > 0
  const hasExhibitions = Array.isArray(exhibitions) && exhibitions.length > 0
  const hasUrls = Array.isArray(url) && url.length > 0
  const hasTags = Array.isArray(tags) && tags.length > 0

  const topAwardRaw = hasAwards
    ? awards.find(a => a.includes("[a] ")) || awards[0]
    : null
  const topAwardIsTrophy = Boolean(topAwardRaw && topAwardRaw.includes("[a] "))
  const topAwardText = topAwardRaw
    ? topAwardRaw.replace("[a] ", "").split(" | ")[0]
    : ""

  const handleKeyDown = e => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault()
      onToggle()
    }
  }

  return (
    <div
      className={`border-t-4 bg-back-light dark:bg-back-light-dark text-front dark:text-front-dark mb-2 transition-colors duration-300 ${
        isExpanded
          ? "border-lead dark:border-lead-dark"
          : "border-line dark:border-line-dark"
      }`}
    >
      <div
        role="button"
        tabIndex={0}
        aria-expanded={isExpanded}
        onClick={onToggle}
        onKeyDown={handleKeyDown}
        className="p-4 lg:px-5 cursor-pointer select-none focus:outline-none"
      >
        {/* Row 1: Status icon + Title on left, Position + Chevron on right */}
        <div className="flex flex-wrap items-center justify-between">
          <div className="flex items-center min-w-0 pr-3">
            <ProjectStatusIcon status={status} />
            <h4 className="font-bold text-sm lg:text-base leading-snug">
              {name}
            </h4>
          </div>

          <div className="flex items-center flex-shrink-0 ml-auto">
            {position && (
              <span className="text-xs lg:text-sm font-normal text-lead dark:text-lead-dark mr-2">
                {position}
              </span>
            )}
            <svg
              className="w-4 h-4 opacity-50 transition-transform duration-200 flex-shrink-0"
              style={{
                transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)",
              }}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19 9l-7 7-7-7"
              />
            </svg>
          </div>
        </div>

        {/* Row 2 (collapsed only): 1-line summary */}
        {!isExpanded && description && (
          <p className="text-xs lg:text-sm opacity-75 line-clamp-1 mt-1.5">
            {description}
          </p>
        )}

        {/* Row 3 (collapsed only): compact highlights (awards / exhibitions) + external link icons (NO tags) */}
        {!isExpanded && (hasAwards || hasExhibitions || hasUrls) && (
          <div className="flex flex-wrap items-center justify-between mt-2 pt-1">
            <div className="flex flex-wrap items-center text-xs opacity-75 min-w-0 pr-2">
              {hasAwards && (
                <span className="inline-flex items-center mr-3 min-w-0">
                  {topAwardIsTrophy ? (
                    <GiLaurelsTrophy className="w-3.5 h-3.5 mr-1 flex-shrink-0 text-lead dark:text-lead-dark" />
                  ) : (
                    <GiLaurels className="w-3.5 h-3.5 mr-1 flex-shrink-0" />
                  )}
                  <span className="line-clamp-1">{topAwardText}</span>
                  {awards.length > 1 && (
                    <span className="ml-1 opacity-75 flex-shrink-0">
                      (+{awards.length - 1})
                    </span>
                  )}
                </span>
              )}
              {hasExhibitions && (
                <span className="opacity-60 flex-shrink-0">
                  {exhibitions.length}{" "}
                  {exhibitions.length > 1 ? "Exhibitions" : "Exhibition"}
                </span>
              )}
            </div>

            {hasUrls && (
              <div className="flex items-center flex-shrink-0 ml-auto">
                {url.map((theURL, i) => (
                  <ProjectIcon
                    key={`${name}_icon_${i}`}
                    url={theURL}
                    sizeClass="w-4 h-4"
                    className={i > 0 ? "ml-3" : ""}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Expanded Details */}
      {isExpanded && (
        <div className="px-4 pb-4 lg:px-5 lg:pb-5 pt-3 border-t border-line dark:border-line-dark text-sm">
          {description && (
            <p className="w-full pb-3 whitespace-pre-line text-justify leading-relaxed">
              {description}
            </p>
          )}

          <ProjectAwardsList awards={awards} />
          <ProjectExhibitionsList exhibitions={exhibitions} />

          {(status || hasTags) && (
            <ul className="pt-2 pb-1 border-t border-line dark:border-line-dark">
              {status && <ProjectStatus status={status} />}
              {hasTags && <ProjectTags tags={tags} />}
            </ul>
          )}

          <div className="flex flex-wrap items-center justify-between pt-3 mt-2 border-t border-line dark:border-line-dark">
            <div className="flex flex-wrap items-center">
              {hasUrls &&
                url.map((theURL, i) => (
                  <ProjectIcon
                    key={`${name}_exp_icon_${i}`}
                    url={theURL}
                    showLabel
                    sizeClass="w-3.5 h-3.5"
                  />
                ))}
            </div>

            <Link
              to={`/showcase?project=${encodeURIComponent(name)}`}
              className="text-xs font-header font-semibold text-lead dark:text-lead-dark hover:opacity-75 transition-opacity duration-150 ml-auto mt-1"
            >
              View in Showcase &rarr;
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}

Project.propTypes = {
  ...ProjectModType,
  isExpanded: bool,
  onToggle: func,
}

export default Project
