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
    // The hosted runner creates a disposable offline emulator. Insert only into
    // a new ledger (add fails on an existing key), then use the packaged UI.
    private static void verifyForecast(ActivityScenario<MainActivity> scenario) throws Exception {
        String seed = "(function(){const d=new Date(), entries=[];" +
            "for(let i=8;i>0;i--){const t=new Date(d.getFullYear(),d.getMonth()-i,5,12);" +
            "entries.push({id:String(i),merchant:'Market',kind:'purchase',currency:'GBP'," +
            "date:t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-05'," +
            "cents:1000*(9-i),category:'Groceries',image:'',notes:'',text:''})}" +
            "const req=indexedDB.open('folio',1);req.onsuccess=()=>{" +
            "const tx=req.result.transaction('ledger','readwrite');" +
            "tx.objectStore('ledger').add({revision:1,data:{entries,version:1,budgets:{},currency:'GBP'}},1);" +
            "tx.oncomplete=()=>location.reload()}})()";
        scenario.onActivity(a -> a.getBridge().getWebView().evaluateJavascript(seed, null));
        long until = SystemClock.elapsedRealtime() + 30000;
        while (SystemClock.elapsedRealtime() < until) {
            ArrayBlockingQueue<String> result = new ArrayBlockingQueue<>(1);
            scenario.onActivity(a -> a.getBridge().getWebView().evaluateJavascript(
                "(function(){if(!document.querySelector('button[value=GBP]'))return false;" +
                "if(!document.querySelector('.forecast'))document.querySelector('nav button[aria-label=Insights]').click();" +
                "return !!document.querySelector('.band') && !!document.querySelector('.saving') && " +
                "document.querySelector('.signal').textContent.includes('Hybrid')})()", result::offer));
            if ("true".equals(result.poll(2, TimeUnit.SECONDS))) return;
            SystemClock.sleep(250);
        }
        fail("Offline trend model did not render in the installed WebView");
    }

    @Test public void loadsLocalLedgerAndBundledModel() throws Exception {
        Context app = InstrumentationRegistry.getInstrumentation().getTargetContext();
        assertEquals("app.folio.ledger", app.getPackageName());
        assertEquals(0, app.getApplicationInfo().flags & ApplicationInfo.FLAG_ALLOW_BACKUP);
        try (java.io.InputStream in = app.getAssets().open("public/ocr/eng.traineddata.bin")) {
            assertEquals(31, in.read());
            assertEquals(139, in.read());
        }
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            scenario.onActivity(activity -> {
                assertTrue(activity.findViewById(R.id.unlock).isShown());
                assertFalse(activity.getBridge().getWebView().isShown());
                assertTrue((activity.getWindow().getAttributes().flags &
                    android.view.WindowManager.LayoutParams.FLAG_SECURE) != 0);
                activity.findViewById(R.id.unlock).performClick();
            });
            // Only the disposable CI emulator gets a synthetic screen lock.
            if ("true".equals(InstrumentationRegistry.getArguments().getString("folioEmulator"))) {
                SystemClock.sleep(2500);
                android.app.UiAutomation automation = InstrumentationRegistry.getInstrumentation().getUiAutomation();
                for (String command : new String[]{"input text 482653", "input keyevent 66"}) {
                    try (java.io.InputStream in = new android.os.ParcelFileDescriptor.AutoCloseInputStream(
                            automation.executeShellCommand(command))) {
                        while (in.read() != -1) { /* wait for input */ }
                    }
                }
            } else if (!app.getSystemService(android.app.KeyguardManager.class).isDeviceSecure()) {
                scenario.onActivity(activity -> {
                    assertTrue(activity.findViewById(R.id.unlock).isShown());
                    assertFalse(activity.getBridge().getWebView().isShown());
                    assertEquals(activity.getString(R.string.setup_lock),
                            ((android.widget.TextView) activity.findViewById(R.id.lock_message)).getText().toString());
                });
                return;
            }
            long until = SystemClock.elapsedRealtime() + 30000;
            while (SystemClock.elapsedRealtime() < until) {
                ArrayBlockingQueue<String> result = new ArrayBlockingQueue<>(1);
                scenario.onActivity(activity -> activity.getBridge().getWebView().evaluateJavascript(
                    "!!document.querySelector('nav button[aria-label=Scan]') && !!document.querySelector('.hero h1')",
                    result::offer));
                if ("true".equals(result.poll(2, TimeUnit.SECONDS))) {
                    scenario.onActivity(activity -> assertTrue(activity.getBridge().getWebView().isShown()));
                    if ("true".equals(InstrumentationRegistry.getArguments().getString("folioEmulator"))) {
                        verifyForecast(scenario);
                    }
                    scenario.moveToState(androidx.lifecycle.Lifecycle.State.CREATED);
                    scenario.moveToState(androidx.lifecycle.Lifecycle.State.RESUMED);
                    scenario.onActivity(activity -> {
                        assertTrue(activity.findViewById(R.id.unlock).isShown());
                        assertFalse(activity.getBridge().getWebView().isShown());
                    });
                    return;
                }
                SystemClock.sleep(200);
            }
            fail("Local ledger did not render within 30 seconds");
        }
    }
}
