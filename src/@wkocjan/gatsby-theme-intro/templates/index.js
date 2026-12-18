import { graphql } from "gatsby"
import React from "react"
import CustomFonts from "../components/custom-fonts/custom-fonts"
import Footer from "../components/footer/footer"
import Header from "../components/header/header"
import MainContent from "../components/main-content/main-content"
import SEO from "../components/seo/seo"
import Sidebar from "../components/sidebar/sidebar"
import StructuredData from "../components/structured-data/structured-data"
import "../styles/style.css"

const IndexPage = ({ data }) => {
  const {
    experiences,
    teaching,
    activities,
    profile,
    projects,
    site,
    social,
    publications,
  } = data

  return (
    <div className="min-h-screen flex flex-col antialiased bg-back dark:bg-back-dark leading-normal font-text text-front transition-colors duration-500">
      <SEO />
      <StructuredData profile={profile} social={social.nodes} />
      <CustomFonts />

      <Header initials={profile.initials} activePage="profile" />

      <div className="w-full md:max-w-screen-sm lg:max-w-screen-xl mx-auto px-4 flex flex-wrap pt-4 my-8 flex-grow">
        <Sidebar
          profile={profile}
          social={social.nodes}
          experiences={experiences.nodes}
          teaching={teaching.nodes}
        />

        <MainContent
          experiences={experiences.nodes}
          teaching={teaching.nodes}
          activities={activities.nodes}
          profile={profile}
          projects={projects.nodes}
          publications={publications.nodes}
        />
      </div>

      <Footer
        name={profile.name}
        showThemeLogo={site.siteMetadata.showThemeLogo}
      />
    </div>
  )
}

export default IndexPage

export const query = graphql`
  query {
    site {
      siteMetadata {
        showThemeLogo
      }
    }
    profile: profileYaml {
      ...ProfileModFragment
    }
    social: allSocialYaml(filter: { url: { ne: null } }) {
      nodes {
        ...SocialFragment
      }
    }
    experiences: allExperiencesYaml {
      nodes {
        ...ExperienceFragment
      }
    }
    teaching: allTeachingYaml {
      nodes {
        ...TeachingFragment
      }
    }
    activities: allActivitiesYaml {
      nodes {
        ...ActivityFragment
      }
    }
    projects: allProjectsModYaml {
      nodes {
        ...ProjectModFragment
      }
    }
    publications: allPublicationsYaml {
      nodes {
        ...PublicationFragment
      }
    }
  }
`
