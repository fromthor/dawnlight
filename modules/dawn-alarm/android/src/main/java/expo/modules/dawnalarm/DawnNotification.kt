package expo.modules.dawnalarm

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build

/** The full-screen notification is how Android lets an alarm open an app on a sleeping phone. */
internal object DawnNotification {
  private const val ID = 5001

  private fun manager(context: Context) =
    context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  fun canUseFullScreen(context: Context) =
    Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE ||
      manager(context).canUseFullScreenIntent()

  fun show(context: Context) {
    // If the sunrise can't open by itself, ring instead of failing silently.
    val ring = !canUseFullScreen(context)
    val channel = if (ring) "dawn-ring" else "dawn"
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      createChannel(context, channel, ring)
      Notification.Builder(context, channel)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(context).setPriority(Notification.PRIORITY_MAX)
    }
    val open = DawnScheduler.openAppPendingIntent(context, dawn = true)
    manager(context).notify(
      ID,
      builder
        .setSmallIcon(R.drawable.dawn_alarm_icon)
        .setContentTitle("Your sunrise is starting")
        .setContentText("Tap to open Dawnlight")
        .setCategory(Notification.CATEGORY_ALARM)
        .setVisibility(Notification.VISIBILITY_PUBLIC)
        .setAutoCancel(true)
        .setContentIntent(open)
        .setFullScreenIntent(open, true)
        .build()
    )
  }

  fun clear(context: Context) = manager(context).cancel(ID)

  private fun createChannel(context: Context, id: String, ring: Boolean) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val name = if (ring) "Sunrise (with sound)" else "Sunrise"
    val channel = NotificationChannel(id, name, NotificationManager.IMPORTANCE_HIGH)
    if (ring) {
      channel.setSound(
        RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM),
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_ALARM)
          .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
          .build()
      )
    } else {
      channel.setSound(null, null)
      channel.enableVibration(false)
    }
    // Only takes effect with Do Not Disturb access; then alarms get through whatever its rules.
    channel.setBypassDnd(true)
    manager(context).createNotificationChannel(channel)
  }
}
