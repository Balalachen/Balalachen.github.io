import { Link } from "gatsby"
import React, { useState } from "react"
import Project from "./project"
import { arrayOf, shape, ProjectModType } from "../../types"

const Projects = ({ projects }) => {
  const [isCollapse, setIsCollapse] = useState(true)
  const [expandedName, setExpandedName] = useState(null)

  const subProjects = projects.filter(
    project => !isCollapse || project.selection
  )

  const handleToggle = name => {
    setExpandedName(prev => (prev === name ? null : name))
  }

  return (
    <section className="pb-8">
      <div className="flex flex-row items-center justify-between text-front dark:text-front-dark transition-colors duration-500 mb-3">
        <div className="flex flex-row items-center">
          <h5
            className="font-header font-semibold text-sm uppercase"
            id="projects"
          >
            Projects
          </h5>
          <button
            className="font-header font-semibold underline opacity-50 text-sm uppercase ml-2 hover:opacity-25 transition-opacity duration-100"
            style={{
              visibility: !isCollapse ? "visible" : "hidden",
            }}
            type="button"
            name="cp_projects1"
            id="cp_projects1"
            onClick={() => setIsCollapse(!isCollapse)}
          >
            ( - Fold)
          </button>
        </div>

        <Link
          to="/showcase"
          className="inline-flex items-center text-xs font-header font-semibold text-lead dark:text-lead-dark hover:opacity-75 transition-opacity duration-150"
        >
          <svg
            className="w-3.5 h-3.5 mr-1"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <rect x="3" y="3" width="7" height="7" rx="1" />
            <rect x="14" y="3" width="7" height="7" rx="1" />
            <rect x="3" y="14" width="7" height="7" rx="1" />
            <rect x="14" y="14" width="7" height="7" rx="1" />
          </svg>
          <span>Showcase &rarr;</span>
        </Link>
      </div>

      <div className="flex flex-col">
        {subProjects.map(project => (
          <Project
            key={`proj_${project.name}`}
            {...project}
            isExpanded={expandedName === project.name}
            onToggle={() => handleToggle(project.name)}
          />
        ))}
      </div>

      {projects.length > subProjects.length || !isCollapse ? (
        <div className="flex flex-row text-front dark:text-front-dark transition-colors duration-500 mt-1">
          <button
            className="font-header font-semibold underline opacity-50 text-sm uppercase ml-auto hover:opacity-25 transition-opacity duration-100"
            type="button"
            name="cp_projects2"
            id="cp_projects2"
            onClick={() => setIsCollapse(!isCollapse)}
          >
            {isCollapse
              ? "... See Complete Project List (" + projects.length + ")"
              : "Fold Some Projects"}
          </button>
        </div>
      ) : null}
    </section>
  )
}

Projects.propTypes = {
  projects: arrayOf(shape(ProjectModType)),
}

export default Projects
