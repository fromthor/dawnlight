package expo.modules.dawnalarm

import android.content.Context
import android.media.AudioManager
import kotlin.math.ceil

/** The sunrise fades in from silence itself, so it needs media volume left at a usable level. */
internal object DawnVolume {
  private const val FLOOR = 0.5
  private var before: Int? = null
  private var raisedTo = 0

  private fun audio(context: Context) =
    context.getSystemService(Context.AUDIO_SERVICE) as AudioManager

  fun raise(context: Context) {
    val audio = audio(context)
    val current = audio.getStreamVolume(AudioManager.STREAM_MUSIC)
    val wanted = ceil(audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC) * FLOOR).toInt()
    if (current >= wanted) return
    try {
      audio.setStreamVolume(AudioManager.STREAM_MUSIC, wanted, 0)
      before = current
      raisedTo = wanted
    } catch (_: SecurityException) {
      // Do Not Disturb can forbid volume changes. The light still works.
    }
  }

  fun restore(context: Context) {
    val previous = before ?: return
    before = null
    val audio = audio(context)
    // Leave it alone if someone adjusted the volume during the sunrise.
    if (audio.getStreamVolume(AudioManager.STREAM_MUSIC) != raisedTo) return
    try {
      audio.setStreamVolume(AudioManager.STREAM_MUSIC, previous, 0)
    } catch (_: SecurityException) {
    }
  }
}
