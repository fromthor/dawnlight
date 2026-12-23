package expo.modules.dawnalarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.PowerManager

class DawnReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == DawnScheduler.ACTION_FIRE) {
      DawnQuiet.onDawn(context)
      // Holds the CPU until the activity is up and keeping the screen on itself.
      (context.getSystemService(Context.POWER_SERVICE) as PowerManager)
        .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "dawnlight:alarm")
        .acquire(15_000)
      // With the app on screen, its own clock starts the sunrise.
      if (!DawnScreen.inForeground) {
        DawnScreen.allowOverLockScreen()
        DawnNotification.show(context)
      }
    }
    // Fired: queue tomorrow. Reboot, update or clock change: put the alarm back.
    // Quiet hours starting or ending: scheduling works out which.
    DawnScheduler.scheduleSaved(context)
  }
}
