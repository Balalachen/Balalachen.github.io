module.exports = async ({ actions }, options) => {
  const basePath = (options && options.basePath) || "/"
  const normalizedBase = basePath.endsWith("/") ? basePath : `${basePath}/`

  actions.createPage({
    path: basePath,
    component: require.resolve("../../templates/index.js"),
  })

  actions.createPage({
    path: `${normalizedBase}showcase`,
    component: require.resolve("../../templates/showcase.js"),
  })
}
