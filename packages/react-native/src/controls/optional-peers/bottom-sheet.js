// Loads @gorhom/bottom-sheet if it's installed. See ./README.md for why this is its own file.
try {
  module.exports = { module: require('@gorhom/bottom-sheet') };
} catch (error) {
  module.exports = { error };
}
