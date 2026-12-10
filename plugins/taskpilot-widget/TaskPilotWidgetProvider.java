
package __PACKAGE__;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.widget.RemoteViews;

public class TaskPilotWidgetProvider
    extends AppWidgetProvider {

    public static final String PREFS_NAME =
        "taskpilot_widget_theme";

    // =========================================
    // UPDATE WIDGET
    // =========================================

    @Override
    public void onUpdate(
        Context context,
        AppWidgetManager manager,
        int[] appWidgetIds
    ) {
        for (int widgetId : appWidgetIds) {
            updateWidget(
                context,
                manager,
                widgetId
            );
        }
    }

    // =========================================
    // READ SAVED COLOR
    // =========================================

    private static int getColor(
        SharedPreferences preferences,
        String key,
        String fallback
    ) {
        try {
            return Color.parseColor(
                preferences.getString(
                    key,
                    fallback
                )
            );
        } catch (Exception error) {
            return Color.parseColor(fallback);
        }
    }

    // =========================================
    // APPLY WIDGET THEME
    // =========================================

    public static void updateWidget(
        Context context,
        AppWidgetManager manager,
        int widgetId
    ) {
        SharedPreferences preferences =
            context.getSharedPreferences(
                PREFS_NAME,
                Context.MODE_PRIVATE
            );

        int background = getColor(
            preferences,
            "background",
            "#E8F1E7"
        );

        int titleColor = getColor(
            preferences,
            "title",
            "#23452B"
        );

        int subtitleColor = getColor(
            preferences,
            "subtitle",
            "#597461"
        );

        int primary = getColor(
            preferences,
            "primary",
            "#416B4B"
        );

        int onPrimary = getColor(
            preferences,
            "onPrimary",
            "#FFFFFF"
        );

        RemoteViews views = new RemoteViews(
            context.getPackageName(),
            R.layout.taskpilot_widget
        );

        // Rounded background
        views.setInt(
            R.id.widget_background,
            "setColorFilter",
            background
        );

        // Widget title
        views.setTextColor(
            R.id.widget_title,
            titleColor
        );

        // Widget subtitle
        views.setTextColor(
            R.id.widget_subtitle,
            subtitleColor
        );

        // Quick Add button background
        views.setInt(
            R.id.widget_quick_add_button,
            "setBackgroundColor",
            primary
        );

        // Quick Add button text
        views.setTextColor(
            R.id.widget_quick_add_button,
            onPrimary
        );

        // Preserve Quick Add functionality
        views.setOnClickPendingIntent(
            R.id.widget_quick_add_button,
            makeIntent(context, widgetId)
        );

        manager.updateAppWidget(
            widgetId,
            views
        );
    }

    // =========================================
    // REFRESH ALL INSTALLED WIDGETS
    // =========================================

    public static void refreshAllWidgets(
        Context context
    ) {
        AppWidgetManager manager =
            AppWidgetManager.getInstance(context);

        ComponentName component =
            new ComponentName(
                context,
                TaskPilotWidgetProvider.class
            );

        int[] widgetIds =
            manager.getAppWidgetIds(component);

        for (int widgetId : widgetIds) {
            updateWidget(
                context,
                manager,
                widgetId
            );
        }
    }

    // =========================================
    // OPEN QUICK ADD
    // =========================================

    private static PendingIntent makeIntent(
        Context context,
        int widgetId
    ) {
        Intent intent =
            new Intent(Intent.ACTION_VIEW);

        intent.setData(
            Uri.parse(
                "timemanagementapp:///quick-add"
            )
        );

        intent.setClassName(
            context.getPackageName(),
            context.getPackageName()
                + ".MainActivity"
        );

        intent.addFlags(
            Intent.FLAG_ACTIVITY_NEW_TASK
                | Intent.FLAG_ACTIVITY_CLEAR_TOP
        );

        int flags =
            PendingIntent.FLAG_UPDATE_CURRENT
                | PendingIntent.FLAG_IMMUTABLE;

        return PendingIntent.getActivity(
            context,
            widgetId,
            intent,
            flags
        );
    }
}
