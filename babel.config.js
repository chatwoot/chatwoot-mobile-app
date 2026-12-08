module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      [
        'babel-preset-expo',
        {
          jsxImportSource: '@welldone-software/why-did-you-render',
          worklets: false,
          reanimated: false,
        },
      ],
    ],
    plugins: [['react-native-worklets/plugin', { bundleMode: true }]],
  };
};
