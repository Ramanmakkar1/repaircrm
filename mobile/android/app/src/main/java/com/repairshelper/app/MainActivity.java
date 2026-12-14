package com.repairshelper.app;

import android.app.DownloadManager;
import android.content.Context;
import android.content.res.Configuration;
import android.graphics.Canvas;
import android.graphics.ColorFilter;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
import android.webkit.WebBackForwardList;
import android.webkit.WebHistoryItem;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.OnBackPressedCallback;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import com.getcapacitor.WebViewListener;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class MainActivity extends BridgeActivity {

    /**
     * Screens where Android's back button leaves the app instead of going back
     * in the WebView: the shop's home (HOME_PATH in lib/prefs.ts) and sign-in.
     * Going "back" from home would only reach /login, which sends a signed-in
     * person straight home again.
     */
    private static final String[] ROOT_PATHS = { "/", "/counter", "/login" };

    /**
     * Run on back: if a Radix layer is open (dialog, sheet, menu, select,
     * popover), close it the way its own Escape handling does. "true" if one was.
     */
    private static final String CLOSE_LAYER_JS =
        "(function(){var open=document.querySelector('[role=dialog][data-state=open],[role=alertdialog][data-state=open]," +
        "[role=menu][data-state=open],[role=listbox][data-state=open],[data-radix-popper-content-wrapper] [data-state=open]');" +
        "if(!open)return false;var t=document.activeElement||document.body;" +
        "t.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',keyCode:27,which:27,bubbles:true,cancelable:true}));" +
        "return true;})()";

    /**
     * Reports the colours at the top and bottom edges of the page to the shell
     * (RepairsHelperShell.bars), now and whenever the theme or the screen
     * changes, so the status and navigation bars match the page and their icons
     * stay legible.
     */
    private static final String BARS_JS =
        "(function(){if(!window.RepairsHelperShell)return;" +
        "function bg(x,y){var e=document.elementFromPoint(x,y);while(e){var c=getComputedStyle(e).backgroundColor;" +
        "if(c&&c!=='transparent'&&!/^rgba\\(.*,\\s*0\\)$/.test(c))return c;e=e.parentElement;}" +
        "return getComputedStyle(document.body||document.documentElement).backgroundColor;}" +
        "function send(){try{var d=document.documentElement,t=d.dataset.theme;" +
        "var dark=t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);" +
        "var w=innerWidth/2;RepairsHelperShell.bars(bg(w,1),bg(w,innerHeight-1),dark);}catch(e){}}" +
        "window.__rhBars=function(){requestAnimationFrame(send);setTimeout(send,400);};" +
        "if(!window.__rhBarsWatch){window.__rhBarsWatch=1;" +
        "new MutationObserver(window.__rhBars).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','class']});" +
        "matchMedia('(prefers-color-scheme: dark)').addEventListener('change',window.__rhBars);" +
        "addEventListener('popstate',window.__rhBars);" +
        "['pushState','replaceState'].forEach(function(k){var f=history[k];history[k]=function(){var r=f.apply(this,arguments);window.__rhBars();return r;};});}" +
        "window.__rhBars();})()";

    private static final Pattern RGB = Pattern.compile("rgba?\\(\\s*(\\d+)[,\\s]+(\\d+)[,\\s]+(\\d+)(?:[,/\\s]+([\\d.]+))?\\s*\\)");

    private final BarsBackground barsBackground = new BarsBackground();

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WebView webView = bridge.getWebView();

        // Capacitor puts the bundled "No internet" page (server.errorPath) over any
        // page that answers with an HTTP error, so a 404 would claim the phone is
        // offline. The site has its own pages for 4xx answers. A 5xx (the server
        // down, Cloudflare answering for it) still gets the offline page and its
        // Try again, as does a connection that fails outright (onReceivedError).
        bridge.setWebViewClient(
            new BridgeWebViewClient(bridge) {
                @Override
                public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse errorResponse) {
                    if (request.isForMainFrame() && errorResponse.getStatusCode() < 500) return;
                    super.onReceivedHttpError(view, request, errorResponse);
                }
            }
        );

        installBackHandling(webView);
        installSystemBarColours(webView);
        installDownloads(webView);
    }

    // ---------------------------------------------------------------- back

    /**
     * Android back: close an open dialog or menu first, then go back through the
     * WebView's history, and from home, sign-in or the offline screen leave the
     * app (to the background, as Android does for launcher activities).
     * Capacitor's App plugin alone swallowed back on the first screen.
     * Registered after the plugin's handler, so this one runs.
     */
    private void installBackHandling(WebView webView) {
        getOnBackPressedDispatcher()
            .addCallback(
                this,
                new OnBackPressedCallback(true) {
                    @Override
                    public void handleOnBackPressed() {
                        webView.evaluateJavascript(CLOSE_LAYER_JS, (closed) -> {
                            if ("true".equals(closed)) return;
                            int steps = stepsBack(webView);
                            if (steps == 0) {
                                moveTaskToBack(true);
                            } else {
                                webView.goBackOrForward(-steps);
                            }
                        });
                    }
                }
            );
    }

    /**
     * How far back to go, or 0 to leave the app. Entries with the same address
     * as this one are skipped (closing a ticket's quick view replaces
     * /tickets?open=… with /tickets, leaving two /tickets in a row). Leave from a
     * root screen, and also when the page before is one: after sign-in /counter
     * forwards to the person's real home (POS or repairs), so going back to
     * /counter or /login would only bounce them forward again.
     */
    private static int stepsBack(WebView webView) {
        String here = webView.getUrl();
        if (isRootScreen(here)) return 0;
        WebBackForwardList history = webView.copyBackForwardList();
        for (int i = history.getCurrentIndex() - 1; i >= 0; i--) {
            WebHistoryItem item = history.getItemAtIndex(i);
            String url = item == null ? null : item.getUrl();
            if (url != null && url.equals(here)) continue;
            return isRootScreen(url) ? 0 : history.getCurrentIndex() - i;
        }
        return 0;
    }

    static boolean isRootScreen(@Nullable String url) {
        if (url == null) return true;
        Uri uri = Uri.parse(url);
        String host = uri.getHost();
        // The bundled offline page is served from the app's own https://localhost.
        if (host == null || host.equals("localhost")) return true;
        String path = uri.getPath();
        if (path == null || path.isEmpty()) path = "/";
        if (path.length() > 1 && path.endsWith("/")) path = path.substring(0, path.length() - 1);
        for (String root : ROOT_PATHS) {
            if (root.equals(path)) return true;
        }
        return false;
    }

    // ---------------------------------------------------------- system bars

    /**
     * On WebViews older than Chromium 140, Capacitor keeps the page between the
     * bars and paints the window behind them in the system theme, so a light
     * page on a phone in dark mode got a dark status bar with dark icons. The
     * page reports its edge colours instead (BARS_JS) and the bars follow them.
     * On newer WebViews the page is drawn behind the bars itself and only the
     * icon colour matters, which this keeps in step too.
     */
    private void installSystemBarColours(WebView webView) {
        getWindow().getDecorView().setBackground(barsBackground);
        webView.addJavascriptInterface(new ShellInterface(), "RepairsHelperShell");
        bridge.addWebViewListener(
            new WebViewListener() {
                @Override
                public void onPageCommitVisible(WebView view, String url) {
                    view.evaluateJavascript(BARS_JS, null);
                }

                @Override
                public void onPageLoaded(WebView view) {
                    view.evaluateJavascript(BARS_JS, null);
                }
            }
        );
    }

    @Override
    public void onConfigurationChanged(@NonNull Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        // Capacitor's SystemBars resets the bars to the system theme on a
        // configuration change (dark mode, rotation); the page's colours go back after it.
        WebView webView = bridge != null ? bridge.getWebView() : null;
        if (webView != null) {
            webView.postDelayed(() -> webView.evaluateJavascript("window.__rhBars&&window.__rhBars()", null), 250);
        }
    }

    /** Exposed to the page as window.RepairsHelperShell. Takes colours only. */
    private final class ShellInterface {

        @JavascriptInterface
        public void bars(String top, String bottom, boolean dark) {
            int fallback = dark ? 0xFF0B0C0E : 0xFFFFFFFF;
            int topColor = parseColor(top, fallback);
            int bottomColor = parseColor(bottom, fallback);
            runOnUiThread(() -> applyBars(topColor, bottomColor));
        }
    }

    private void applyBars(int topColor, int bottomColor) {
        View decor = getWindow().getDecorView();
        if (decor.getBackground() != barsBackground) decor.setBackground(barsBackground);
        barsBackground.set(topColor, bottomColor, decor.getPaddingTop());
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(getWindow(), decor);
        controller.setAppearanceLightStatusBars(isLight(topColor));
        controller.setAppearanceLightNavigationBars(isLight(bottomColor));
    }

    static int parseColor(@Nullable String css, int fallback) {
        if (css == null) return fallback;
        Matcher m = RGB.matcher(css.trim().toLowerCase(Locale.US));
        if (!m.matches()) return fallback;
        String alpha = m.group(4);
        if (alpha != null && Float.parseFloat(alpha) < 0.5f) return fallback;
        int r = Math.min(255, Integer.parseInt(m.group(1)));
        int g = Math.min(255, Integer.parseInt(m.group(2)));
        int b = Math.min(255, Integer.parseInt(m.group(3)));
        return 0xFF000000 | (r << 16) | (g << 8) | b;
    }

    static boolean isLight(int color) {
        int r = (color >> 16) & 0xFF;
        int g = (color >> 8) & 0xFF;
        int b = color & 0xFF;
        return (0.299 * r + 0.587 * g + 0.114 * b) > 150;
    }

    /**
     * The window background behind the bars: the page's top colour under the
     * status bar, its bottom colour under the navigation bar (and keyboard gap).
     */
    private static final class BarsBackground extends Drawable {

        private final Paint paint = new Paint();
        private int top = 0xFFFFFFFF;
        private int bottom = 0xFFFFFFFF;
        private int topHeight;

        void set(int topColor, int bottomColor, int topPx) {
            top = topColor;
            bottom = bottomColor;
            topHeight = topPx;
            invalidateSelf();
        }

        @Override
        public void draw(@NonNull Canvas canvas) {
            int w = getBounds().width();
            int h = getBounds().height();
            int split = topHeight > 0 ? topHeight : h / 2;
            paint.setColor(top);
            canvas.drawRect(0, 0, w, split, paint);
            paint.setColor(bottom);
            canvas.drawRect(0, split, w, h, paint);
        }

        @Override
        public void setAlpha(int alpha) {}

        @Override
        public void setColorFilter(@Nullable ColorFilter colorFilter) {}

        @Override
        public int getOpacity() {
            return PixelFormat.OPAQUE;
        }
    }

    // ------------------------------------------------------------ downloads

    /**
     * The Android WebView does nothing with a download. Known download paths
     * already open in the browser tab (NATIVE_BROWSER_PATHS, native-bridge.tsx);
     * any other link that turns out to be a file is saved to Downloads here,
     * with this session's cookies so signed-in files work.
     */
    private void installDownloads(WebView webView) {
        webView.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) -> {
            Uri uri = Uri.parse(url);
            String scheme = uri.getScheme();
            if (!"https".equals(scheme) && !"http".equals(scheme)) {
                Toast.makeText(this, R.string.download_unsupported, Toast.LENGTH_LONG).show();
                return;
            }
            try {
                String fileName = URLUtil.guessFileName(url, contentDisposition, mimeType);
                DownloadManager.Request request = new DownloadManager.Request(uri)
                    .setMimeType(mimeType)
                    .setTitle(fileName)
                    .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                // Android 10+ writes to Downloads without a storage permission. Older
                // versions keep it in the download manager's own folder (opened from
                // the notification), so the app needs no storage permission at all.
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName);
                }
                String cookies = CookieManager.getInstance().getCookie(url);
                if (cookies != null) request.addRequestHeader("Cookie", cookies);
                request.addRequestHeader("User-Agent", userAgent);
                DownloadManager manager = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                manager.enqueue(request);
                Toast.makeText(this, getString(R.string.download_started, fileName), Toast.LENGTH_SHORT).show();
            } catch (RuntimeException e) {
                Toast.makeText(this, R.string.download_failed, Toast.LENGTH_LONG).show();
            }
        });
    }
}
