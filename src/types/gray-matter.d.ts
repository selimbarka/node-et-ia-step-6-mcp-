declare module 'gray-matter' {
  interface GrayMatterFile {
    /** Parsed frontmatter key-value pairs */
    data: Record<string, unknown>
    /** Body content with frontmatter stripped */
    content: string
    /** Raw original input */
    orig: string
    language: string
    matter: string
    stringify(lang: string): string
  }

  interface Options {
    excerpt?: boolean | ((input: string, options: Options) => string)
    excerpt_separator?: string
    language?: string
    delimiters?: string | [string, string]
  }

  function matter(input: string, options?: Options): GrayMatterFile

  export = matter
}
