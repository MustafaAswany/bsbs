package com.aswany.bsbs;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** The whole game is the page in assets/; this activity only hosts it. */
public class MainActivity extends Activity {
    /** Releases of the game; a newer one than the installed version is offered inside the game. */
    private static final String RELEASES = "https://api.github.com/repos/MustafaAswany/bsbs/releases/latest";
    private static final String DOWNLOADS = "https://github.com/MustafaAswany/bsbs/releases/download/";

    private WebView web;
    private volatile String updateUrl; // set only from a release of our own repository
    private volatile boolean checking;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#f6dcc4"));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true); // progress and settings live in localStorage
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        s.setTextZoom(100);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setHapticFeedbackEnabled(false);
        web.setOnLongClickListener(v -> true); // no text-selection menu while holding a cat
        web.setWebViewClient(new WebViewClient());
        web.addJavascriptInterface(new Bridge(), "Android");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(window.bsbsBack&&window.bsbsBack())===true", handled -> {
            if (!"true".equals(handled)) finish();
        });
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    private String installed() {
        try {
            return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        } catch (Exception e) {
            return "0";
        }
    }

    /** True when version a is newer than b ("1.10.0" is newer than "1.9.3"). */
    static boolean newer(String a, String b) {
        String[] x = a.split("\\."), y = b.split("\\.");
        for (int i = 0; i < Math.max(x.length, y.length); i++) {
            int p = part(x, i), q = part(y, i);
            if (p != q) return p > q;
        }
        return false;
    }

    private static int part(String[] v, int i) {
        try {
            return i < v.length ? Integer.parseInt(v[i].replaceAll("[^0-9]", "")) : 0;
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    /** Asks GitHub for the latest release. Offline or any error: nothing happens, the game goes on. */
    private void lookForUpdate() {
        if (checking) return;
        checking = true;
        new Thread(() -> {
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection) new URL(RELEASES).openConnection();
                c.setConnectTimeout(8000);
                c.setReadTimeout(8000);
                c.setRequestProperty("Accept", "application/vnd.github+json");
                c.setRequestProperty("User-Agent", "Bsbs-Android");
                if (c.getResponseCode() != 200) return;
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                try (InputStream in = c.getInputStream()) {
                    byte[] buf = new byte[8192];
                    int n;
                    while ((n = in.read(buf)) > 0 && out.size() < 512 * 1024) out.write(buf, 0, n);
                }
                JSONObject rel = new JSONObject(out.toString("UTF-8"));
                final String version = rel.optString("tag_name", "").replaceFirst("^v", "");
                if (!version.matches("[0-9]+(\\.[0-9]+){0,3}") || !newer(version, installed())) return;
                JSONArray assets = rel.optJSONArray("assets");
                for (int i = 0; assets != null && i < assets.length(); i++) {
                    String url = assets.getJSONObject(i).optString("browser_download_url", "");
                    if (url.startsWith(DOWNLOADS) && url.endsWith(".apk")) {
                        updateUrl = url;
                        runOnUiThread(() -> web.evaluateJavascript("window.bsbsUpdate&&window.bsbsUpdate('" + version + "')", null));
                        return;
                    }
                }
            } catch (Exception ignored) {
                // no network, or an answer we do not understand
            } finally {
                if (c != null) c.disconnect();
                checking = false;
            }
        }).start();
    }

    private void paintBars(int color) {
        Window w = getWindow();
        w.setStatusBarColor(color);
        w.setNavigationBarColor(color);
        boolean light = (Color.red(color) * 299 + Color.green(color) * 587 + Color.blue(color) * 114) / 1000 > 150;
        int flags = 0;
        if (light) {
            flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            if (Build.VERSION.SDK_INT >= 26) flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        }
        w.getDecorView().setSystemUiVisibility(flags);
        web.setBackgroundColor(color);
    }

    private class Bridge {
        /** The page is ready: look for a newer version. */
        @JavascriptInterface
        public void ready() {
            lookForUpdate();
        }

        /** The player pressed the update button: the browser downloads the new APK. */
        @JavascriptInterface
        public void update() {
            final String url = updateUrl;
            if (url == null) return;
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                } catch (Exception ignored) {
                    // no browser on this phone
                }
            });
        }

        /** The page tells us the colour of the room so the system bars match it. */
        @JavascriptInterface
        public void bars(final String hex) {
            runOnUiThread(() -> {
                try {
                    paintBars(Color.parseColor(hex));
                } catch (IllegalArgumentException ignored) {
                    // not a colour: leave the bars as they are
                }
            });
        }
    }
}
