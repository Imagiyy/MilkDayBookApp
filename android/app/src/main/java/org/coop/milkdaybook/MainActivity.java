package org.coop.milkdaybook;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(DeviceDownloadsPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
