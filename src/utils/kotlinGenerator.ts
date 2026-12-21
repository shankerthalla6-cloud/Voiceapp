import { AndroidAppRecord } from "../types";
import { ZipEntry } from "./zipBuilder";

export interface KotlinFileBundle {
  filename: string;
  language: string;
  description: string;
  content: string;
}

export function generateAndroidProjectFiles(
  apps: AndroidAppRecord[],
  backendUrl = "https://your-vocalaunch-host",
): KotlinFileBundle[] {
  const packageEntries = apps
    .map((app) => `        <package android:name="${app.packageName}" />`)
    .join("\n");

  const registryEntries = apps
    .map((app) => {
      const aliases = app.aliases.map((a) => `"${a.replace(/"/g, '\\"')}"`).join(", ");
      return `        AppTarget(\n            id = "${app.id}",\n            name = "${app.name.replace(/"/g, '\\"')}",\n            packageName = "${app.packageName}",\n            aliases = listOf(${aliases})\n        )`;
    })
    .join(",\n");

  const cleanBackend = backendUrl.replace(/\/+$/, "");

  const manifest = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="com.android.alarm.permission.SET_ALARM" />

    <!-- Required on Android 11+ (API 30+) to query and launch external apps -->
    <queries>
${packageEntries}
    </queries>

    <application
        android:allowBackup="true"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.VocaLaunch">

        <activity
            android:name=".MainActivity"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

    </application>
</manifest>`;

  const appLauncherKt = `package com.vocalaunch.app

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.AlarmClock
import android.provider.MediaStore
import android.provider.Settings

data class AppTarget(
    val id: String,
    val name: String,
    val packageName: String,
    val aliases: List<String>
)

data class ParsedVoiceCommand(
    val matchedAppId: String,
    val action: String,
    val query: String? = null,
    val destination: String? = null,
    val message: String? = null,
    val durationSeconds: Int? = null,
    val settingName: String? = null
)

object AppLauncher {

    val installedRegistry: List<AppTarget> = listOf(
${registryEntries}
    )

    fun execute(context: Context, command: ParsedVoiceCommand): Boolean {
        val target = installedRegistry.find { it.id == command.matchedAppId } ?: return false

        val intent: Intent? = when {
            command.action == "navigate" && !command.destination.isNullOrBlank() -> {
                Intent(Intent.ACTION_VIEW, Uri.parse("google.navigation:q=\${Uri.encode(command.destination)}")).apply {
                    setPackage(target.packageName)
                }
            }
            command.action == "set_timer" && command.durationSeconds != null -> {
                Intent(AlarmClock.ACTION_SET_TIMER).apply {
                    putExtra(AlarmClock.EXTRA_LENGTH, command.durationSeconds)
                    putExtra(AlarmClock.EXTRA_SKIP_UI, false)
                }
            }
            command.action == "take_photo" -> {
                Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA)
            }
            command.action == "toggle_setting" -> {
                val settingAction = when {
                    command.settingName?.contains("wifi", true) == true -> Settings.ACTION_WIFI_SETTINGS
                    command.settingName?.contains("bluetooth", true) == true -> Settings.ACTION_BLUETOOTH_SETTINGS
                    command.settingName?.contains("display", true) == true -> Settings.ACTION_DISPLAY_SETTINGS
                    else -> Settings.ACTION_SETTINGS
                }
                Intent(settingAction)
            }
            command.action == "send_message" && target.id == "whatsapp" -> {
                Intent(Intent.ACTION_VIEW, Uri.parse("whatsapp://send?text=\${Uri.encode(command.message ?: "")}")).apply {
                    setPackage(target.packageName)
                }
            }
            command.action == "play_media" && target.id == "spotify" && !command.query.isNullOrBlank() -> {
                Intent(Intent.ACTION_VIEW, Uri.parse("spotify:search:\${Uri.encode(command.query)}")).apply {
                    setPackage(target.packageName)
                }
            }
            else -> context.packageManager.getLaunchIntentForPackage(target.packageName)
        }

        return try {
            intent?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)?.let {
                context.startActivity(it)
                true
            } ?: false
        } catch (e: Exception) {
            context.packageManager.getLaunchIntentForPackage(target.packageName)?.let {
                it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(it)
                true
            } ?: false
        }
    }
}`;

  const voiceRecorderKt = `package com.vocalaunch.app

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
}`;

  const mainActivityKt = `package com.vocalaunch.app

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
    private val apiEndpoint = "${cleanBackend}/api/voice/analyze-audio"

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
                levelText.text = if (isRecording) "Input level: \${db.toInt()} dB" else "Standby"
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
                            statusText.text = "Server error (\${response.code}). Check backend URL."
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
                        transcriptText.text = "\\"$transcript\\""
                        val launched = AppLauncher.execute(this@MainActivity, cmd)
                        statusText.text = if (launched) spoken else "Could not open app: \${cmd.matchedAppId}"
                    }
                }
            } catch (e: Exception) {
                runOnUiThread {
                    statusText.text = "Network error: \${e.localizedMessage ?: "unknown"}"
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
}`;

  return [
    {
      filename: "AndroidManifest.xml",
      language: "xml",
      description: "Microphone permissions and Android 11+ package visibility queries for your app registry.",
      content: manifest,
    },
    {
      filename: "AppLauncher.kt",
      language: "kotlin",
      description: "Resolves parsed Gemini intents into native Android Intent launches with fallback handling.",
      content: appLauncherKt,
    },
    {
      filename: "LiveVoiceAnalyzer.kt",
      language: "kotlin",
      description: "Captures live 16kHz PCM microphone audio with real-time dB amplitude monitoring.",
      content: voiceRecorderKt,
    },
    {
      filename: "MainActivity.kt",
      language: "kotlin",
      description: "Full Android UI wiring live mic recording, Gemini routing, and instant native app launch.",
      content: mainActivityKt,
    },
  ];
}

export function buildAndroidStudioZipEntries(
  apps: AndroidAppRecord[],
  backendUrl: string,
): ZipEntry[] {
  const kotlinFiles = generateAndroidProjectFiles(apps, backendUrl);
  const manifest = kotlinFiles[0].content;
  const appLauncherKt = kotlinFiles[1].content;
  const liveVoiceAnalyzerKt = kotlinFiles[2].content;
  const mainActivityKt = kotlinFiles[3].content;

  return [
    {
      path: "VocaLaunch-Android/settings.gradle.kts",
      content: `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "VocaLaunch"
include(":app")
`,
    },
    {
      path: "VocaLaunch-Android/build.gradle.kts",
      content: `plugins {
    id("com.android.application") version "8.5.2" apply false
    id("org.jetbrains.kotlin.android") version "1.9.24" apply false
}
`,
    },
    {
      path: "VocaLaunch-Android/gradle.properties",
      content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
`,
    },
    {
      path: "VocaLaunch-Android/app/build.gradle.kts",
      content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.vocalaunch.app"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.vocalaunch.app"
        minSdk = 26
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.4")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.8.1")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
}
`,
    },
    {
      path: "VocaLaunch-Android/app/src/main/AndroidManifest.xml",
      content: manifest,
    },
    {
      path: "VocaLaunch-Android/app/src/main/java/com/vocalaunch/app/AppLauncher.kt",
      content: appLauncherKt,
    },
    {
      path: "VocaLaunch-Android/app/src/main/java/com/vocalaunch/app/LiveVoiceAnalyzer.kt",
      content: liveVoiceAnalyzerKt,
    },
    {
      path: "VocaLaunch-Android/app/src/main/java/com/vocalaunch/app/MainActivity.kt",
      content: mainActivityKt,
    },
    {
      path: "VocaLaunch-Android/app/src/main/res/layout/activity_main.xml",
      content: `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:gravity="center"
    android:padding="28dp"
    android:background="#F6F7F8">

    <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="@string/app_name"
        android:textSize="28sp"
        android:textStyle="bold"
        android:textColor="#111318" />

    <TextView
        android:id="@+id/txt_status"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="12dp"
        android:gravity="center"
        android:text="Tap below and speak a natural command."
        android:textSize="15sp"
        android:textColor="#5A6270" />

    <TextView
        android:id="@+id/txt_level"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="24dp"
        android:fontFamily="monospace"
        android:text="Standby"
        android:textSize="13sp"
        android:textColor="#D94826" />

    <Button
        android:id="@+id/btn_record"
        android:layout_width="match_parent"
        android:layout_height="60dp"
        android:layout_marginTop="28dp"
        android:text="Tap to Speak"
        android:textAllCaps="false"
        android:textSize="16sp"
        android:textColor="#FFFFFF"
        android:backgroundTint="#D94826" />

    <TextView
        android:id="@+id/txt_transcript"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="24dp"
        android:gravity="center"
        android:text=""
        android:textSize="16sp"
        android:textColor="#111318" />

