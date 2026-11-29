import { graphql } from "gatsby"
import { string, bool } from "prop-types"

export const PublicationType = {
    title: string.isRequired,
    authors: string.isRequired,
    proceedings: string,
    published: string,
    venueType: string,
    selection: bool,
    award: string,
    dwlink: string,
    videolink: string
}

export const query = graphql`
    fragment PublicationFragment on PublicationsYaml{
        title
        authors
        proceedings
        published
        venueType
        selection
        award
        dwlink
        videolink
    }
`
