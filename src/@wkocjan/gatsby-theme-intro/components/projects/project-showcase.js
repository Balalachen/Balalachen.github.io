import { GatsbyImage } from "gatsby-plugin-image"
import React, { useEffect, useState } from "react"
import { GiLaurelsTrophy } from "react-icons/gi"
import { arrayOf, shape, ProjectModType } from "../../types"
import { ProjectAwardsList, ProjectExhibitionsList } from "./project"
import ProjectIcon from "./project-icon"
import ProjectStatus, { ProjectStatusIcon } from "./project-status"
import ProjectTags from "./project-tags"

function ProjectDetailModal({ project, onClose }) {
  useEffect(() => {
    if (!project || typeof window === "undefined") return undefined

    const handleKeyDown = e => {
      if (e.key === "Escape") onClose()
    }
    const previousOverflow = window.document.body.style.overflow
    window.document.body.style.overflow = "hidden"
    window.addEventListener("keydown", handleKeyDown)

    return () => {
      window.document.body.style.overflow = previousOverflow
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [project, onClose])

  if (!project) return null

  const {
    name,
    image,
    url,
    description,
    status,
    position,
    tags,
    awards,
    exhibitions,
  } = project

  const hasImage = Boolean(
    image && image.childImageSharp && image.childImageSharp.gatsbyImageData
  )
  const hasUrls = Array.isArray(url) && url.length > 0
  const hasTags = Array.isArray(tags) && tags.length > 0

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="showcase-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-70"
      onClick={e => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="showcase-modal-panel relative w-full max-w-2xl overflow-y-auto bg-back-light dark:bg-back-light-dark text-front dark:text-front-dark border-t-4 border-lead dark:border-lead-dark shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close project details"
          className="absolute top-3 right-3 z-20 inline-flex items-center justify-center w-8 h-8 rounded-full bg-black bg-opacity-60 text-white hover:bg-opacity-80 transition-opacity duration-150 focus:outline-none"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>

        {hasImage && (
          <div className="aspect-16x9 bg-back dark:bg-back-dark">
            <GatsbyImage
              image={image.childImageSharp.gatsbyImageData}
              alt={name}
              className="aspect-16x9-inner"
              style={{ position: "absolute" }}
              imgStyle={{ objectFit: "cover" }}
            />
          </div>
        )}

        <div className="p-5 lg:p-7 text-sm">
          <div className="pr-8">
            <div className="flex items-center">
              <ProjectStatusIcon status={status} />
              <h3
                id="showcase-modal-title"
                className="font-header font-bold text-lg lg:text-xl leading-snug"
              >
                {name}
              </h3>
            </div>
            {position && (
              <p className="text-sm font-normal text-lead dark:text-lead-dark mt-1">
                {position}
              </p>
            )}
          </div>

          {description && (
            <p className="w-full py-3 whitespace-pre-line text-justify leading-relaxed">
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

          {hasUrls && (
            <div className="flex flex-wrap items-center pt-3 mt-2 border-t border-line dark:border-line-dark">
              {url.map((theURL, i) => (
                <ProjectIcon
                  key={`${name}_modal_link_${i}`}
                  url={theURL}
                  showLabel
                  sizeClass="w-4 h-4"
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

const ProjectShowcase = ({ projects }) => {
  const [activeFilter, setActiveFilter] = useState("All")
  const [selectedProject, setSelectedProject] = useState(null)

  useEffect(() => {
    if (typeof window === "undefined") return
    const params = new URLSearchParams(window.location.search)
    const targetName = params.get("project")
    if (!targetName) return
    const found = projects.find(p => p.name === targetName)
    if (found) {
      setSelectedProject(found)
    }
  }, [projects])

  const featuredCount = projects.filter(p => p.selection).length
  const awardedCount = projects.filter(
    p => Array.isArray(p.awards) && p.awards.length > 0
  ).length

  const filters = [{ key: "All", label: "All", count: projects.length }]
  if (featuredCount > 0 && featuredCount < projects.length) {
    filters.push({ key: "Featured", label: "Featured", count: featuredCount })
  }
  if (awardedCount > 0) {
    filters.push({ key: "Awarded", label: "Awarded", count: awardedCount })
  }

  const visibleProjects = projects.filter(p => {
    if (activeFilter === "Featured") return Boolean(p.selection)
    if (activeFilter === "Awarded") {
      return Array.isArray(p.awards) && p.awards.length > 0
    }
    return true
  })

  const handleCloseModal = () => {
    setSelectedProject(null)
    if (typeof window !== "undefined" && window.location.search) {
      const params = new URLSearchParams(window.location.search)
      if (params.has("project")) {
        params.delete("project")
        const nextQuery = params.toString()
        const nextUrl =
          window.location.pathname +
          (nextQuery ? `?${nextQuery}` : "") +
          window.location.hash
        window.history.replaceState({}, "", nextUrl)
      }
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between pb-6 mb-6 border-b border-line dark:border-line-dark text-front dark:text-front-dark transition-colors duration-500">
        <div>
          <h5 className="font-header font-semibold text-sm uppercase opacity-75">
            Visual Portfolio
          </h5>
          <h1 className="font-header font-black text-3xl lg:text-4xl leading-tight mt-1">
            Projects Showcase
          </h1>
        </div>

        <div className="flex flex-wrap items-center mt-3 sm:mt-0">
          {filters.map((filter, idx) => {
            const isActive = activeFilter === filter.key
            return (
              <button
                key={filter.key}
                type="button"
                onClick={() => setActiveFilter(filter.key)}
                className={`text-xs font-header font-medium px-3 py-1 rounded transition-colors duration-200 ${
                  idx > 0 ? "ml-2" : ""
                } ${
                  isActive
                    ? "bg-lead dark:bg-lead-dark text-lead-text dark:text-lead-text-dark"
                    : "border border-line dark:border-line-dark opacity-70 hover:opacity-100"
                }`}
              >
                {filter.label} ({filter.count})
              </button>
            )
          })}
        </div>
      </div>

      {visibleProjects.length === 0 ? (
        <p className="text-sm opacity-60 py-12 text-center text-front dark:text-front-dark">
          No projects in this filter yet.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleProjects.map(project => {
            const { name, image, url, description, status, position, awards } =
              project
            const hasImage = Boolean(
              image &&
                image.childImageSharp &&
                image.childImageSharp.gatsbyImageData
            )
            const hasAwards = Array.isArray(awards) && awards.length > 0
            const hasUrls = Array.isArray(url) && url.length > 0

            const handleCardKeyDown = e => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()
                setSelectedProject(project)
              }
            }

            return (
              <article
                key={`showcase_${name}`}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedProject(project)}
                onKeyDown={handleCardKeyDown}
                className="flex flex-col bg-back-light dark:bg-back-light-dark text-front dark:text-front-dark border-t-4 border-line dark:border-line-dark hover:border-lead shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer overflow-hidden focus:outline-none"
              >
                <div className="aspect-16x9 bg-back dark:bg-back-dark">
                  {hasImage ? (
                    <GatsbyImage
                      image={image.childImageSharp.gatsbyImageData}
                      alt={name}
                      className="aspect-16x9-inner"
                      style={{ position: "absolute" }}
                      imgStyle={{ objectFit: "cover" }}
                    />
                  ) : (
                    <div className="aspect-16x9-inner flex flex-col items-center justify-center px-6 text-center bg-back dark:bg-back-dark border-b border-line dark:border-line-dark">
                      <span className="font-header font-bold text-base opacity-60 leading-snug">
                        {name}
                      </span>
                      {position && (
                        <span className="text-xs opacity-40 mt-1">
                          {position}
                        </span>
                      )}
                    </div>
                  )}

                  {hasAwards && (
                    <span className="absolute top-2.5 left-2.5 z-10 inline-flex items-center px-2 py-0.5 rounded text-xs font-header font-medium bg-black bg-opacity-70 text-white">
                      <GiLaurelsTrophy className="w-3.5 h-3.5 mr-1 text-lead" />
                      {awards.length > 1 ? `${awards.length} Awards` : "Award"}
                    </span>
                  )}
                </div>

                <div className="p-5 flex-grow flex flex-col">
                  <div className="flex items-center">
                    <ProjectStatusIcon status={status} />
                    <h3 className="font-bold text-base leading-snug">{name}</h3>
                  </div>

                  {position && (
                    <p className="text-xs font-normal text-lead dark:text-lead-dark mt-1">
                      {position}
                    </p>
                  )}

                  {description && (
                    <p className="text-xs lg:text-sm opacity-75 line-clamp-2 mt-2 leading-relaxed">
                      {description}
                    </p>
                  )}
                </div>

                <div className="px-5 py-3 border-t border-line dark:border-line-dark flex items-center justify-between">
                  <div className="flex items-center">
                    {hasUrls &&
                      url.map((theURL, i) => (
                        <ProjectIcon
                          key={`${name}_card_icon_${i}`}
                          url={theURL}
                          sizeClass="w-4 h-4"
                          className={i > 0 ? "ml-3" : ""}
                        />
                      ))}
                  </div>
                  <span className="text-xs font-header font-semibold text-lead dark:text-lead-dark ml-auto">
                    Details &rarr;
                  </span>
                </div>
              </article>
            )
          })}
        </div>
      )}

      <ProjectDetailModal
        project={selectedProject}
        onClose={handleCloseModal}
      />
    </>
  )
}

ProjectShowcase.propTypes = {
  projects: arrayOf(shape(ProjectModType)),
}

export default ProjectShowcase
