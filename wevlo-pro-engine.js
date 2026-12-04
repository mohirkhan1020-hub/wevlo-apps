// ====================================================================
// WEVLO CORE PRO ENGINE (TEMPLATES + JSZIP EXPORT + CLOUD BUILD)
// ====================================================================
const WEVLO_TEMPLATES = {
  java_native: { name: "Java Native Pro", desc: "Complete Java Android project with OTA update" },
  webview_pro: { name: "WebView Pro", desc: "Pull-to-refresh & offline support" },
  kotlin_modern: { name: "Kotlin Modern Starter", desc: "Modern Kotlin Coroutines template" },
  python_kivy: { name: "Python Kivy Mobile", desc: "Android APK with Python" }
};

async function exportFullAndroidZip() {
  if (typeof JSZip === "undefined") {
    alert("JSZip loading...");
    return;
  }
  const zip = new JSZip();
  const st = window.state;
  const activeProj = st?.projects?.find((p) => p.id === st.activeProjectId) || st?.projects?.[0];

  if (activeProj) {
    const pkg = activeProj.pkgName || "com.wevlo.app";
    const pkgPath = pkg.replace(/\./g, "/");
    const appName = activeProj.appName || activeProj.name || "WevloApp";
    const verName = activeProj.versionName || "1.0.0";
    const verCode = activeProj.versionCode || 1;
    const fullHtml = `<!DOCTYPE html><html><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"><title>${appName}</title><style>${activeProj.css || ""}</style></head><body>${activeProj.html || ""}<script>${activeProj.js || ""}<\/script></body></html>`;

    zip.file("version.json", JSON.stringify({ versionCode: verCode, versionName: verName, appName }, null, 2));
    zip.file("www/index.html", fullHtml);
    zip.file(`app/src/main/java/${pkgPath}/MainActivity.java`, `package ${pkg};\nimport android.app.Activity;\nimport android.os.Bundle;\nimport android.webkit.WebView;\npublic class MainActivity extends Activity {\n  @Override protected void onCreate(Bundle b) {\n    super.onCreate(b);\n    WebView w = new WebView(this);\n    w.getSettings().setJavaScriptEnabled(true);\n    w.getSettings().setDomStorageEnabled(true);\n    w.loadUrl("file:///android_asset/index.html");\n    setContentView(w);\n  }\n}`);
    zip.file("app/src/main/assets/index.html", fullHtml);
    zip.file("app/src/main/AndroidManifest.xml", `<?xml version="1.0" encoding="utf-8"?><manifest xmlns:android="http://schemas.android.com/apk/res/android"><uses-permission android:name="android.permission.INTERNET"/><application android:label="${appName}" android:usesCleartextTraffic="true"><activity android:name=".MainActivity" android:exported="true"><intent-filter><action android:name="android.intent.action.MAIN"/><category android:name="android.intent.category.LAUNCHER"/></intent-filter></activity></application></manifest>`);
    zip.file("app/build.gradle", `plugins { id 'com.android.application' }\nandroid {\n  namespace '${pkg}'\n  compileSdk 34\n  defaultConfig { applicationId "${pkg}"; minSdk 24; targetSdk 34; versionCode ${verCode}; versionName "${verName}" }\n}`);
    zip.file("settings.gradle", `rootProject.name = "${appName.replace(/[^a-zA-Z0-9_-]/g, "") || "WevloApp"}"\ninclude ':app'`);
  } else {
    zip.file("app/src/main/java/com/wevlo/app/MainActivity.java", "package com.wevlo.app;\nimport android.app.Activity;\npublic class MainActivity extends Activity {}");
    zip.file("app/src/main/AndroidManifest.xml", '<?xml version="1.0" encoding="utf-8"?><manifest xmlns:android="http://schemas.android.com/apk/res/android"><application android:label="WevloApp"></application></manifest>');
    zip.file("app/build.gradle", "plugins { id 'com.android.application' }\nandroid { namespace 'com.wevlo.app'; compileSdk 34 }");
    zip.file("settings.gradle", 'rootProject.name = "WevloApp"\ninclude ":app"');
  }

  const blob = await zip.generateAsync({ type: "blob" });
  saveAs(blob, `${(activeProj?.name || "wevlo_android_project").toLowerCase().replace(/[^a-z0-9]/g, "_")}.zip`);
  if (window.showToast) window.showToast("✔ সম্পূর্ণ Android Studio Project (.ZIP) ডাউনলোড হয়েছে!", "success");
}

function openCloudBuildTerminal() {
  if (window.state?.selectedGhRepo && window.resumeGithubIde) {
    window.state.ghMobileTab = "build";
    window.resumeGithubIde();
  } else if (window.navigate) {
    window.navigate("#/github-build");
  }
}

function openTemplateSelectorModal() {
  if (window.navigate) {
    window.navigate("#/templates");
  } else {
    const list = Object.values(WEVLO_TEMPLATES).map((t) => `• ${t.name} (${t.desc})`).join("\n");
    alert("📦 রেডিমেড স্টার্টার টেমপ্লেটসমূহ:\n" + list);
  }
}
