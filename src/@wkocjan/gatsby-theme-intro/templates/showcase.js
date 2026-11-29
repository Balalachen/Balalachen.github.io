import { graphql } from "gatsby"
import React from "react"
import CustomFonts from "../components/custom-fonts/custom-fonts"
import Footer from "../components/footer/footer"
import Header from "../components/header/header"
import ProjectShowcase from "../components/projects/project-showcase"
import SEO from "../components/seo/seo"
import "../styles/style.css"

const ShowcasePage = ({ data }) => {
  const { profile, projects, site } = data

  return (
    <div className="min-h-screen flex flex-col antialiased bg-back dark:bg-back-dark leading-normal font-text text-front transition-colors duration-500">
      <SEO title={`Showcase | ${profile.name}`} />
      <CustomFonts />

      <Header initials={profile.initials} activePage="showcase" />

      <main className="w-full md:max-w-screen-sm lg:max-w-screen-xl mx-auto px-4 pt-4 my-8 flex-grow">
        <ProjectShowcase projects={projects.nodes} />
      </main>

      <Footer
        name={profile.name}
        showThemeLogo={site.siteMetadata.showThemeLogo}
      />
    </div>
  )
}

export default ShowcasePage

export const query = graphql`
  query {
    site {
      siteMetadata {
        showThemeLogo
      }
    }
    profile: profileYaml {
      initials
      name
    }
    projects: allProjectsModYaml {
      nodes {
        ...ProjectModFragment
      }
    }
  }
`
