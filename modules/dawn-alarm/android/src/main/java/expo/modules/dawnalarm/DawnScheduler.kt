package expo.modules.dawnalarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import java.util.Calendar

/** Keeps one daily alarm in AlarmManager, saved so it survives reboots and clock changes. */
internal object DawnScheduler {
  const val ACTION_FIRE = "expo.modules.dawnalarm.FIRE"
  const val EXTRA_DAWN = "dawnAlarm"

  fun prefs(context: Context) =
    context.getSharedPreferences("dawn-alarm", Context.MODE_PRIVATE)

  fun schedule(context: Context, hour: Int, minute: Int, quiet: Boolean) {
    prefs(context).edit()
      .putInt("hour", hour).putInt("minute", minute).putBoolean("quiet", quiet)
      .apply()
    scheduleSaved(context)
  }

  fun cancel(context: Context) {
    DawnQuiet.stop(context)
    prefs(context).edit().clear().apply()
    alarms(context).cancel(firePendingIntent(context))
  }

  fun scheduleSaved(context: Context) {
    val saved = prefs(context)
    if (!saved.contains("hour")) return
    val at = next(saved.getInt("hour", 0), saved.getInt("minute", 0))
    // setAlarmClock is exempt from Doze, so it is on time after a night untouched.
    alarms(context).setAlarmClock(
      AlarmManager.AlarmClockInfo(at, openAppPendingIntent(context, dawn = false)),
      firePendingIntent(context)
    )
    if (saved.getBoolean("quiet", false)) DawnQuiet.refresh(context, at) else DawnQuiet.stop(context)
  }

  private fun next(hour: Int, minute: Int): Long {
    val at = Calendar.getInstance().apply {
      set(Calendar.HOUR_OF_DAY, hour)
      set(Calendar.MINUTE, minute)
      set(Calendar.SECOND, 0)
      set(Calendar.MILLISECOND, 0)
    }
    if (at.timeInMillis <= System.currentTimeMillis() + 1000) at.add(Calendar.DAY_OF_YEAR, 1)
    return at.timeInMillis
  }

  fun alarms(context: Context) =
    context.getSystemService(Context.ALARM_SERVICE) as AlarmManager

  private fun firePendingIntent(context: Context): PendingIntent =
    PendingIntent.getBroadcast(
      context,
      0,
      Intent(context, DawnReceiver::class.java).setAction(ACTION_FIRE),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

  fun openAppPendingIntent(context: Context, dawn: Boolean): PendingIntent {
    val intent = (context.packageManager.getLaunchIntentForPackage(context.packageName) ?: Intent())
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      .putExtra(EXTRA_DAWN, dawn)
    return PendingIntent.getActivity(
      context,
      if (dawn) 1 else 2,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
  }
}
