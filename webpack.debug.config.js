// F5 must finish both desktop bundles before Code starts. A long-lived
// watcher keeps the previous checkout's config and can report ready after
// only one compiler. Run once and reuse unchanged modules between launches.
const configs = require('./webpack.config.js');

module.exports = configs
  .filter(config => config.target === 'node' || config.target === 'web')
  .map(config => ({
    ...config,
    cache: {
      type: 'filesystem',
      name: 'f5-' + config.target,
      buildDependencies: {
        config: [
          __filename,
          require.resolve('./webpack.config.js'),
          require.resolve('./package-lock.json'),
          require.resolve('./tsconfig.json'),
          require.resolve('./tsconfig.base.json'),
          require.resolve('./engine/tsconfig.json'),
          require.resolve('./engine/src/tsconfig.json'),
        ],
      },
    },
  }));
