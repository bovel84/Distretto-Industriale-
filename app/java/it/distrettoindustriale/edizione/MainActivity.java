package it.distrettoindustriale.edizione;

import android.app.Activity;
import android.content.Intent;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.net.Uri;
import android.os.Bundle;
import android.util.AtomicFile;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public final class MainActivity extends Activity {
    private static final int BACKUP_MAX = 12 * 1024 * 1024;
    private static final int EXPORT_BACKUP = 740;
    private static final int IMPORT_BACKUP = 741;
    private static final String HOME_PAGE = "file:///android_asset/index.html";

    private WebView gioco;
    private File archivio;
    private boolean selettoreAperto;

    @Override
    public void onCreate(Bundle stato) {
        super.onCreate(stato);
        getWindow().setStatusBarColor(0xfff4e7d0);
        getWindow().setNavigationBarColor(0xfff4e7d0);

        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);

        archivio = new File(getFilesDir(), "salvataggi");
        archivio.mkdirs();

        gioco = new WebView(this);
        gioco.setBackgroundColor(0xfff4e7d0);
        gioco.setWebChromeClient(new WebChromeClient());
        gioco.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest richiesta) {
                return !HOME_PAGE.equals(richiesta.getUrl().toString());
            }
        });
        WebSettings configurazione = gioco.getSettings();
        configurazione.setJavaScriptEnabled(true);
        configurazione.setDomStorageEnabled(true);
        configurazione.setAllowFileAccess(false);
        configurazione.setAllowContentAccess(false);
        configurazione.setBlockNetworkLoads(true);
        gioco.addJavascriptInterface(new Salvataggi(), "DistrettoAndroid");
        setContentView(gioco);
        gioco.loadUrl(HOME_PAGE);
    }

    private AtomicFile file(String nome) {
        return new AtomicFile(new File(archivio, nome + ".json"));
    }

    private static boolean slotValido(String slot) {
        return "auto".equals(slot) || (slot != null && slot.matches("slot[1-4]"));
    }

    private static byte[] leggiLimitato(InputStream input) throws IOException {
        if (input == null) throw new IOException("Documento non leggibile");
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        int letti;
        while ((letti = input.read(buffer)) != -1) {
            if (output.size() + letti > BACKUP_MAX) throw new IOException("Il file supera 12 MB");
            output.write(buffer, 0, letti);
        }
        return output.toByteArray();
    }

    private synchronized boolean scrivi(AtomicFile destinazione, byte[] contenuto) {
        if (contenuto.length > BACKUP_MAX) return false;
        FileOutputStream output = null;
        try {
            output = destinazione.startWrite();
            output.write(contenuto);
            destinazione.finishWrite(output);
            return true;
        } catch (IOException e) {
            destinazione.failWrite(output);
            return false;
        }
    }

    private synchronized byte[] leggi(AtomicFile origine) throws IOException {
        try (InputStream input = origine.openRead()) {
            return leggiLimitato(input);
        }
    }

    public final class Salvataggi {
        @JavascriptInterface
        public void copiaTesto(String testo) {
            if (testo == null || testo.length() > 160) return;
            runOnUiThread(() -> {
                ClipboardManager appunti = getSystemService(ClipboardManager.class);
                if (appunti != null) appunti.setPrimaryClip(ClipData.newPlainText("Seed Distretto Industriale", testo));
            });
        }

        @JavascriptInterface
        public String leggiSalvataggio(String slot) {
            if (!slotValido(slot)) return "";
            try {
                return new String(leggi(file(slot)), StandardCharsets.UTF_8);
            } catch (IOException e) {
                return "";
            }
        }

        @JavascriptInterface
        public boolean scriviSalvataggio(String slot, String json) {
            return slotValido(slot) && json != null && json.length() <= BACKUP_MAX
                    && scrivi(file(slot), json.getBytes(StandardCharsets.UTF_8));
        }

        @JavascriptInterface
        public void esporta(String nome, String json) {
            if (json == null || json.length() > BACKUP_MAX) {
                esito(false, "La partita supera il limite di esportazione.");
                return;
            }
            runOnUiThread(() -> avviaEsportazione(nome, json));
        }

        @JavascriptInterface
        public void scegliSalvataggio() {
            runOnUiThread(() -> {
                if (selettoreAperto) return;
                Intent richiesta = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                richiesta.addCategory(Intent.CATEGORY_OPENABLE);
                richiesta.setType("*/*");
                apriSelettore(richiesta, IMPORT_BACKUP);
            });
        }
    }

    private void avviaEsportazione(String nome, String contenuto) {
        if (selettoreAperto) return;
        if (!scrivi(file("da-esportare"), contenuto.getBytes(StandardCharsets.UTF_8))) {
            esito(false, "Impossibile preparare il file di salvataggio.");
            return;
        }
        Intent richiesta = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        richiesta.addCategory(Intent.CATEGORY_OPENABLE);
        richiesta.setType("application/json");
        richiesta.putExtra(Intent.EXTRA_TITLE, nome != null && nome.matches("Distretto-Industriale-partita-[0-9]+\\.json")
                ? nome : "Distretto-Industriale-partita.json");
        apriSelettore(richiesta, EXPORT_BACKUP);
    }

    private void apriSelettore(Intent richiesta, int operazione) {
        try {
            selettoreAperto = true;
            startActivityForResult(richiesta, operazione);
        } catch (RuntimeException e) {
            selettoreAperto = false;
            if (operazione == EXPORT_BACKUP) file("da-esportare").delete();
            esito(false, "Selettore dei documenti non disponibile.");
        }
    }

    @Override
    protected void onActivityResult(int operazione, int risultato, Intent dati) {
        super.onActivityResult(operazione, risultato, dati);
        if (operazione != EXPORT_BACKUP && operazione != IMPORT_BACKUP) return;
        selettoreAperto = false;
        Uri uri = dati == null ? null : dati.getData();
        if (risultato != RESULT_OK || uri == null) {
            if (operazione == EXPORT_BACKUP) file("da-esportare").delete();
            return;
        }
        if (!"content".equals(uri.getScheme())) {
            esito(false, "Documento non accessibile.");
            return;
        }
        new Thread(() -> {
            if (operazione == EXPORT_BACKUP) salvaDocumento(uri);
            else leggiDocumento(uri);
        }, "distretto-documento").start();
    }

    private void salvaDocumento(Uri uri) {
        AtomicFile origine = file("da-esportare");
        try (OutputStream output = getContentResolver().openOutputStream(uri, "wt")) {
            if (output == null) throw new IOException("File non scrivibile");
            output.write(leggi(origine));
            output.flush();
            esito(true, "Salvataggio esportato.");
        } catch (IOException | SecurityException e) {
            esito(false, "Impossibile esportare il salvataggio.");
        } finally {
            origine.delete();
        }
    }

    private void leggiDocumento(Uri uri) {
        try (InputStream input = getContentResolver().openInputStream(uri)) {
            String json = new String(leggiLimitato(input), StandardCharsets.UTF_8);
            runOnUiThread(() -> {
                if (gioco != null) gioco.evaluateJavascript(
                        "window.DistrettoBackup && window.DistrettoBackup.inizia()", esito -> consegnaDocumento(json, 0));
            });
        } catch (IOException | SecurityException e) {
            esito(false, "Impossibile leggere il file. Il limite è 12 MB.");
        }
    }

    private void consegnaDocumento(String json, int offset) {
        if (gioco == null) return;
        if (offset >= json.length()) {
            gioco.evaluateJavascript("window.DistrettoBackup && window.DistrettoBackup.termina()", null);
            return;
        }
        int fine = Math.min(json.length(), offset + 32000);
        if (fine < json.length() && Character.isHighSurrogate(json.charAt(fine - 1))) fine--;
        final int successivo = fine;
        gioco.evaluateJavascript("window.DistrettoBackup && window.DistrettoBackup.accumula("
                + JSONObject.quote(json.substring(offset, fine)) + ")", esito -> consegnaDocumento(json, successivo));
    }

    private void esito(boolean ok, String messaggio) {
        runOnUiThread(() -> {
            if (gioco != null) gioco.evaluateJavascript(
                    "window.DistrettoBackup && window.DistrettoBackup.esito(" + ok + "," + JSONObject.quote(messaggio) + ")", null);
        });
    }

    @Override
    protected void onDestroy() {
        if (gioco != null) {
            gioco.removeJavascriptInterface("DistrettoAndroid");
            gioco.destroy();
            gioco = null;
        }
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (gioco == null) {
            super.onBackPressed();
            return;
        }
        gioco.evaluateJavascript("window.DistrettoBackup && window.DistrettoBackup.indietro()",
                gestito -> { if (!"true".equals(gestito)) super.onBackPressed(); });
    }
}