</LinearLayout>
`,
    },
    {
      path: "VocaLaunch-Android/app/src/main/res/values/strings.xml",
      content: `<resources>
    <string name="app_name">VocaLaunch</string>
</resources>
`,
    },
    {
      path: "VocaLaunch-Android/app/src/main/res/values/themes.xml",
      content: `<resources>
    <style name="Theme.VocaLaunch" parent="Theme.Material3.DayNight.NoActionBar">
        <item name="colorPrimary">#D94826</item>
    </style>
</resources>
`,
    },
    {
      path: "VocaLaunch-Android/.github/workflows/build-apk.yml",
      content: `name: Build Android APK

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 17

      - name: Set up Gradle
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: 8.7

      - name: Build Debug APK
        run: gradle assembleDebug --no-daemon

      - name: Upload APK artifact
        uses: actions/upload-artifact@v4
        with:
          name: VocaLaunch-debug-apk
          path: app/build/outputs/apk/debug/app-debug.apk
`,
    },
    {
      path: "VocaLaunch-Android/README.md",
      content: `# VocaLaunch Android App

Pre-configured with ${apps.length} apps and connected to:
\`${backendUrl.replace(/\/+$/, "")}/api/voice/analyze-audio\`

## Option A — Build APK in GitHub (No Android Studio needed)
1. Create a new GitHub repository and upload the contents of this folder.
2. Open the **Actions** tab and run **Build Android APK**.
3. Download \`VocaLaunch-debug-apk\` (\`app-debug.apk\`) directly to your Android phone and install it.

## Option B — Build APK locally in Android Studio
1. Open this folder in **Android Studio**.
2. Wait for Gradle sync to finish.
3. Click **Build > Build Bundle(s) / APK(s) > Build APK(s)**.
4. Transfer \`app/build/outputs/apk/debug/app-debug.apk\` to your phone and install it.
`,
    },
  ];
}
