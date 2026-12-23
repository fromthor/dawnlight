package expo.modules.dawnalarm

import android.app.AlarmManager
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent

/** Do Not Disturb for the night, touched only if this app is the one that turned it on. */
internal object DawnQuiet {
  private const val LEAD = 8 * 60 * 60_000L

  /** As long as the whole sunrise: twice HALF in src/dawn.ts. */
  private const val DAWN = 30 * 60_000L

  private fun manager(context: Context) =
    context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  fun isAllowed(context: Context) = manager(context).isNotificationPolicyAccessGranted

  /** Matches Do Not Disturb to the clock, given when the next sunrise starts. */
  fun refresh(context: Context, nextDawn: Long) {
    val now = System.currentTimeMillis()
    if (now >= nextDawn - LEAD) {
      turnOn(context)
      return
    }
    wakeAt(context, 11, nextDawn - LEAD)
    val dawnEnds = DawnScheduler.prefs(context).getLong("dawnAt", 0) + DAWN
    if (now >= dawnEnds) turnOff(context)
  }

  /** Stays quiet through the sunrise, and has a way out if the app never gets to end it. */
  fun onDawn(context: Context) {
    val now = System.currentTimeMillis()
    DawnScheduler.prefs(context).edit().putLong("dawnAt", now).apply()
    wakeAt(context, 12, now + DAWN + 1000)
  }

  fun end(context: Context) {
    DawnScheduler.prefs(context).edit().remove("dawnAt").apply()
    turnOff(context)
  }

  fun stop(context: Context) {
    DawnScheduler.alarms(context).cancel(refreshIntent(context, 11))
    end(context)
  }

  private fun turnOn(context: Context) {
    val manager = manager(context)
    if (!manager.isNotificationPolicyAccessGranted) return
    // Already done tonight: if it is off now, that was the user's choice.
    if (DawnScheduler.prefs(context).getBoolean("quietOn", false)) return
    if (manager.currentInterruptionFilter != NotificationManager.INTERRUPTION_FILTER_ALL) return
    manager.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY)
    DawnScheduler.prefs(context).edit().putBoolean("quietOn", true).apply()
  }

  private fun turnOff(context: Context) {
    val prefs = DawnScheduler.prefs(context)
    if (!prefs.getBoolean("quietOn", false)) return
    prefs.edit().remove("quietOn").apply()
    val manager = manager(context)
    if (manager.isNotificationPolicyAccessGranted) {
      manager.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALL)
    }
  }

  private fun wakeAt(context: Context, code: Int, at: Long) {
    DawnScheduler.alarms(context)
      .setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, refreshIntent(context, code))
  }

  private fun refreshIntent(context: Context, code: Int): PendingIntent =
    PendingIntent.getBroadcast(
      context,
      code,
      Intent(context, DawnReceiver::class.java).setAction("expo.modules.dawnalarm.QUIET"),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
}
