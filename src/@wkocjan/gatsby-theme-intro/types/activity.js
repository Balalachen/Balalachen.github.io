import { graphql } from "gatsby"
import { string, oneOf, bool } from "prop-types"

export const ActivityType = {
  title: string.isRequired,
  category: oneOf(["Talk", "Workshop", "Training"]).isRequired,
  host: string.isRequired,
  hostZh: string,
  department: string,
  date: string.isRequired,
  endDate: string,
  url: string,
  selection: bool,
  notes: string,
}

export const query = graphql`
  fragment ActivityFragment on ActivitiesYaml {
    title
    category
    host
    hostZh
    department
    date
    endDate
    url
    selection
    notes
  }
`
