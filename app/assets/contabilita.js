'use strict';

(() => {
    const conti = {
        cassa:['Cassa e banche','attivo'],
        scorte:['Rimanenze in deposito e in viaggio','attivo'],
        impianti:['Immobilizzazioni lorde','attivo'],
        fondo:['Fondo ammortamento','attivo'],
        crediti:['Crediti commerciali','attivo'],
        creditiGruppoIA:['Finanziamenti societari attivi','attivo'],
        deposito:['Depositi vincolati','attivo'],
        garanzie:['Cauzioni e garanzie','attivo'],
        titoli:['Titoli in portafoglio','attivo'],
        partecipazioni:['Partecipazioni private','attivo'],
        fornitori:['Debiti commerciali','passivo'],
        debitiGruppoIA:['Finanziamenti societari passivi','passivo'],
        arretrati:['Altri debiti scaduti','passivo'],
        prestiti:['Mutui e finanziamenti','passivo'],
        fidi:['Linee di credito utilizzate','passivo'],
        capitale:['Capitale e sovrapprezzi','patrimonio'],
        riserve:['Utili portati a nuovo','patrimonio'],
        riservaRivalutazione:['Riserva di rivalutazione terreni','patrimonio'],
        dividendiUscita:['Dividendi deliberati','patrimonio'],
        azioniProprie:['Azioni proprie','patrimonio'],
        vendite:['Ricavi al dettaglio','ricavo'],
        ingrosso:['Forniture all’ingrosso','ricavo'],
        commesse:['Ricavi da commesse','ricavo'],
        rendite:['Dividendi e interessi attivi','ricavo'],
        royalties:['Royalties commerciali','ricavo'],
        plus:['Plusvalenze','ricavo'],
        merci:['Costo del venduto','operativo'],
        stipendi:['Stipendi e formazione','operativo'],
        gestione:['Gestione e manutenzione','operativo'],
        trasporti:['Distribuzione','operativo'],
        campagne:['Marketing','operativo'],
        royaltiesCosti:['Royalties a terzi','operativo'],
        cali:['Scaduti e svalutazioni','operativo'],
        penali:['Penali contrattuali','operativo'],
        ammortamenti:['Ammortamenti','ammortamento'],
        interessi:['Interessi passivi','finanziario'],
        commissioni:['Commissioni e minusvalenze','finanziario'],
        imposte:['Imposte di gioco','imposta']
    };
    const classiUtile = new Set(['ricavo','operativo','ammortamento','finanziario','imposta']);
    const sezioniFlusso = {operativo:'Gestione operativa',investimento:'Investimenti',finanziario:'Finanziamenti e capitale'};
    const round = Math.round;
    const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
    const sum = valori => valori.reduce((a,b) => a + b,0);
    const copia = v => JSON.parse(JSON.stringify(v));

    function creaSocieta(id,nome,settore,hq,variante) {
        return {
            id,nome,settore,hq,variante,conti:{},righe:[],movimenti:{operativo:0,investimento:0,finanziario:0},cassaInizio:0,
            storico:[],magazzini:{},sedi:[],ricerca:{},marchio:{},campagne:{},mutui:[],depositiBanca:[],
            fatture:[],insoluto:0,chiusureInDifficolta:0,politicaDividendi:25,aliquota:.22,
            progetti:{},transito:[],analitica:{},investimenti:{},fido:null,sediCedute:[]
        };
    }
    const saldo = (c,k) => c.conti[k] || 0;
    const cassa = c => saldo(c,'cassa');
    const debiti = c => 0-saldo(c,'prestiti');
    const crediti = c => saldo(c,'crediti');

    // Dare positivo, Avere negativo. Ogni movimento deve quadrare prima della registrazione.
    function registra(c,descrizione,righe,flusso) {
        const effettive = righe.filter(([,v]) => v !== 0);
        if (!effettive.length) return;
        if (effettive.some(([k,v]) => !Object.hasOwn(conti,k) || !Number.isSafeInteger(v)) || sum(effettive.map(([,v]) => v)) !== 0) {
            throw new Error('Scrittura squilibrata: ' + descrizione);
        }
        for (const [k,v] of effettive) c.conti[k] = saldo(c,k) + v;
        if (flusso) c.movimenti[flusso] += sum(effettive.filter(([k]) => k === 'cassa').map(([,v]) => v));
        c.righe.push({descrizione,righe:effettive});
        if (c.righe.length > 265) c.righe.splice(0,35);
    }

    function spesa(c,conto,importo,descrizione,flusso = 'operativo') {
        if (!importo) return;
        if (importo > cassa(c)) return false;
        registra(c,descrizione,[[conto,importo],['cassa',-importo]],flusso);
        return true;
    }

    function addebitoObbligatorio(c,conto,importo,descrizione,flusso = 'operativo') {
        if (!importo) return 0;
        const pagato = Math.min(importo,cassa(c));
        registra(c,descrizione,[[conto,importo],['cassa',-pagato],['arretrati',pagato - importo]],flusso);
        return importo - pagato;
    }

    function sommaClasse(c,classe) {
        return sum(Object.entries(conti).filter(([,v]) => v[1] === classe).map(([k]) => saldo(c,k)));
    }

    function bilancio(c) {
        const attivo = sommaClasse(c,'attivo');
        const passivo = 0-sommaClasse(c,'passivo');
        const patrimonio = attivo - passivo;
        return {attivo,passivo,patrimonio,cassa:cassa(c),scorte:saldo(c,'scorte'),crediti:crediti(c),mutui:debiti(c)-saldo(c,'fidi'),scaduti:0-saldo(c,'arretrati')};
    }

    function risultato(c) {
        const ricavi = 0-sommaClasse(c,'ricavo');
        const costi = sommaClasse(c,'operativo');
        const ebitda = ricavi - costi;
        const ebit = ebitda - saldo(c,'ammortamenti');
        const imponibile = ebit - sommaClasse(c,'finanziario');
        return {ricavi,costi,ebitda,ebit,imponibile,utile:imponibile - saldo(c,'imposte')};
    }

    function chiusuraContabile(c,mese,dettagli,cronologia,centri) {
        const imponibile = risultato(c).imponibile;
        const compensazione = Math.min(c.perditeFiscali || 0,Math.max(0,imponibile));
        c.perditeFiscali = Math.max(0,(c.perditeFiscali || 0) - compensazione - Math.min(0,imponibile));
        const imposta = round(Math.max(0,imponibile - compensazione) * c.aliquota);
        addebitoObbligatorio(c,'imposte',imposta,'Imposte del periodo');
        const risultatoMese = risultato(c);
        const fini = Object.entries(conti).filter(([,v]) => classiUtile.has(v[1]));
        const contoEconomico = Object.fromEntries(fini.map(([k]) => [k,saldo(c,k)]));
        const consuntivo = {
            mese,...risultatoMese,...bilancio(c),contoEconomico,volumi:dettagli,
            flussi:{...c.movimenti},cassaInizio:c.cassaInizio,
            giornale:cronologia ? c.righe.slice(-85) : [],centri,controllata:cronologia,
            posizioni:{...c.conti}
        };
        c.storico.push(consuntivo);
        c.storico = c.storico.slice(cronologia ? -48 : -20);
        registra(c,'Chiusura a riserve',[...fini.map(([k]) => [k,-saldo(c,k)]),['riserve',-risultatoMese.utile]]);
        c.righe = [];
        c.movimenti = {operativo:0,investimento:0,finanziario:0};
        c.cassaInizio = cassa(c);
        return consuntivo;
    }

    function avviaCassa(c,statoIniziale) {
        registra(c,'Situazione di apertura',statoIniziale);
        c.righe = [];
        c.cassaInizio = cassa(c);
    }

    function fattura(c,conto,importo,mese,nome) {
        registra(c,'Fattura attiva · ' + nome,[['crediti',importo],[conto,-importo]]);
        const accorpata = c.fatture.find(f => f.tipo === 'attiva' && f.mese === mese && f.nome === nome);
        if (accorpata) accorpata.importo += importo;
        else c.fatture.push({tipo:'attiva',importo,mese,nome});
    }

    function passiva(c,conto,importo,mese,nome) {
        registra(c,'Fattura passiva · ' + nome,[[conto,importo],['fornitori',-importo]]);
        c.fatture.push({tipo:'passiva',importo,mese,nome});
    }

    function scadenze(c,mese) {
        let incassato = 0;
        for (const f of c.fatture) {
            if (f.mese > mese || f.tipo !== 'attiva') continue;
            registra(c,'Incasso · ' + f.nome,[['cassa',f.importo],['crediti',-f.importo]],'operativo');
            incassato += f.importo;
        }
        c.fatture = c.fatture.filter(f => f.tipo !== 'attiva' || f.mese > mese);
        const vecchi = Math.min(cassa(c),-saldo(c,'arretrati'));
        registra(c,'Pagamento arretrati',[['arretrati',vecchi],['cassa',-vecchi]],'operativo');
        for (const f of c.fatture) {
            if (f.mese <= mese) addebitoObbligatorio(c,'fornitori',f.importo,'Pagamento · ' + f.nome);
        }
        c.fatture = c.fatture.filter(f => f.mese > mese);
        return incassato;
    }

    Object.assign(DI,{conti,sezioniFlusso,round,clamp,sum,copia,creaSocieta,saldo,cassa,debiti,crediti,registra,spesa,
        addebitoObbligatorio,bilancio,risultato,chiusuraContabile,avviaCassa,fattura,passiva,scadenze});
})();
