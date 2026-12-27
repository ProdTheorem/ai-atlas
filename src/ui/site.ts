// Site-wide owner details, read by the home screen and the About page.
// TODO(owner): set `author` to your name and add `links` you want public (this file
// is public, so only add links you are happy to share). While `author` is null nothing is shown.
export interface SiteLink {
  label: string
  href: string
}
export interface Site {
  author: string | null
  links: SiteLink[]
}
export const site: Site = { author: null, links: [] }
