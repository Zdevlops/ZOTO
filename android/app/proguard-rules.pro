-keepclasseswithmembernames class * { native <methods>; }
-keep class com.zdevlops.zoto.** { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
