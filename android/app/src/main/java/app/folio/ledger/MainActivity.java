package app.folio.ledger;

import android.app.KeyguardManager;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.TextView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.Plugin;
import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

public class MainActivity extends BridgeActivity {
    private static final int CONFIRM = 58241;
    private boolean authorized;
    private boolean prompting;
    private View cover;
    private PluginCall pending;

    @CapacitorPlugin(name = "LedgerAccess")
    public static class LedgerAccess extends Plugin {
        @PluginMethod public void check(PluginCall call) {
            MainActivity activity = (MainActivity) getActivity();
            activity.runOnUiThread(() -> {
                if (activity.authorized) call.resolve();
                else call.reject("Unlock Folio and retry.");
            });
        }

        @PluginMethod public void ready(PluginCall call) {
            MainActivity activity = (MainActivity) getActivity();
            activity.runOnUiThread(() -> {
                if (activity.authorized) call.resolve(activity.edition());
                else activity.pending = call;
            });
        }
    }

    @Override protected void onCreate(Bundle state) {
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        registerPlugin(LedgerAccess.class);
        super.onCreate(state);
        if (bridge == null) return;
        cover = getLayoutInflater().inflate(R.layout.lock, findViewById(android.R.id.content), false);
        addContentView(cover, new ViewGroup.LayoutParams(-1, -1));
        cover.findViewById(R.id.unlock).setOnClickListener(v -> unlock());
        lock();
    }

    private JSObject edition() {
        JSObject result = new JSObject();
        result.put("cloud", getPackageName().endsWith(".cloud"));
        return result;
    }

    private void lock() {
        authorized = false;
        if (cover == null) return;
        bridge.getWebView().clearFocus();
        bridge.getWebView().setVisibility(View.INVISIBLE);
        cover.setVisibility(View.VISIBLE);
    }

    @Override public void onBackPressed() {
        if (authorized) super.onBackPressed();
        else moveTaskToBack(true);
    }

    @Override public void onPause() {
        lock();
        super.onPause();
    }

    @Override public void onResume() {
        super.onResume();
        if (!authorized && cover != null) {
            prompting = false;
            message(getSystemService(KeyguardManager.class).isDeviceSecure()
                ? R.string.verify_owner : R.string.setup_lock);
        }
    }

    private void message(int res) {
        ((TextView) cover.findViewById(R.id.lock_message)).setText(res);
    }

    // System-owned prompt keeps the credential outside JavaScript and app storage.
    @SuppressWarnings("deprecation")
    private void unlock() {
        if (prompting || authorized) return;
        KeyguardManager manager = getSystemService(KeyguardManager.class);
        if (!manager.isDeviceSecure()) {
            message(R.string.setup_lock);
            return;
        }
        Intent intent = manager.createConfirmDeviceCredentialIntent(
            getString(R.string.unlock_folio), getString(R.string.verify_owner));
        if (intent == null) return;
        prompting = true;
        try {
            startActivityForResult(intent, CONFIRM);
        } catch (android.content.ActivityNotFoundException | SecurityException unavailable) {
            prompting = false;
            message(R.string.auth_error);
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        if (request != CONFIRM) {
            super.onActivityResult(request, result, data);
            return;
        }
        boolean requested = prompting;
        prompting = false;
        if (!requested || result != RESULT_OK || !getSystemService(KeyguardManager.class).isDeviceSecure()) return;
        authorized = true;
        cover.setVisibility(View.GONE);
        bridge.getWebView().setVisibility(View.VISIBLE);
        if (pending != null) {
            pending.resolve(edition());
            pending = null;
        }
    }
}
