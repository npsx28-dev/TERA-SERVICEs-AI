# Add project specific ProGuard rules here.
# By default, the active ProGuard rules are in proguard-android-optimize.txt.

# Keep Firebase classes from being obfuscated
-keep class com.google.firebase.** { *; }

# Keep AndroidX WebKit classes
-keep class androidx.webkit.** { *; }

# Keep play services classes
-keep class com.google.android.gms.** { *; }
