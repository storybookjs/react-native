// Loads @react-native-community/datetimepicker if it's installed. See ./README.md for why this is its own file.
try {
  module.exports = { module: require('@react-native-community/datetimepicker') };
} catch (error) {
  module.exports = { error };
}
