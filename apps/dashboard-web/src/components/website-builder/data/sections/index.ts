// Types + the small static category metadata ONLY. The ~10.6k-line template
// tree (./categories) must NOT be re-exported from here: importing this
// module used to evaluate the whole tree, dragging it into the builder's
// initial chunk even for consumers that only wanted SectionTemplate types or
// sectionCategoriesList. The tree is consumed exclusively by the lazily
// loaded template catalog (registry/canonicalTemplates imports
// ../sections/categories directly, behind ensureTemplatesLoaded()).
export * from './types';
