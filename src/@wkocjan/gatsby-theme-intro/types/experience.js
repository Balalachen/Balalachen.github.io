import { graphql } from "gatsby"
import { string, oneOf, bool, arrayOf } from "prop-types"

export const ExperienceType = {
  type: oneOf(["work", "education"]).isRequired,
  organization: string.isRequired,
  department: string,
  role: string,
  startDate: string,
  endDate: string,
  url: string,
  showInTimeline: bool,
  selection: bool,
  highlights: arrayOf(string),
}

export const query = graphql`
  fragment ExperienceFragment on ExperiencesYaml {
    type
    organization
    department
    role
    startDate
    endDate
    url
    showInTimeline
    selection
    highlights
  }
`
