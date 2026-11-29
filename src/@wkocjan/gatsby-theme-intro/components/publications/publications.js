import React, { useState } from "react"
import Publication from "./publication"
import { arrayOf, shape, PublicationType } from "../../types"

const CATEGORY_TABS = ["All", "Journal", "Conference", "Demo"]

function getMainCategory(venueType) {
  if (!venueType) return null
  const normalized = venueType.trim().toLowerCase()
  if (normalized === "journal") return "Journal"
  if (normalized.startsWith("conference")) return "Conference"
  if (normalized === "demo") return "Demo"
  return null
}

const Publications = ({ publications, fullname }) => {
  const [isCollapsePub, setIsCollapsePub] = useState(true)
  const [activeCategory, setActiveCategory] = useState("All")

  const filteredPublications =
    activeCategory === "All"
      ? publications
      : publications.filter(
          pub => getMainCategory(pub.venueType) === activeCategory
        )

  const countFor = cat =>
    cat === "All"
      ? publications.length
      : publications.filter(pub => getMainCategory(pub.venueType) === cat)
          .length

  const effectiveCollapse = activeCategory === "All" ? isCollapsePub : false

  return (
    <>
      <div className="flex flex-row flex-wrap items-center justify-between text-front dark:text-front-dark transition-colors duration-500 mb-3">
        <div className="flex flex-row items-center">
          <h5
            className="font-header font-semibold text-sm uppercase"
            id="publications"
          >
            Publications
          </h5>
          <button
            className="font-header ml-2 font-semibold underline opacity-50 text-sm uppercase hover:opacity-25 transition-opacity duration-100"
            style={{
              visibility:
                activeCategory === "All" && !isCollapsePub
                  ? "visible"
                  : "hidden",
            }}
            type="button"
            name="cp_publications1"
            id="cp_publications1"
            onClick={() => setIsCollapsePub(!isCollapsePub)}
          >
            ( - Fold)
          </button>
        </div>

        <div className="flex flex-row flex-wrap items-center mt-2 sm:mt-0">
          {CATEGORY_TABS.map(cat => {
            const isActive = activeCategory === cat
            const count = countFor(cat)
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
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

      {filteredPublications.length === 0 ? (
        <p className="text-sm opacity-50 pb-6 dark:text-front-dark">
          No publications in {activeCategory} yet.
        </p>
      ) : (
        filteredPublications.map((publication, i) => (
          <Publication
            key={`Pub_${publication.title}_${i}`}
            {...publication}
            id={`${i + 1}`}
            isCollapse={effectiveCollapse}
            fullname={fullname}
          />
        ))
      )}

      {activeCategory === "All" && (
        <div className="flex flex-row text-front dark:text-front-dark transition-colors duration-500">
          <button
            className="font-header font-semibold underline opacity-50 text-sm uppercase mb-3 ml-auto hover:opacity-25 transition-opacity duration-100"
            type="button"
            name="cp_publications2"
            id="cp_publications2"
            onClick={() => setIsCollapsePub(!isCollapsePub)}
          >
            {isCollapsePub
              ? "... See Complete Publication List (" + publications.length + ")"
              : "Fold Some Publications"}
          </button>
        </div>
      )}
    </>
  )
}

Publications.propTypes = {
  publications: arrayOf(shape(PublicationType)),
}

export default Publications
