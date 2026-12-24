package com.watcodes.electriccats;

import android.content.Context;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.core.review.ReviewManager;
import com.google.android.play.core.review.ReviewManagerFactory;

/**
 * Haptics and the Play rating prompt: the Android half of FeedbackPlugin.swift,
 * with the same method names, so the JS side (src/ui/feedback.ts and
 * src/platform/review.ts) never has to know which phone it is on.
 *
 * Every method resolves even when it does nothing: haptics are decoration, and
 * Google decides on its own whether a review request actually shows.
 */
@CapacitorPlugin(name = "Feedback")
public class FeedbackPlugin extends Plugin {

    @PluginMethod
    public void impact(PluginCall call) {
        switch (call.getString("style", "light")) {
            case "heavy" -> buzz(VibrationEffect.EFFECT_HEAVY_CLICK, 28);
            case "medium", "rigid" -> buzz(VibrationEffect.EFFECT_CLICK, 18);
            default -> buzz(VibrationEffect.EFFECT_TICK, 10);
        }
        call.resolve();
    }

    @PluginMethod
    public void notification(PluginCall call) {
        buzz(VibrationEffect.EFFECT_DOUBLE_CLICK, 30);
        call.resolve();
    }

    @PluginMethod
    public void selection(PluginCall call) {
        buzz(VibrationEffect.EFFECT_TICK, 8);
        call.resolve();
    }

    /** Resolves once the request is made; Play never says whether a card appeared. */
    @PluginMethod
    public void requestReview(PluginCall call) {
        ReviewManager manager = ReviewManagerFactory.create(getContext());
        manager.requestReviewFlow().addOnCompleteListener(task -> {
            if (task.isSuccessful() && getActivity() != null) manager.launchReviewFlow(getActivity(), task.getResult());
            call.resolve();
        });
    }

    /** The phone's own tuned effect where it has one (Android 10+), a short buzz where it doesn't. */
    @SuppressWarnings("deprecation") // getSystemService(VIBRATOR_SERVICE) still works everywhere we run
    private void buzz(int effect, long fallbackMs) {
        Vibrator v = (Vibrator) getContext().getSystemService(Context.VIBRATOR_SERVICE);
        if (v == null || !v.hasVibrator()) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) v.vibrate(VibrationEffect.createPredefined(effect));
        else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) v.vibrate(VibrationEffect.createOneShot(fallbackMs, VibrationEffect.DEFAULT_AMPLITUDE));
        else v.vibrate(fallbackMs);
    }
}
