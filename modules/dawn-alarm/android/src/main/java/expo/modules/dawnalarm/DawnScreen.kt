package expo.modules.dawnalarm

import android.app.Activity
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import expo.modules.core.interfaces.ReactActivityLifecycleListener
import java.lang.ref.WeakReference

/** Lets the app's activity light the screen and sit above the lock screen, only during a dawn. */
internal object DawnScreen {
  private var activity = WeakReference<Activity>(null)
  var inForeground = false

  fun attach(current: Activity) {
    activity = WeakReference(current)
  }

  fun allowOverLockScreen() = setOverLockScreen(true)

  fun release() = setOverLockScreen(false)

  private fun setOverLockScreen(on: Boolean) {
    val current = activity.get() ?: return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      current.setShowWhenLocked(on)
      current.setTurnScreenOn(on)
    } else {
      @Suppress("DEPRECATION")
      val flags = WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
        WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
      if (on) current.window.addFlags(flags) else current.window.clearFlags(flags)
    }
  }
}

internal class DawnActivityListener : ReactActivityLifecycleListener {
  override fun onCreate(activity: Activity, savedInstanceState: Bundle?) {
    DawnScreen.attach(activity)
    allowIfDawn(activity.intent)
  }

  override fun onNewIntent(intent: Intent?): Boolean {
    allowIfDawn(intent)
    return false
  }

  override fun onResume(activity: Activity) {
    DawnScreen.attach(activity)
    DawnScreen.inForeground = true
  }

  override fun onPause(activity: Activity) {
    DawnScreen.inForeground = false
  }

  private fun allowIfDawn(intent: Intent?) {
    if (intent?.getBooleanExtra(DawnScheduler.EXTRA_DAWN, false) == true) {
      DawnScreen.allowOverLockScreen()
    }
  }
}
