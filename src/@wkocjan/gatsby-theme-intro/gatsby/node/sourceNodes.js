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
