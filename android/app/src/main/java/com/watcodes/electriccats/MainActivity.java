package com.watcodes.electriccats;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(FeedbackPlugin.class); // before super: the bridge is built there
        super.onCreate(savedInstanceState);
    }
}
