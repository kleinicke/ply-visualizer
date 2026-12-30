const { DefinePlugin } = require('webpack');
const path = require('path');
const zlib = require('zlib');
const CopyWebpackPlugin = require('copy-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const svelteConfig = require('./svelte.config.js');
const { PrerenderWelcomePlugin } = require('./scripts/prerender-welcome.cjs');
const { MinifyCssPlugin } = require('./scripts/minify-css-plugin.cjs');
const { InlineStylesPlugin } = require('./scripts/inline-styles-plugin.cjs');

module.exports = {
  mode: 'development',
  // webpack 5.113 treats HTML as a module type and minifies emitted .html
  // assets unless a rule claims them. The pages are copied verbatim and the
  // welcome prerender edits index.html after emit, so keep them as written.
  experiments: { html: false },
  // A Three.js + Svelte 3D viewer cannot meet webpack's default 244KiB web
  // budget (bundle is ~1.1MB minified). Keep a real budget so accidental
  // bloat (duplicate Three.js, embedded assets) still warns.
  performance: {
    maxAssetSize: 4 * 1024 * 1024,
    maxEntrypointSize: 4 * 1024 * 1024,
  },
  entry: './src/main.ts',
  output: {
    // index.html names bundle.js and the extension rewrites that name, so the
    // entry keeps it and is revalidated. Everything loaded later carries a
    // content hash and lives under chunks/ or assets/, which netlify.toml
    // serves as immutable: a returning visitor reuses them without asking.
    filename: 'bundle.js',
    chunkFilename: 'chunks/[name].[contenthash:10].js',
    assetModuleFilename: 'assets/[contenthash:20][ext]',
    path: path.resolve(__dirname, 'dist'),
    clean: true,
  },
  resolve: {
    extensions: ['.ts', '.js', '.svelte'],
    // Svelte 5 ships its runtime under package.json "svelte"/"browser" export
    // conditions; without these, bundlers resolve the SSR build instead.
    mainFields: ['svelte', 'browser', 'module', 'main'],
    conditionNames: ['svelte', 'browser', 'import', 'default'],
    alias: {
      // Map webview imports to the actual source files
      '../../src/webview': path.resolve(__dirname, '../src/webview'),
      // Standalone page: same as the webview, the in-page loader.
      './wasmLoader$': path.resolve(__dirname, 'src/registration/wasmLoader.browser.ts'),
      '../registration/wasmLoader$': path.resolve(
        __dirname,
        'src/registration/wasmLoader.browser.ts'
      ),
    },
  },
  module: {
    parser: {
      javascript: {
        // Workers that must also start inside a VS Code webview are created
        // through utils/webviewWorker.ts; see there. The import path is the
        // one every depth module uses.
        worker: ['...', 'WorkerScript from ../utils/webviewWorker'],
      },
    },
    rules: [
      {
        // DRACOLoader names its default decoders (including a 600 KB asm.js
        // fallback) with new URL(); loadSceneModel.ts passes the glTF decoder
        // explicitly, so the defaults are not emitted.
        test: /DRACOLoader\.js$/,
        parser: { url: false },
      },
      {
        // Matches both `.svelte` components and `.svelte.ts`/`.svelte.js`
        // rune-only state modules (Phase 1's src/state/* stores).
        test: /\.svelte(\.[jt]s)?$/,
        use: {
          loader: 'svelte-loader',
          options: {
            compilerOptions: { dev: false },
            preprocess: svelteConfig.preprocess,
            emitCss: true,
          },
        },
      },
      {
        test: /\.ts$/,
        use: {
          loader: 'ts-loader',
          options: {
            configFile: path.resolve(__dirname, 'tsconfig.json'),
          },
        },
        exclude: [/node_modules/, /\.svelte\.ts$/],
      },
      {
        test: /\.css$/,
        use: [MiniCssExtractPlugin.loader, 'css-loader'],
      },
      {
        test: /\.png$/,
        type: 'asset/inline',
      },
      {
        test: /\.svg$/,
        type: 'asset/inline',
      },
    ],
  },
  externals: {
    // GeoTIFF will be loaded as external script
    geotiff: 'GeoTIFF',
  },
  plugins: [
    // Keep the unused Draco fallback URLs relative to the viewer. Webpack
    // resolves the actual decoder and worker assets via new URL at build time.
    new DefinePlugin({ 'import.meta.url': 'document.baseURI' }),
    new PrerenderWelcomePlugin(),
    // After the prerender: both rewrite dist/index.html once emitted.
    new InlineStylesPlugin(),
    new MinifyCssPlugin(),
    new MiniCssExtractPlugin({
      filename: 'bundle.css',
    }),
    new CopyWebpackPlugin({
      patterns: [
        // The standalone application is the root of its own deployment.
        {
          from: 'index.html',
          to: 'index.html',
        },
        {
          from: 'guide.html',
          to: 'guide.html',
        },
        {
          from: 'media',
          to: 'media',
        },
        {
          from: 'examples',
          to: 'examples',
        },
        {
          // The host serves .ply uncompressed; see utils/fetchCompressedExample.ts.
          from: 'examples/example-point-cloud.ply',
          to: 'examples/example-point-cloud.ply.gz',
          transform: content => zlib.gzipSync(content, { level: 9 }),
        },
        {
          from: 'manifest.webmanifest',
          to: 'manifest.webmanifest',
        },
        {
          from: 'robots.txt',
          to: 'robots.txt',
        },
        {
          from: 'sitemap.xml',
          to: 'sitemap.xml',
        },
        {
          from: '../icon.png',
          to: 'apple-touch-icon.png',
        },
        {
          from: 'src/themes',
          to: 'src/themes',
        },
      ],
    }),
  ],
  devtool: 'source-map',
  devServer: {
    static: {
      directory: path.join(__dirname),
    },
    compress: true,
    port: 8081,
    open: true,
  },
};
