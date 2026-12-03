package br.sergio.brasileiraodebanco;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.WebView;

public class GameActivity extends Activity {
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        WebView game = new WebView(this);
        game.setBackgroundColor(0xfff0f3ee);
        game.setOnApplyWindowInsetsListener((view, insets) -> {
            if (android.os.Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets bars = insets.getInsets(
                    android.view.WindowInsets.Type.systemBars()
                    | android.view.WindowInsets.Type.displayCutout()
                );
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            }
            return insets;
        });
        game.getSettings().setJavaScriptEnabled(true);
        game.getSettings().setDomStorageEnabled(true);
        // The local game starts commentary only after the player enables sound.
        game.getSettings().setMediaPlaybackRequiresUserGesture(false);
        game.getSettings().setAllowFileAccess(false);
        setContentView(game);
        game.loadUrl("file:///android_asset/index.html");
    }
}
