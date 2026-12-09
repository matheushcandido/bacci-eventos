// Fixa a versão do Firebase Android BoM usada pelo @react-native-firebase.
// O RNFB 27 usa por padrão o BoM 35.x, cujo firebase-auth foi compilado com
// Kotlin 2.4, mas o Expo SDK 58 usa Kotlin 2.2 e o build do Android falha.
// Remover quando o Expo passar a usar Kotlin 2.4 ou mais novo.
// Ref.: https://github.com/invertase/react-native-firebase/issues/9418
const { withProjectBuildGradle } = require('expo/config-plugins');

const MARKER = '// @generated withFirebaseBom';

module.exports = function withFirebaseBom(config, { bom = '34.19.0' } = {}) {
  return withProjectBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes(MARKER)) {
      cfg.modResults.contents += `
${MARKER}
project.ext {
  set('react-native', [versions: [firebase: [bom: '${bom}']]])
}
`;
    }
    return cfg;
  });
};
