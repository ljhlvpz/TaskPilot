
module.exports = ({ config }) => {
  const widgetPlugin = "./plugins/withTaskPilotWidget.cjs";

  const plugins = (config.plugins || []).filter((plugin) => {
    const name = Array.isArray(plugin) ? plugin[0] : plugin;

    return (
      name !== "./plugins/withTaskPilotWidget" &&
      name !== "./plugins/withTaskPilotWidget.js" &&
      name !== "./plugins/withTaskPilotWidget.cjs"
    );
  });

  return {
    ...config,

    android: {
      ...config.android,
      googleServicesFile:
        process.env.GOOGLE_SERVICES_JSON ||
        "./google-services.json",
    },

    plugins: [
      ...plugins,
      widgetPlugin,
    ],
  };
};
