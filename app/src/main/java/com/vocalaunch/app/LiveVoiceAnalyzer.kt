package com.vocalaunch.app

import android.annotation.SuppressLint
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import kotlin.math.log10
import kotlin.math.sqrt

class LiveVoiceAnalyzer {

    private var audioRecord: AudioRecord? = null
    private var recording = false

    private val _amplitudeDb = MutableStateFlow(-60f)
    val amplitudeDb: StateFlow<Float> = _amplitudeDb

    @SuppressLint("MissingPermission")
    suspend fun recordUntilStop(sampleRate: Int = 16000): ByteArray = withContext(Dispatchers.IO) {
        val minBuffer = AudioRecord.getMinBufferSize(
            sampleRate,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT
        )
        val bufferSize = maxOf(minBuffer, 4096)
        val recorder = AudioRecord(
            MediaRecorder.AudioSource.MIC,
            sampleRate,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT,
            bufferSize
        )
        audioRecord = recorder
        val buffer = ShortArray(bufferSize / 2)
        val output = ByteArrayOutputStream()

        recording = true
        recorder.startRecording()

        try {
            while (recording) {
                val read = recorder.read(buffer, 0, buffer.size)
                if (read > 0) {
                    var sumSquares = 0.0
                    for (i in 0 until read) {
                        val s = buffer[i]
                        sumSquares += (s * s).toDouble()
                        output.write(s.toInt() and 0xFF)
                        output.write((s.toInt() shr 8) and 0xFF)
                    }
                    val rms = sqrt(sumSquares / read) / Short.MAX_VALUE
                    val db = if (rms > 1e-6) (20.0 * log10(rms)).toFloat() else -60f
                    _amplitudeDb.value = db.coerceIn(-60f, 0f)
                }
            }
        } finally {
            recorder.stop()
            recorder.release()
            audioRecord = null
        }

        output.toByteArray()
    }

    fun stop() {
        recording = false
    }
}