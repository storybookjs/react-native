// Loads @react-native-community/slider if it's installed. See ./README.md for why this is its own file.
try {
  module.exports = { module: require('@react-native-community/slider') };
} catch (error) {
  module.exports = { error };
}
