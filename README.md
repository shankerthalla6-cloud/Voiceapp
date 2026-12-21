# VocaLaunch Android App

Pre-configured with 20 apps and connected to:
`https://your-vocalaunch-host/api/voice/analyze-audio`

## Option A — Build APK in GitHub (No Android Studio needed)
1. Create a new GitHub repository and upload the contents of this folder.
2. Open the **Actions** tab and run **Build Android APK**.
3. Download `VocaLaunch-debug-apk` (`app-debug.apk`) directly to your Android phone and install it.

## Option B — Build APK locally in Android Studio
1. Open this folder in **Android Studio**.
2. Wait for Gradle sync to finish.
3. Click **Build > Build Bundle(s) / APK(s) > Build APK(s)**.
4. Transfer `app/build/outputs/apk/debug/app-debug.apk` to your phone and install it.
