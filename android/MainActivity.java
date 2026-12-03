package app.gtaintel.mobile;

import android.Manifest;
import android.app.Activity;
import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.URLUtil;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.JavascriptInterface;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

public final class MainActivity extends Activity {
    private static final Set<String> ROUTES = new HashSet<>(Arrays.asList(
        "/", "/sign-in", "/workspace", "/scan", "/vehicles", "/garages", "/history", "/hub", "/settings", "/device-sign-in"
    ));
    private static final int DOWNLOAD_PERMISSION = 41;
    private WebView web;
    private Uri service;
    private String[] pendingDownload;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        try (BufferedReader file = new BufferedReader(new InputStreamReader(getAssets().open("origin.txt"), StandardCharsets.US_ASCII))) {
            service = Uri.parse(file.readLine());
        } catch (IOException | IllegalArgumentException error) {
            throw new IllegalStateException("GTA Intel server configuration is unavailable.", error);
        }
        if (!"https".equals(service.getScheme()) || service.getHost() == null) {
            throw new IllegalStateException("GTA Intel requires an HTTPS backend.");
        }

        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(19, 14, 38));
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.getSettings().setMixedContentMode(android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new DeviceAuthentication(), "GTADevice");
        web.setWebViewClient(new AppClient());
        web.setDownloadListener((url, userAgent, disposition, mime, length) -> download(url, userAgent, disposition, mime));
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            FrameLayout safeArea = new FrameLayout(this);
            safeArea.setBackgroundColor(Color.rgb(19, 14, 38));
            safeArea.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
            safeArea.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsets.CONSUMED;
            });
            setContentView(safeArea);
            safeArea.requestApplyInsets();
        } else {
            web.setFitsSystemWindows(true);
            setContentView(web);
        }
        if (state == null || web.restoreState(state) == null) web.loadUrl(service.toString() + "/");
    }

    private boolean sameOrigin(Uri uri) {
        return service.getScheme().equals(uri.getScheme())
            && service.getHost().equalsIgnoreCase(uri.getHost())
            && port(service) == port(uri) && uri.getUserInfo() == null;
    }

    public final class DeviceAuthentication {
        @JavascriptInterface public void openPasskeyBrowser(String requestId) {
            if (requestId == null || !requestId.matches("[a-f0-9]{32}")) return;
            openAuthenticationBrowser(service.buildUpon().path("/device-sign-in").appendQueryParameter("request", requestId).build());
        }
        @JavascriptInterface public void openPasskeySettings() {
            openAuthenticationBrowser(service.buildUpon().path("/settings").appendQueryParameter("security", "passkeys").build());
        }
    }

    private void openAuthenticationBrowser(Uri uri) {
        runOnUiThread(() -> {
            try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
            catch (android.content.ActivityNotFoundException error) {
                Toast.makeText(this, "Install or enable a browser to use passkeys.", Toast.LENGTH_LONG).show();
            }
        });
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (web != null) web.evaluateJavascript("window.dispatchEvent(new Event('focus'))", null);
    }

    private int port(Uri uri) { return uri.getPort() < 0 ? 443 : uri.getPort(); }

    private final class AppClient extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (sameOrigin(uri)) return false;
            if (request.isForMainFrame() && ("https".equals(uri.getScheme()) || "http".equals(uri.getScheme()))) {
                try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
                catch (android.content.ActivityNotFoundException error) {
                    Toast.makeText(MainActivity.this, "A browser is required to open this link.", Toast.LENGTH_SHORT).show();
                }
            }
            return true;
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (!sameOrigin(uri) || !"GET".equals(request.getMethod())) return null;
            String path = uri.getPath();
            if (path == null || path.contains("..") || path.indexOf('\\') >= 0) return null;
            String file;
            if (request.isForMainFrame() && ROUTES.contains(path)) file = "index.html";
            else if (path.startsWith("/assets/") || path.startsWith("/icons/")
                || path.startsWith("/review/") || path.startsWith("/poc-media/")
                || path.equals("/app.webmanifest")) file = path.substring(1);
            else return null;

            String type = mimeType(file);
            try {
                String encoding = type.startsWith("image/") ? null : "UTF-8";
                return new WebResourceResponse(type, encoding, getAssets().open("website/" + file));
            } catch (IOException missing) {
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not found",
                    java.util.Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
        }
    }

    private static String mimeType(String file) {
        if (file.endsWith(".html")) return "text/html";
        if (file.endsWith(".js")) return "application/javascript";
        if (file.endsWith(".css")) return "text/css";
        if (file.endsWith(".png")) return "image/png";
        if (file.endsWith(".webp")) return "image/webp";
        if (file.endsWith(".jpg") || file.endsWith(".jpeg")) return "image/jpeg";
        if (file.endsWith(".avif")) return "image/avif";
        if (file.endsWith(".webmanifest")) return "application/manifest+json";
        return "application/octet-stream";
    }

    private void download(String url, String userAgent, String disposition, String mime) {
        Uri uri = Uri.parse(url);
        if (!sameOrigin(uri) || uri.getPath() == null || !uri.getPath().matches("/api/(history|runs)/[^/]+/(pdf|json)")) return;
        if (Build.VERSION.SDK_INT <= 28 && checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
            pendingDownload = new String[] { url, userAgent, disposition, mime };
            requestPermissions(new String[] { Manifest.permission.WRITE_EXTERNAL_STORAGE }, DOWNLOAD_PERMISSION);
            return;
        }
        try {
            String type = uri.getPath().endsWith("/pdf") ? "application/pdf" : "application/json";
            String name = URLUtil.guessFileName(url, disposition, type).replaceAll("[^A-Za-z0-9._-]", "_");
            DownloadManager.Request request = new DownloadManager.Request(uri)
                .setTitle(name).setMimeType(type)
                .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name)
                .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            String cookies = CookieManager.getInstance().getCookie(url);
            if (cookies != null) request.addRequestHeader("Cookie", cookies);
            if (userAgent != null) request.addRequestHeader("User-Agent", userAgent);
            ((DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE)).enqueue(request);
            Toast.makeText(this, "Downloading report…", Toast.LENGTH_SHORT).show();
        } catch (RuntimeException failure) {
            Toast.makeText(this, "Report download could not start.", Toast.LENGTH_LONG).show();
        }
    }

    @Override public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] result) {
        super.onRequestPermissionsResult(requestCode, permissions, result);
        if (requestCode != DOWNLOAD_PERMISSION || pendingDownload == null) return;
        String[] download = pendingDownload;
        pendingDownload = null;
        if (result.length > 0 && result[0] == PackageManager.PERMISSION_GRANTED)
            download(download[0], download[1], download[2], download[3]);
        else Toast.makeText(this, "Storage permission is needed to save the report.", Toast.LENGTH_LONG).show();
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        web.saveState(state);
        super.onSaveInstanceState(state);
    }

    @Override public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override protected void onPause() {
        CookieManager.getInstance().flush();
        web.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
