import React from "react"
import { ProjectModType } from "../../types"

function getStatusVariant(status) {
  const normalized = (status || "").trim().toLowerCase()
  if (normalized === "live") {
    return {
      dotClass: "bg-green-600",
      iconColorClass: "text-green-600",
      kind: "live",
    }
  }
  if (normalized === "published") {
    return {
      dotClass: "bg-blue-400",
      iconColorClass: "text-blue-500",
      kind: "published",
    }
  }
  return {
    dotClass: "bg-yellow-500",
    iconColorClass: "text-yellow-600",
    kind: "other",
  }
}

export const ProjectStatusIcon = ({ status }) => {
  if (!status) return null
  const { iconColorClass, kind } = getStatusVariant(status)

  return (
    <span
      className={`icon-tooltip-wrap inline-flex items-center justify-center flex-shrink-0 mr-2 ${iconColorClass}`}
      aria-label={`Status: ${status}`}
      title={status}
    >
      {kind === "live" ? (
        <svg
          className="w-4 h-4"
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
        >
          <circle cx="10" cy="10" r="8" fillOpacity="0.2" />
          <circle cx="10" cy="10" r="4" />
        </svg>
      ) : kind === "published" ? (
        <svg
          className="w-4 h-4"
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
            clipRule="evenodd"
          />
        </svg>
      ) : (
        <svg
          className="w-4 h-4"
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z"
            clipRule="evenodd"
          />
        </svg>
      )}
      <span className="icon-tooltip bg-front text-back-light dark:bg-front-dark dark:text-back-light-dark font-header font-medium shadow-sm">
        {status}
      </span>
    </span>
  )
}

ProjectStatusIcon.propTypes = {
  status: ProjectModType.status,
}

const ProjectStatus = ({ status }) => {
  if (!status) return null
  const { dotClass } = getStatusVariant(status)

  return (
    <li className="inline-block px-3 py-0.5 mr-1 mt-1 font-light text-xs rounded-lg border border-line dark:border-front-dark dark:text-front-dark transition-colors duration-500">
      <span
        className={`inline-block w-2 h-2 rounded-full mr-2 ${dotClass}`}
      ></span>
      {status}
    </li>
  )
}

ProjectStatus.propTypes = {
  status: ProjectModType.status,
}

export default ProjectStatus
