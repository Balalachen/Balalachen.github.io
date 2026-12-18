import React, { useMemo, useState } from "react"
import { arrayOf, shape, ExperienceType, TeachingType } from "../../types"
import { buildTimelineEntries } from "./career-utils"
import "./work-history.css"

function parseDateMs(raw, fallbackMs) {
  const clean = String(raw || "").trim()
  if (!clean) return fallbackMs
  if (clean.toLowerCase() === "present") return Date.now()
  const parts = clean.split(/[/-]/).map(n => Number(n))
  const year = parts[0]
  if (!year || Number.isNaN(year)) return fallbackMs
  const month = parts[1] && !Number.isNaN(parts[1]) ? parts[1] - 1 : 0
  const day = parts[2] && !Number.isNaN(parts[2]) ? parts[2] : 1
  return new Date(year, month, day).getTime()
}

function HistoryPoint({
  idx,
  ml,
  company,
  department,
  fromtime,
  totime,
  position,
  url,
  isHover,
}) {
  const alpha = Math.max(25, 100 - idx * 25)

  return (
    <div
      className="relative py-4 text-front dark:text-front-dark transition-colors duration-500"
      style={{
        paddingLeft: ml + 1.25 + "em",
      }}
    >
      <span
        className="dot-shift rounded-full absolute inline-flex items-center justify-center w-2 h-2 bg-lead dark:bg-lead-dark mt-6"
        style={{
          left: ml + "em",
          opacity: alpha / 100,
        }}
      />
      <div className="flex flex-col">
        {url ? (
          <h4 className="subpixel-antialiased">
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium hover:opacity-75 transition-opacity duration-150"
            >
              {company}
            </a>
          </h4>
        ) : (
          <h4 className="font-medium subpixel-antialiased">{company}</h4>
        )}
        {department && (
          <h4 className="text-xs font-normal subpixel-antialiased">
            {" "}
            - {department}
          </h4>
        )}
        {position && <h5 className="text-sm font-medium mt-1">{position}</h5>}
        {fromtime && (
          <span
            className="text-xs font-normal transition-opacity duration-100"
            style={{
              opacity: isHover ? 0.5 : 0,
            }}
          >
            {fromtime} - {totime || "present"}
          </span>
        )}
      </div>
    </div>
  )
}

function TimeBorderLine({ idx, ml, fromtime, totime, basedDate, maxDate, isHover }) {
  const timeGap = Math.max(1, maxDate - basedDate)
  let fValue = parseDateMs(fromtime, basedDate)
  let tValue = parseDateMs(totime || "present", maxDate)

  if (fValue < basedDate) {
    fValue = basedDate
  }
  if (tValue < fValue) {
    tValue = fValue
  }

  const hPercent = Math.min((tValue - fValue) / timeGap, 1) * 100
  const cssTop = Math.max(0, Math.min((maxDate - tValue) / timeGap, 1) * 100)
  const alpha = Math.max(25, 100 - idx * 25)

  return (
    <span
      className={`absolute border-l-2 transition-all duration-100 ${
        isHover
          ? "border-front dark:border-front-dark"
          : "border-lead dark:border-lead-dark"
      }`}
      style={{
        top: cssTop + "%",
        left: ml + 0.2 + "em",
        height: hPercent + "%",
        opacity: (isHover ? 50 : alpha) / 100,
      }}
    />
  )
}

const WorkHistory = ({ experiences, teaching }) => {
  const [isHoverID, setIsHoverID] = useState(-1)

  const subHistory = useMemo(
    () => buildTimelineEntries(experiences, teaching),
    [experiences, teaching]
  )

  const { basedDate, maxDate } = useMemo(() => {
    const defaultBase = new Date(2012, 8, 1).getTime()
    const now = Date.now()
    let earliest = defaultBase
    for (let i = 0; i < subHistory.length; i += 1) {
      const ms = parseDateMs(subHistory[i].fromtime, defaultBase)
      if (ms < earliest) earliest = ms
    }
    return { basedDate: earliest, maxDate: now }
  }, [subHistory])

  if (subHistory.length === 0) return null

  return (
    <>
      <h5 className="font-header font-semibold text-front dark:text-front-dark text-sm uppercase mt-7 mb-3 text-left hidden lg:block transition-colors duration-500">
        Work history
      </h5>
      <div className="flex flex-col relative pt-6 pb-6 ml-0">
        <span
          className="absolute border-l-2 h-full w-2 border-line dark:border-line-dark"
          style={{ top: 0, left: 0 }}
        />
        {subHistory.map((hp, i) => {
          const ml = (subHistory.length - 1 - i) * 0.5 + 0.25
          return (
            <div
              key={hp.id || `TimelineHS_${i}`}
              onMouseEnter={() => setIsHoverID(i)}
              onMouseLeave={() => setIsHoverID(-1)}
            >
              <span
                className="absolute border-l-2 h-full w-2 opacity-50 border-line dark:border-line-dark"
                style={{
                  top: 0,
                  left: ml + 0.2 + "em",
                  height: ((i + 1) * 100) / subHistory.length - 2 + "%",
                }}
              />
              <TimeBorderLine
                idx={i}
                ml={ml}
                fromtime={hp.fromtime}
                totime={hp.totime}
                basedDate={basedDate}
                maxDate={maxDate}
                isHover={i === isHoverID}
              />
              <HistoryPoint
                idx={i}
                ml={ml}
                {...hp}
                isHover={i === isHoverID}
              />
            </div>
          )
        })}
      </div>
    </>
  )
}

WorkHistory.propTypes = {
  experiences: arrayOf(shape(ExperienceType)),
  teaching: arrayOf(shape(TeachingType)),
}

export default WorkHistory
