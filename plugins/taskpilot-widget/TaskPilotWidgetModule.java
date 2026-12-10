
package __PACKAGE__;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;

import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.ReadableMap;

public class TaskPilotWidgetModule
    extends ReactContextBaseJavaModule {

    private final ReactApplicationContext context;

    public TaskPilotWidgetModule(
        ReactApplicationContext reactContext
    ) {
        super(reactContext);
        this.context = reactContext;
    }

    @Override
    public String getName() {
        return "TaskPilotWidget";
    }

    // =========================================
    // VALIDATE COLOR
    // =========================================

    private String readColor(
        ReadableMap theme,
        String key,
        String fallback
    ) {
        try {
            if (
                !theme.hasKey(key) ||
                theme.isNull(key)
            ) {
                return fallback;
            }

            String value = theme.getString(key);

            if (
                value == null ||
                !value.matches(
                    "^#[0-9a-fA-F]{6}$"
                )
            ) {
                return fallback;
            }

            Color.parseColor(value);

            return value;

        } catch (Exception error) {
            return fallback;
        }
    }

    // =========================================
    // RECEIVE THEME FROM REACT NATIVE
    // =========================================

    @ReactMethod
    public void updateTheme(
        ReadableMap theme,
        Promise promise
    ) {
        try {
            SharedPreferences preferences =
                context.getSharedPreferences(
                    TaskPilotWidgetProvider.PREFS_NAME,
                    Context.MODE_PRIVATE
                );

            boolean saved = preferences.edit()
                .putString(
                    "background",
                    readColor(
                        theme,
                        "background",
                        "#E8F1E7"
                    )
                )
                .putString(
                    "title",
                    readColor(
                        theme,
                        "title",
                        "#23452B"
                    )
                )
                .putString(
                    "subtitle",
                    readColor(
                        theme,
                        "subtitle",
                        "#597461"
                    )
                )
                .putString(
                    "primary",
                    readColor(
                        theme,
                        "primary",
                        "#416B4B"
                    )
                )
                .putString(
                    "onPrimary",
                    readColor(
                        theme,
                        "onPrimary",
                        "#FFFFFF"
                    )
                )
                .commit();

            if (!saved) {
                promise.reject(
                    "WIDGET_THEME_SAVE_FAILED",
                    "Unable to save widget theme."
                );
                return;
            }

            TaskPilotWidgetProvider
                .refreshAllWidgets(context);

            promise.resolve(true);

        } catch (Exception error) {
            promise.reject(
                "WIDGET_THEME_ERROR",
                error
            );
        }
    }
}
