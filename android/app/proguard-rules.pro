# Add project specific ProGuard rules here.
# By default, the flags in this file are appended to flags specified
# in /usr/local/Cellar/android-sdk/24.3.3/tools/proguard/proguard-android.txt
# You can edit the include path and order by changing the proguardFiles
# directive in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# Add any project specific keep options here:

# R8 is on for release (Play flags un-obfuscated bundles). Most libraries ship
# their own consumer rules; these cover the ones that don't or use reflection.

# react-native-image-crop-picker → uCrop
-dontwarn com.yalantis.ucrop**
-keep class com.yalantis.ucrop** { *; }
-keep interface com.yalantis.ucrop** { *; }

# Native modules / views looked up by name from JS and C++
-keep class com.facebook.react.turbomodule.** { *; }
-keep class com.facebook.jni.** { *; }
-keep class com.paicart.** { *; }

# Keep crash stack traces readable in Play Console (upload mapping.txt)
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# react-native-html-to-pdf → pdfbox-android. JPEG2000 decoding is an optional
# dependency it never ships; pdfbox also resolves fonts/filters reflectively.
-dontwarn com.gemalto.jp2.**
-keep class com.tom_roush.pdfbox.** { *; }
-keep class com.tom_roush.fontbox.** { *; }
