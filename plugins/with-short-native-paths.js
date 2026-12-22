const { withProjectBuildGradle } = require('expo/config-plugins');

// Compiling native libraries nests one full path inside another, which passes Windows'
// 260-character limit. Keeping the compiler's working files in ~/.cxx leaves enough room.
const GRADLE = `// with-short-native-paths
if (System.getProperty('os.name').startsWith('Windows')) {
  subprojects { project ->
    def shorten = {
      def name = Integer.toHexString(project.projectDir.path.hashCode())
      project.android.externalNativeBuild.cmake.buildStagingDirectory =
        new File(System.getProperty('user.home'), ".cxx/\${name}")
    }
    project.plugins.withId('com.android.library', shorten)
    project.plugins.withId('com.android.application') {
      shorten()
      // The app nests library paths deeper still, so CMake hashes the longest ones.
      project.android.defaultConfig.externalNativeBuild.cmake.arguments "-DCMAKE_OBJECT_PATH_MAX=220"
    }
  }
}
`;

module.exports = (config) =>
  withProjectBuildGradle(config, (mod) => {
    const { contents } = mod.modResults;
    if (contents.includes('// with-short-native-paths')) return mod;
    // These plugins configure every library, after which the folder can't change.
    const anchor = 'apply plugin: "expo-root-project"';
    if (!contents.includes(anchor)) {
      throw new Error('with-short-native-paths: android/build.gradle has changed; update the anchor.');
    }
    mod.modResults.contents = contents.replace(anchor, () => `${GRADLE}\n${anchor}`);
    return mod;
  });
