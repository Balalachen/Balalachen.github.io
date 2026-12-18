import { graphql } from "gatsby"
import { string, oneOf, bool, arrayOf } from "prop-types"

export const TeachingType = {
  institution: string.isRequired,
  institutionZh: string,
  department: string,
  courseName: string.isRequired,
  role: oneOf(["Lecturer", "Industry Mentor", "Guest Lecturer"]).isRequired,
  terms: arrayOf(string),
  url: string,
  showInTimeline: bool,
  selection: bool,
  notes: string,
}

export const query = graphql`
  fragment TeachingFragment on TeachingYaml {
    institution
    institutionZh
    department
    courseName
    role
    terms
    url
    showInTimeline
    selection
    notes
  }
`
