import React, { useRef } from "react"
import { FaYoutube } from "react-icons/fa"
import { GiLaurelsTrophy } from "react-icons/gi"
import { RiFilePaper2Line } from "react-icons/ri"
import { SiGooglescholar } from "react-icons/si"
import { PublicationType } from "../../types"

function isOwnerName(authorName, fullname) {
  if (!fullname || !authorName) return false
  const cleanAuthor = authorName.trim().toLowerCase()
  const cleanFull = fullname.trim().toLowerCase()
  if (cleanAuthor === cleanFull) return true

  // Also match APA abbreviated form (e.g. "Y. S. Chen" or "Y.-S. Chen" for "Yang-Sheng Chen")
  const parts = cleanFull.split(/\s+/).filter(Boolean)
  if (parts.length < 2) return false
  const last = parts[parts.length - 1]
  const firstTokens = parts
    .slice(0, -1)
    .join(" ")
    .split(/[\s-]+/)
    .filter(Boolean)
  const initials = firstTokens.map(t => t[0]).join("[\\.\\s-]*")
  const escapedLast = last.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  const pattern = new RegExp(
    `^(${initials}\\.?|${firstTokens[0][0]}\\.?)\\s+${escapedLast}$`,
    "i"
  )
  return pattern.test(cleanAuthor)
}

function AuthorSolver({ authors, fullname }) {
  const authorArr = (authors || "")
    .split(",")
    .map(name => name.trim())
    .filter(Boolean)

  return (
    <>
      {authorArr.map((authorName, i) => (
        <span
          key={`${authorName}_${i}`}
          className={`inline-block text-sm font-normal ${
            i !== authorArr.length - 1 ? "mr-2" : ""
          }${isOwnerName(authorName, fullname) ? " underline" : ""}`}
        >
          {authorName}
          {i !== authorArr.length - 1 ? "," : ""}
        </span>
      ))}
    </>
  )
}

function VenueBadge({ venueType }) {
  if (!venueType) return null

  const normalized = venueType.trim().toLowerCase()
  let displayLabel = venueType
  let styleClass =
    "bg-back-light dark:bg-back-light-dark border border-line dark:border-line-dark text-front dark:text-front-dark"

  if (normalized === "journal") {
    displayLabel = "Journal"
    styleClass =
      "bg-lead dark:bg-lead-dark text-lead-text dark:text-lead-text-dark"
  } else if (normalized.startsWith("conference")) {
    if (normalized.includes("poster")) {
      displayLabel = "Conference · Poster"
    } else if (normalized.includes("oral")) {
      displayLabel = "Conference · Oral"
    } else {
      displayLabel = "Conference"
    }
    styleClass =
      "border border-lead dark:border-lead-dark text-lead dark:text-lead-dark"
  } else if (normalized === "demo") {
    displayLabel = "Demo"
  }

  return (
    <span
      className={`inline-block text-xs font-medium px-2 py-0.5 mr-2 rounded transition-colors duration-500 ${styleClass}`}
    >
      {displayLabel}
    </span>
  )
}

const Publication = props => {
  const {
    title,
    authors,
    proceedings,
    published,
    venueType,
    award,
    dwlink,
    videolink,
    selection,
    isCollapse,
    fullname,
  } = props
  const pubDetails = useRef(null)
  const isVisible = !isCollapse || selection

  return (
    <div
      className="overflow-hidden dark:text-front-dark transition-all duration-150 ease-linear"
      style={{
        height: isVisible ? pubDetails.current?.clientHeight : 0,
        opacity: isVisible ? 1 : 0.3,
      }}
    >
      <div className="pb-8 relative flex flex-col" ref={pubDetails}>
        <div className="border-l-4 pl-4 pr-2 border-line dark:border-line-dark">
          <h4 className="pr-2 font-bold">{title}</h4>
          <h4 className="flex flex-wrap" style={{ width: "90%" }}>
            <AuthorSolver authors={authors} fullname={fullname} />
          </h4>
          {award && (
            <div className="inline-block flex flex-row font-medium text-lead-text dark:text-lead-text-dark transition-colors duration-500 mt-1">
              <GiLaurelsTrophy className="bg-lead dark:bg-lead-dark w-6 h-6 p-1" />
              <span className="bg-lead dark:bg-lead-dark pl-2 pr-2">
                {award}
              </span>
            </div>
          )}
          <div className="flex flex-row flex-wrap items-center pt-1">
            <VenueBadge venueType={venueType} />
            {proceedings && (
              <p className="pr-2 py-1 text-sm font-normal opacity-50">
                {proceedings}
              </p>
            )}
            <span className="inline-block ml-2 py-1 opacity-50 border-l-2 border-line">
              <a
                href={
                  "https://scholar.google.com/scholar?hl=zh-TW&as_sdt=0%2C5&q=" +
                  encodeURIComponent(title) +
                  "&btnG="
                }
                rel="noreferrer noopener"
                target="_blank"
              >
                <SiGooglescholar className="w-5 h-5 ml-4 mr-2 hover:opacity-25 transition-opacity duration-100" />
              </a>
            </span>
            {videolink && (
              <span className="inline-block ml-2 py-1 opacity-50 border-l-2 border-line">
                <a
                  href={videolink}
                  rel="noreferrer noopener"
                  target="_blank"
                >
                  <FaYoutube className="w-5 h-5 ml-4 mr-2 hover:opacity-25 transition-opacity duration-100" />
                </a>
              </span>
            )}
            <span className="inline-block ml-2 py-1 opacity-50 border-l-2 border-line">
              {dwlink != null ? (
                <a href={dwlink} rel="noreferrer noopener" target="_blank">
                  <RiFilePaper2Line className="w-5 h-5 ml-4 mr-2 hover:opacity-25 transition-opacity duration-100" />
                </a>
              ) : (
                <p className="ml-4 text-sm font-normal">Accepted</p>
              )}
            </span>
          </div>
          {published && (
            <p className="text-xs font-light opacity-50 pt-0.5">{published}</p>
          )}
        </div>
      </div>
    </div>
  )
}

Publication.propTypes = PublicationType

export default Publication
