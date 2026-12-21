package com.vocalaunch.app

import android.Manifest
import android.content.pm.PackageManager
import android.os.Bundle
import android.util.Base64
import android.widget.Button
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.launch
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject

class MainActivity : ComponentActivity() {

    private val voiceAnalyzer = LiveVoiceAnalyzer()
    private val httpClient = OkHttpClient()
    private var isRecording = false

    private lateinit var recordButton: Button
    private lateinit var statusText: TextView
    private lateinit var levelText: TextView
    private lateinit var transcriptText: TextView

    // Pre-configured with your VocaLaunch backend URL
    private val apiEndpoint = "https://your-vocalaunch-host/api/voice/analyze-audio"

    private val micPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            toggleRecording()
        } else {
            statusText.text = "Microphone permission is required for live voice commands."
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        recordButton = findViewById(R.id.btn_record)
        statusText = findViewById(R.id.txt_status)
        levelText = findViewById(R.id.txt_level)
        transcriptText = findViewById(R.id.txt_transcript)

        lifecycleScope.launch {
            voiceAnalyzer.amplitudeDb.collectLatest { db ->
                levelText.text = if (isRecording) "Input level: ${db.toInt()} dB" else "Standby"
            }
        }

        recordButton.setOnClickListener {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
                == PackageManager.PERMISSION_GRANTED
            ) {
                toggleRecording()
            } else {
                micPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
            }
        }
    }

    private fun toggleRecording() {
        if (isRecording) {
            isRecording = false
            voiceAnalyzer.stop()
            recordButton.text = "Tap to Speak"
            statusText.text = "Analyzing recorded voice..."
            return
        }

        isRecording = true
        recordButton.text = "Stop & Launch"
        statusText.text = "Listening live..."
        transcriptText.text = ""

        lifecycleScope.launch {
            val pcmBytes = voiceAnalyzer.recordUntilStop()
            val wavBytes = wrapPcmAsWav(pcmBytes, sampleRate = 16000)
            sendAudioToRouter(wavBytes)
        }
    }

    private fun sendAudioToRouter(wavBytes: ByteArray) {
        lifecycleScope.launch(Dispatchers.IO) {
            try {
                val appsArray = JSONArray()
                AppLauncher.installedRegistry.forEach { app ->
                    appsArray.put(JSONObject().apply {
                        put("id", app.id)
                        put("name", app.name)
                        put("packageName", app.packageName)
                        put("aliases", JSONArray(app.aliases))
                    })
                }

                val payload = JSONObject().apply {
                    put("audioBase64", Base64.encodeToString(wavBytes, Base64.NO_WRAP))
                    put("mimeType", "audio/wav")
                    put("apps", appsArray)
                }

                val request = Request.Builder()
                    .url(apiEndpoint)
                    .post(payload.toString().toRequestBody("application/json".toMediaType()))
                    .build()

                httpClient.newCall(request).execute().use { response ->
                    val body = response.body?.string() ?: "{}"
                    if (!response.isSuccessful) {
                        runOnUiThread {
                            statusText.text = "Server error (${response.code}). Check backend URL."
                        }
                        return@use
                    }

                    val json = JSONObject(body)
                    val params = json.optJSONObject("parameters")
                    val transcript = json.optString("transcript")
                    val spoken = json.optString("spokenResponse")
                    val cmd = ParsedVoiceCommand(
                        matchedAppId = json.optString("matchedAppId"),
                        action = json.optString("action", "open_app"),
                        query = params?.optString("query"),
                        destination = params?.optString("destination"),
                        message = params?.optString("message"),
                        durationSeconds = if (params?.has("durationSeconds") == true) params.optInt("durationSeconds") else null,
                        settingName = params?.optString("settingName")
                    )
                    runOnUiThread {
                        transcriptText.text = "\"$transcript\""
                        val launched = AppLauncher.execute(this@MainActivity, cmd)
                        statusText.text = if (launched) spoken else "Could not open app: ${cmd.matchedAppId}"
                    }
                }
            } catch (e: Exception) {
                runOnUiThread {
                    statusText.text = "Network error: ${e.localizedMessage ?: "unknown"}"
                }
            }
        }
    }

    private fun wrapPcmAsWav(pcmData: ByteArray, sampleRate: Int): ByteArray {
        val totalLen = pcmData.size + 36
        val byteRate = sampleRate * 2
        val header = ByteArray(44)
        header[0] = 'R'.code.toByte(); header[1] = 'I'.code.toByte()
        header[2] = 'F'.code.toByte(); header[3] = 'F'.code.toByte()
        header[4] = (totalLen and 0xff).toByte(); header[5] = ((totalLen shr 8) and 0xff).toByte()
        header[6] = ((totalLen shr 16) and 0xff).toByte(); header[7] = ((totalLen shr 24) and 0xff).toByte()
        header[8] = 'W'.code.toByte(); header[9] = 'A'.code.toByte()
        header[10] = 'V'.code.toByte(); header[11] = 'E'.code.toByte()
        header[12] = 'f'.code.toByte(); header[13] = 'm'.code.toByte()
        header[14] = 't'.code.toByte(); header[15] = ' '.code.toByte()
        header[16] = 16; header[20] = 1; header[22] = 1
        header[24] = (sampleRate and 0xff).toByte(); header[25] = ((sampleRate shr 8) and 0xff).toByte()
        header[28] = (byteRate and 0xff).toByte(); header[29] = ((byteRate shr 8) and 0xff).toByte()
        header[32] = 2; header[34] = 16
        header[36] = 'd'.code.toByte(); header[37] = 'a'.code.toByte()
        header[38] = 't'.code.toByte(); header[39] = 'a'.code.toByte()
        header[40] = (pcmData.size and 0xff).toByte(); header[41] = ((pcmData.size shr 8) and 0xff).toByte()
        header[42] = ((pcmData.size shr 16) and 0xff).toByte(); header[43] = ((pcmData.size shr 24) and 0xff).toByte()
        return header + pcmData
    }
}