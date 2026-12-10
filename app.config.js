
const fs = require("fs");

module.exports = ({ config }) => {
  const widgetPlugin = "./plugins/withTaskPilotWidget";

  const plugins = (config.plugins || []).filter(
    (plugin) =>
      (Array.isArray(plugin) ? plugin[0] : plugin) !== widgetPlugin
  );

  return {
    ...config,

    android: {
      ...config.android,
      googleServicesFile:
        process.env.GOOGLE_SERVICES_JSON ||
        (fs.existsSync("./google-services.json")
          ? "./google-services.json"
          : "./android/app/google-services.json"),
    },

    plugins: [
      ...plugins,
      widgetPlugin,
    ],
  };
};
