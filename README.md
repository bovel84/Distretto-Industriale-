# Distretto Industriale 5.1

Simulatore economico offline per Android in italiano. La partita avanza per giorni di produzione, trasporto e vendita. A fine mese registra stipendi, interessi, ammortamenti e consuntivi. A fine anno rivaluta i terreni, aggiorna la frontiera tecnologica e calcola il bilancio di gruppo.

## Inizia una partita

Scegli Startup commerciale, PMI industriale o Conglomerato. La Startup investe parte del capitale di 500.000 € in un negozio e scorte di pane. Le altre modalità partono rispettivamente con 2 e 10 milioni di cassa. Puoi impostare da due a otto rivali, la loro strategia, aggressività, inflazione, volatilità, costo del lavoro e tecnologia iniziale. Lo stesso seed e le stesse impostazioni riproducono lo scenario.

La mappa si apre dalla voce **Territorio**. Confronta domanda, costi, quote e trasporti. Tocca la data per avanzare di un giorno o chiudere il mese. Apri un distretto e seleziona un lotto per stimare terreno, cantiere, costi mensili e collegamenti. Nel dettaglio di ogni impianto puoi consultare materiali, capacità e output, scegliere i turni e provare il volume prima di applicarlo. Le proiezioni usano i listini e le disponibilità correnti. I risultati dipendono da rifornimenti, prezzi e decisioni dei concorrenti durante il mese.

Le viste **Operazioni**, **Finanza** e **Analitica** affiancano l’elenco delle sedi, il controllo per unità, i prospetti espandibili e il confronto tra società. I pannelli contestuali si aprono in basso su smartphone e a lato su tablet orizzontali.

## Salvataggi

L’aggiornamento firmato con la stessa chiave dell’edizione 4 conserva salvataggio automatico e slot manuali. Puoi anche usare **Partita → Esporta partita** e **Partita → Importa partita** per trasferire un file JSON. Nelle partite delle edizioni 3 e 4 i siti esistenti conservano sedi e valori contabili. La mappa storica offre lotti per le nuove costruzioni.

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

## Centro direzionale e piano produzione

La nuova schermata Impresa aggrega gli indicatori della società selezionata e collega operazioni, finanza, logistica e allarmi. Operazioni → Produzione presenta le linee per stadio e il fabbisogno aggregato per materiale e comune, al netto di stock e spedizioni in arrivo. Per ogni impianto si configurano obiettivo, ritmo, turni, priorità tra linee dello stesso stadio e orizzonte di approvvigionamento da 1 a 15 giorni (default 6). Le ricette sono eseguite in ordine di stadio, poi di priorità; non vengono riservate scorte. I salvataggi preesistenti usano priorità normale e sei giorni in assenza dei nuovi campi.

Verifica dedicata: `node scripts/verifica-produzione.cjs`.

## Reparti e macchinari

Operazioni → Stabilimenti raggruppa le linee per comune senza fondere i lotti. Tre reparti in serie con livelli 1–3: il più lento limita la capacità. Investimenti capitalizzati, ammortamento ordinario, costi fissi e risparmio variabile. L'usura dettagliata si attiva al primo investimento; a condizione 25% o inferiore si verifica un fermo riparabile. Le forniture interne prioritarie tra comuni usano stock condivisi, riserva, nolo e capacità logistica, con fallback alla rete normale. Test: `node scripts/verifica-fabbriche.cjs`.

## Nuova esperienza gestionale

Impresa mostra le azioni da compiere, gli allarmi, i risultati e gli accessi alle funzioni. Industria → Produzione offre le schede delle linee, ricerca, filtri per comune e criticità, piano materiali e filiera guidata multilivello. Aprendo una fabbrica si accede a panoramica, materiali, macchinari, costi e personale. La società selezionata rimane visibile in ogni schermata e il pulsante Indietro ripercorre la navigazione. Le azioni restano collegate ai comandi validati del motore.

Verifica statica delle viste e delle azioni: `node scripts/verifica-interfaccia.cjs` (non sostituisce il test su WebView Android).

## Fabbrica visuale e rete industriale

La scheda Fabbrica include Pianta (reparti cliccabili) e Andamento (telemetria giornaliera realmente registrata e consuntivi). Industria → Rete industriale mostra fonti configurate, scorte condivise, destinazioni compatibili e spedizioni; permette di salvare i collegamenti. Impresa → Organizzazione aggrega i dati per funzione senza simulare manager autonomi. La telemetria è limitata a 30 giorni per linea e non ricostruisce periodi precedenti all'aggiornamento.
