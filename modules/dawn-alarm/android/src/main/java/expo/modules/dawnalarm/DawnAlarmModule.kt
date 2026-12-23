package expo.modules.dawnalarm

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class DawnAlarmModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("DawnAlarm")

    Function("schedule") { hour: Int, minute: Int, quiet: Boolean ->
      DawnScheduler.schedule(context, hour, minute, quiet)
    }

    Function("cancel") {
      DawnScheduler.cancel(context)
    }

    Function("canUseFullScreen") {
      DawnNotification.canUseFullScreen(context)
    }

    Function("openFullScreenSettings") {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        open(
          Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT)
            .setData(Uri.parse("package:${context.packageName}"))
        )
      }
    }

    Function("openNotificationSettings") {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        open(
          Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
            .putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
        )
      }
    }

    Function("canQuiet") {
      DawnQuiet.isAllowed(context)
    }

    Function("openQuietSettings") {
      open(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS))
    }

    Function("endQuiet") {
      DawnQuiet.end(context)
    }

    Function("begin") {
      DawnNotification.clear(context)
      DawnVolume.raise(context)
    }

    Function("finish") {
      DawnNotification.clear(context)
      DawnVolume.restore(context)
      appContext.currentActivity?.runOnUiThread { DawnScreen.release() }
    }
  }

  private fun open(intent: Intent) {
    context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
  }
}
