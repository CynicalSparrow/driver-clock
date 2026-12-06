package io.github.cynicalsparrow.driverclock;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/**
 * A full-screen WebView showing the Driver Clock web app.
 *
 * The page is loaded from GitHub Pages, so app changes arrive without reinstalling, and the
 * page's service worker keeps it working offline. All of its data (localStorage) lives in this
 * app's private storage, where no browser can clear it.
 */
public class MainActivity extends Activity {

    static final String APP_URL = "https://cynicalsparrow.github.io/driver-clock/";
    private static final String APP_HOST = "cynicalsparrow.github.io";
    private static final String APP_PATH = "/driver-clock";
    private static final int REQ_FILE = 1;
    private static final int REQ_NOTIFICATIONS = 2;

    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private boolean showingOfflinePage;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Reminders.ensureChannel(this);

        web = new WebView(this);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setUserAgentString(s.getUserAgentString() + " DriverClockApp");

        web.addJavascriptInterface(new AppBridge(this), "AndroidApp");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (isAppUrl(u)) return false;
                // Anything else opens outside the app, so the bridge is only ever available
                // to the Driver Clock page itself.
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u));
                } catch (ActivityNotFoundException ignored) {
                }
                return true;
            }

            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                if (url != null && url.startsWith(APP_URL)) showingOfflinePage = false;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) showOfflinePage();
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                // Any file type: some file pickers don't recognise .json and would grey it out.
                Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("*/*");
                try {
                    startActivityForResult(pick, REQ_FILE);
                    return true;
                } catch (ActivityNotFoundException e) {
                    fileCallback = null;
                    return false;
                }
            }
        });

        if (savedInstanceState == null || web.restoreState(savedInstanceState) == null) web.loadUrl(APP_URL);
    }

    static boolean isAppUrl(Uri u) {
        return u != null && "https".equals(u.getScheme()) && APP_HOST.equals(u.getHost())
                && u.getPath() != null && u.getPath().startsWith(APP_PATH);
    }

    private void showOfflinePage() {
        String html = "<!doctype html><html><head><meta name='viewport' content='width=device-width,initial-scale=1'>"
                + "<style>body{background:#0f172a;color:#f8fafc;font-family:sans-serif;padding:32px 20px;text-align:center}"
                + "a{display:inline-block;margin-top:20px;background:#10b981;color:#052e16;padding:14px 28px;"
                + "border-radius:12px;font-weight:800;text-decoration:none}p{color:#94a3b8;line-height:1.5}</style></head>"
                + "<body><h2>Can't load Driver Clock</h2>"
                + "<p>The app needs an internet connection the first time it opens. After that it works offline.</p>"
                + "<a href='" + APP_URL + "'>Try again</a></body></html>";
        showingOfflinePage = true;
        web.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
    }

    void requestNotificationPermission() {
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIFICATIONS);
        } else {
            notifyPageStatusChanged();
        }
    }

    /** Lets the page refresh what it shows about reminders (e.g. after a permission prompt). */
    void notifyPageStatusChanged() {
        if (web != null) web.evaluateJavascript("window.appStatusChanged && window.appStatusChanged()", null);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == REQ_NOTIFICATIONS) notifyPageStatusChanged();
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_FILE && fileCallback != null) {
            Uri[] result = null;
            if (resultCode == RESULT_OK && data != null && data.getData() != null) result = new Uri[]{data.getData()};
            fileCallback.onReceiveValue(result);
            fileCallback = null;
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        // Back closes an open dialog in the page; otherwise the app goes to the background
        // (rather than closing) so it opens straight back where you were.
        web.evaluateJavascript("(window.appHandleBack && window.appHandleBack()) ? 'closed' : 'none'", value -> {
            if (!"\"closed\"".equals(value)) moveTaskToBack(true);
        });
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        if (showingOfflinePage) web.loadUrl(APP_URL);   // try again whenever the app comes back
        else notifyPageStatusChanged();
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    @Override
    protected void onDestroy() {
        if (fileCallback != null) {
            fileCallback.onReceiveValue(null);
            fileCallback = null;
        }
        web.destroy();
        super.onDestroy();
    }
}
