
const {
  withAndroidManifest,
  withDangerousMod,
  withMainApplication,
} = require("@expo/config-plugins");

const fs = require("fs");
const path = require("path");

const RECEIVER = ".TaskPilotWidgetProvider";

// =============================================
// TASKPILOT ANDROID WIDGET PLUGIN
// =============================================

function withTaskPilotWidget(config) {
  // ===========================================
  // REGISTER WIDGET RECEIVER
  // ===========================================

  config = withAndroidManifest(config, (mod) => {
    const app =
      mod.modResults.manifest.application[0];

    app.receiver = app.receiver || [];

    const exists = app.receiver.some(
      (receiver) =>
        receiver.$["android:name"] === RECEIVER
    );

    if (!exists) {
      app.receiver.push({
        $: {
          "android:name": RECEIVER,
          "android:exported": "true",
          "android:label": "TaskPilot Quick Add",
        },

        "intent-filter": [
          {
            action: [
              {
                $: {
                  "android:name":
                    "android.appwidget.action.APPWIDGET_UPDATE",
                },
              },
            ],
          },
        ],

        "meta-data": [
          {
            $: {
              "android:name":
                "android.appwidget.provider",

              "android:resource":
                "@xml/taskpilot_widget_info",
            },
          },
        ],
      });
    }

    return mod;
  });

  // ===========================================
  // REGISTER NATIVE REACT PACKAGE
  // ===========================================

  config = withMainApplication(config, (mod) => {
    let contents = mod.modResults.contents;

    const registration =
      "add(TaskPilotWidgetPackage())";

    if (!contents.includes(registration)) {
      const anchor =
        /PackageList\(this\)\.packages\.apply\s*\{/;

      if (!anchor.test(contents)) {
        throw new Error(
          "TaskPilot Widget: Unable to locate " +
          "the React Native package list in " +
          "MainApplication.kt."
        );
      }

      contents = contents.replace(
        anchor,
        (match) =>
          `${match}\n              ${registration}`
      );
    }

    mod.modResults.contents = contents;

    return mod;
  });

  // ===========================================
  // COPY NATIVE WIDGET FILES
  // ===========================================

  config = withDangerousMod(config, [
    "android",

    async (mod) => {
      const projectRoot =
        mod.modRequest.projectRoot;

      const packageName =
        mod.android?.package ||
        "com.anonymous.timemanagementapp";

      const androidApp = path.join(
        projectRoot,
        "android",
        "app",
        "src",
        "main"
      );

      const javaDir = path.join(
        androidApp,
        "java",
        ...packageName.split(".")
      );

      const resDir = path.join(
        androidApp,
        "res"
      );

      const templateDir = path.join(
        projectRoot,
        "plugins",
        "taskpilot-widget"
      );

      fs.mkdirSync(javaDir, {
        recursive: true,
      });

      // Copy all native Java files.

      const javaFiles = [
        "TaskPilotWidgetProvider.java",
        "TaskPilotWidgetModule.java",
        "TaskPilotWidgetPackage.java",
      ];

      for (const filename of javaFiles) {
        const template = fs.readFileSync(
          path.join(templateDir, filename),
          "utf8"
        );

        fs.writeFileSync(
          path.join(javaDir, filename),

          template.replace(
            /__PACKAGE__/g,
            packageName
          )
        );
      }

      // Copy widget resources.

      const resources = [
        [
          "layout",
          "taskpilot_widget.xml",
        ],
        [
          "xml",
          "taskpilot_widget_info.xml",
        ],
        [
          "drawable",
          "taskpilot_widget_background.xml",
        ],
      ];

      for (
        const [folder, filename] of resources
      ) {
        const target = path.join(
          resDir,
          folder
        );

        fs.mkdirSync(target, {
          recursive: true,
        });

        fs.copyFileSync(
          path.join(templateDir, filename),
          path.join(target, filename)
        );
      }

      return mod;
    },
  ]);

  return config;
}

module.exports = withTaskPilotWidget;
