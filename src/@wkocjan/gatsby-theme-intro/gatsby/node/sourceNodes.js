module.exports = ({ actions }) => {
  actions.createTypes(`
    type SiteSiteMetadata {
      formspreeEndpoint: String
    }

    type ProfileYamlBudget {
      currency: String
      default: Int
      max: Int
      min: Int
    }

    type ProfileYaml implements Node {
      budget: ProfileYamlBudget
    }

    type ExperiencesYaml implements Node {
      id: ID!
      type: String!
      organization: String!
      department: String
      role: String
      startDate: String
      endDate: String
      url: String
      showInTimeline: Boolean!
      selection: Boolean!
      highlights: [String]
    }

    type TeachingYaml implements Node {
      id: ID!
      institution: String!
      institutionZh: String
      department: String
      courseName: String!
      role: String!
      terms: [String]
      url: String
      showInTimeline: Boolean!
      selection: Boolean!
      notes: String
    }

    type ActivitiesYaml implements Node {
      id: ID!
      title: String!
      category: String!
      host: String!
      hostZh: String
      department: String
      date: String!
      endDate: String
      url: String
      selection: Boolean!
      notes: String
    }

    type WorkHistoryModYaml implements Node {
      id: ID!
      company: String!
      department: String
      fromtime: String
      totime: String
      position: String
      url: String
      label: String!
      selection: Boolean!
      notes: [String]
    }

    type ProjectsModYaml implements Node {
      id: ID!
      name: String!
      description: String
      selection: Boolean!
      status: String
      position: String
      tags: [String]
      image: File @fileByRelativePath
      url: [String]
      awards: [String]
      exhibitions: [String]
    }

    type PublicationsYaml implements Node {
      id: ID!
      title: String!
      authors: String!
      proceedings: String
      published: String
      venueType: String
      selection: Boolean!
      award: String
      dwlink: String
      videolink: String
    }
  `)
}
