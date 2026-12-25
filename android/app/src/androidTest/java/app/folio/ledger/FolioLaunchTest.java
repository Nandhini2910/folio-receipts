package app.folio.ledger;

import static org.junit.Assert.*;
import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.os.SystemClock;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.TimeUnit;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class FolioLaunchTest {
    @Test public void loadsLocalLedgerAndBundledModel() throws Exception {
        Context app = InstrumentationRegistry.getInstrumentation().getTargetContext();
        assertEquals("app.folio.ledger", app.getPackageName());
        assertEquals(0, app.getApplicationInfo().flags & ApplicationInfo.FLAG_ALLOW_BACKUP);
        try (java.io.InputStream in = app.getAssets().open("public/ocr/eng.traineddata.bin")) {
            assertEquals(31, in.read());
            assertEquals(139, in.read());
        }
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            long until = SystemClock.elapsedRealtime() + 30000;
            while (SystemClock.elapsedRealtime() < until) {
                ArrayBlockingQueue<String> result = new ArrayBlockingQueue<>(1);
                scenario.onActivity(activity -> activity.getBridge().getWebView().evaluateJavascript(
                    "!!document.querySelector('nav button[aria-label=Scan]') && !!document.querySelector('.hero h1')",
                    result::offer));
                if ("true".equals(result.poll(2, TimeUnit.SECONDS))) return;
                SystemClock.sleep(200);
            }
            fail("Local ledger did not render within 30 seconds");
        }
    }
}
