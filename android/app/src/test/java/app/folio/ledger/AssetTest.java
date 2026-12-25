package app.folio.ledger;

import static org.junit.Assert.*;
import java.io.File;
import org.junit.Test;

public class AssetTest {
    @Test public void offlineWebAssetsArePresentAfterSync() {
        for (String name : new String[]{"index.html","ocr/worker.min.js",
                "ocr/tesseract-core-lstm.wasm.js","ocr/eng.traineddata.bin"}) {
            File asset = new File("src/main/assets/public", name);
            assertTrue("Run npm run sync before Gradle: " + name, asset.length() > 0);
        }
    }
}
