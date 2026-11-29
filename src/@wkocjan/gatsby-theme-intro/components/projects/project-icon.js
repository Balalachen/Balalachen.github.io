import { bool, string } from "prop-types"
import React from "react"
import {
  FaCompass,
  FaGithub,
  FaYoutube,
  FaSteam,
  FaFacebook,
} from "react-icons/fa"
import { SiOculus, SiVivaldi } from "react-icons/si"

export function getProjectLinkMeta(url) {
  const lower = (url || "").toLowerCase()
  if (lower.includes("github.com") || lower.includes(".github")) {
    return { label: "GitHub", Icon: FaGithub }
  }
  if (lower.includes("youtube.com") || lower.includes("youtu.be")) {
    return { label: "YouTube", Icon: FaYoutube }
  }
  if (lower.includes("facebook.com") || lower.includes(".facebook")) {
    return { label: "Facebook", Icon: FaFacebook }
  }
  if (lower.includes("store.steam")) {
    return { label: "Steam", Icon: FaSteam }
  }
  if (lower.includes(".oculus") || lower.includes("meta.com")) {
    return { label: "Oculus", Icon: SiOculus }
  }
  if (lower.includes(".viveport")) {
    return { label: "Viveport", Icon: SiVivaldi }
  }
  return { label: "Website", Icon: FaCompass }
}

const ProjectIcon = ({
  url,
  showLabel = false,
  sizeClass = "w-4 h-4",
  className = "",
}) => {
  if (!url) return null
  const { label, Icon } = getProjectLinkMeta(url)

  if (showLabel) {
    return (
      <a
        href={url}
        rel="noreferrer noopener"
        target="_blank"
        onClick={e => e.stopPropagation()}
        className={`inline-flex items-center px-2.5 py-1 mr-2 mt-1 text-xs font-header font-medium rounded border border-line dark:border-line-dark text-front dark:text-front-dark hover:border-lead hover:text-lead transition-colors duration-150 ${className}`}
      >
        <Icon className={`${sizeClass} mr-1.5 flex-shrink-0`} />
        <span>{label}</span>
      </a>
    )
  }

  return (
    <a
      href={url}
      rel="noreferrer noopener"
      target="_blank"
      aria-label={label}
      title={label}
      onClick={e => e.stopPropagation()}
      className={`inline-flex items-center justify-center text-front dark:text-front-dark opacity-60 hover:opacity-100 hover:text-lead transition-all duration-150 ${className}`}
    >
      <Icon className={sizeClass} />
    </a>
  )
}

ProjectIcon.propTypes = {
  url: string,
  showLabel: bool,
  sizeClass: string,
  className: string,
}

export default ProjectIcon
