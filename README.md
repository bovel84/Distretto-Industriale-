# Distretto Industriale 5

Simulatore economico offline per Android in italiano. La partita avanza per giorni di produzione, trasporto e vendita. A fine mese registra stipendi, interessi, ammortamenti e consuntivi. A fine anno rivaluta i terreni, aggiorna la frontiera tecnologica e calcola il bilancio di gruppo.

## Inizia una partita

Scegli Startup commerciale, PMI industriale o Conglomerato. La Startup investe parte del capitale di 500.000 € in un negozio e scorte di pane. Le altre modalità partono rispettivamente con 2 e 10 milioni di cassa. Puoi impostare da due a otto rivali, la loro strategia, aggressività, inflazione, volatilità, costo del lavoro e tecnologia iniziale. Lo stesso seed e le stesse impostazioni riproducono lo scenario.

Dalla mappa confronta domanda, costi, quote di vendita e trasporti. Apri un distretto e seleziona un lotto per stimare terreno, cantiere, costi mensili e collegamenti. Nel dettaglio di ogni impianto puoi consultare materiali, capacità e output, scegliere i turni e provare il volume prima di applicarlo. Le proiezioni usano i listini e le disponibilità correnti. I risultati dipendono da rifornimenti, prezzi e decisioni dei concorrenti durante il mese.

## Salvataggi

L’aggiornamento firmato con la stessa chiave dell’edizione 4 conserva salvataggio automatico e slot manuali. Puoi anche usare **Menu → Esporta partita** e **Menu → Importa partita** per trasferire un file JSON. Nelle partite delle edizioni 3 e 4 i siti esistenti conservano sedi e valori contabili. La mappa storica offre lotti per le nuove costruzioni.

## Motore e compilazione

Il motore JavaScript esegue il calendario, gestisce lotti, territorio, mercato e contabilità. Le schermate leggono copie immutabili dello stato e inviano comandi validati. I file `scenari.js` e `selettori.js` gestiscono il generatore e le proiezioni.

Servono Android SDK con piattaforma 36 e Build Tools 36.0.0, un JDK, OpenSSL e zip. Per firmare un aggiornamento usa la chiave già adottata dall’app tramite `DISTRETTO_KEY_DIR`.

```bash
ANDROID_SDK_ROOT=/percorso/android-sdk ./scripts/compila-apk.sh
node scripts/verifica-motore.cjs
node scripts/verifica-scenari.cjs
node scripts/simula.cjs 5 731
```

La verifica degli scenari simula 11 esercizi con otto concorrenti, controlla i saldi e convalida ogni salvataggio annuale. Il secondo argomento di `simula.cjs` è il seed numerico della simulazione comparativa di prezzi e qualità su mappa storica.
