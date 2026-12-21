package com.vocalaunch.app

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
        AppTarget(
            id = "maps",
            name = "Google Maps",
            packageName = "com.google.android.apps.maps",
            aliases = listOf("maps", "navigation", "directions", "gps", "take me to", "route", "coffee nearby")
        ),
        AppTarget(
            id = "spotify",
            name = "Spotify",
            packageName = "com.spotify.music",
            aliases = listOf("spotify", "music", "songs", "playlist", "podcast", "play music", "beats")
        ),
        AppTarget(
            id = "whatsapp",
            name = "WhatsApp",
            packageName = "com.whatsapp",
            aliases = listOf("whatsapp", "wa", "chat", "ping", "voice note")
        ),
        AppTarget(
            id = "camera",
            name = "Camera",
            packageName = "com.google.android.GoogleCamera",
            aliases = listOf("camera", "photo", "selfie", "picture", "snap", "scan receipt", "record video")
        ),
        AppTarget(
            id = "youtube",
            name = "YouTube",
            packageName = "com.google.android.youtube",
            aliases = listOf("youtube", "yt", "video", "watch", "tutorial")
        ),
        AppTarget(
            id = "messages",
            name = "Messages",
            packageName = "com.google.android.apps.messaging",
            aliases = listOf("messages", "sms", "text", "send a text", "dm")
        ),
        AppTarget(
            id = "phone",
            name = "Phone",
            packageName = "com.google.android.dialer",
            aliases = listOf("phone", "dialer", "call", "ring", "voice call")
        ),
        AppTarget(
            id = "gmail",
            name = "Gmail",
            packageName = "com.google.android.gm",
            aliases = listOf("gmail", "email", "mail", "inbox", "compose email")
        ),
        AppTarget(
            id = "clock",
            name = "Clock",
            packageName = "com.google.android.deskclock",
            aliases = listOf("clock", "alarm", "timer", "wake me up", "countdown", "stopwatch")
        ),
        AppTarget(
            id = "calendar",
            name = "Calendar",
            packageName = "com.google.android.calendar",
            aliases = listOf("calendar", "schedule", "agenda", "meeting", "events")
        ),
        AppTarget(
            id = "chrome",
            name = "Chrome",
            packageName = "com.android.chrome",
            aliases = listOf("chrome", "browser", "web", "google", "search the web", "look up")
        ),
        AppTarget(
            id = "calculator",
            name = "Calculator",
            packageName = "com.google.android.calculator",
            aliases = listOf("calculator", "calc", "math", "calculate", "tip", "percent")
        ),
        AppTarget(
            id = "notes",
            name = "Keep Notes",
            packageName = "com.google.android.keep",
            aliases = listOf("notes", "keep", "note", "write down", "memo", "checklist", "reminder list")
        ),
        AppTarget(
            id = "settings",
            name = "Settings",
            packageName = "com.android.settings",
            aliases = listOf("settings", "wifi", "bluetooth", "brightness", "display", "battery", "sound")
        ),
        AppTarget(
            id = "photos",
            name = "Google Photos",
            packageName = "com.google.android.apps.photos",
            aliases = listOf("photos", "gallery", "pictures", "album", "screenshots")
        ),
        AppTarget(
            id = "uber",
            name = "Uber",
            packageName = "com.ubercab",
            aliases = listOf("uber", "cab", "ride", "taxi", "car", "airport ride")
        ),
        AppTarget(
            id = "weather",
            name = "Weather",
            packageName = "com.google.android.apps.weather",
            aliases = listOf("weather", "forecast", "temperature", "rain", "umbrella")
        ),
        AppTarget(
            id = "instagram",
            name = "Instagram",
            packageName = "com.instagram.android",
            aliases = listOf("instagram", "insta", "ig", "reels", "stories")
        ),
        AppTarget(
            id = "contacts",
            name = "Contacts",
            packageName = "com.google.android.contacts",
            aliases = listOf("contacts", "address book", "phonebook", "find number")
        ),
        AppTarget(
            id = "slack",
            name = "Slack",
            packageName = "com.Slack",
            aliases = listOf("slack", "work chat", "team message", "channel")
        )
    )

    fun execute(context: Context, command: ParsedVoiceCommand): Boolean {
        val target = installedRegistry.find { it.id == command.matchedAppId } ?: return false

        val intent: Intent? = when {
            command.action == "navigate" && !command.destination.isNullOrBlank() -> {
                Intent(Intent.ACTION_VIEW, Uri.parse("google.navigation:q=${Uri.encode(command.destination)}")).apply {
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
                Intent(Intent.ACTION_VIEW, Uri.parse("whatsapp://send?text=${Uri.encode(command.message ?: "")}")).apply {
                    setPackage(target.packageName)
                }
            }
            command.action == "play_media" && target.id == "spotify" && !command.query.isNullOrBlank() -> {
                Intent(Intent.ACTION_VIEW, Uri.parse("spotify:search:${Uri.encode(command.query)}")).apply {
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
}