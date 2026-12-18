// Standalone build of the front end, with no Rails, for static hosting
// (AWS Amplify branch and PR previews). Run with `yarn build:static`.
//
// It differs from production.js in five ways:
// - writes to build/ instead of public/packs/ (bin/build-static copies public/ in too)
// - generates build/index.html from config/webpack/static-index.html, which
//   stands in for the Rails layout (app/views/layouts/application.html.erb)
// - takes its settings only from .env, via shared.js, without EnvironmentPlugin
// - skips CompressionPlugin, because the host compresses responses itself
// - splits the JavaScript into files under 10 MB (see splitChunks below)

/* eslint global-require: 0 */

const { resolve } = require('path');
const TerserPlugin = require('terser-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const merge = require('webpack-merge');
const ImageminWebpWebpackPlugin = require('imagemin-webp-webpack-plugin');
const sharedConfig = require('./shared.js');

const buildDir = resolve('build');

module.exports = merge(sharedConfig, {
  mode: 'production',
  output: {
    filename: '[name]-[chunkhash].js',
    path: resolve(buildDir, 'packs'),
    publicPath: '/packs/'
  },
  stats: 'normal',
  optimization: {
    minimize: true,
    minimizer: [new TerserPlugin()],
    // Split the JavaScript so each file stays under 10 MB: CloudFront (which
    // serves Amplify sites) doesn't compress larger files, and main.js alone is
    // ~10.6 MB. All CSS goes in one file, as in production: split CSS files
    // load in a different order, which breaks layouts that depend on rule
    // order (the Data Explorer filters, for one).
    splitChunks: {
      chunks: 'all',
      maxSize: { javascript: 4 * 1024 * 1024 },
      cacheGroups: {
        styles: {
          name: 'styles',
          type: 'css/mini-extract',
          chunks: 'all',
          enforce: true
        }
      }
    }
  },
  target: 'web',
  plugins: [
    new MiniCssExtractPlugin({ filename: '[name]-[contenthash].css' }),
    new ImageminWebpWebpackPlugin(),
    new HtmlWebpackPlugin({
      template: resolve('config/webpack/static-index.html'),
      filename: resolve(buildDir, 'index.html'),
      chunks: ['main'],
      scriptLoading: 'defer',
      minify: false
    })
  ]
});
