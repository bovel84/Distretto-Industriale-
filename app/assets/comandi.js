'use strict';

(() => {
    const D = DI;
    const okIntero = (v,min,max) => Number.isSafeInteger(v) && v >= min && v <= max;
    const beneficio = d => D.prodotti[d.p] && D.citta[d.luogo] && okIntero(d.p,0,D.prodotti.length-1) && okIntero(d.luogo,0,D.citta.length-1);
    const gradazioni = ['economica','standard','scelta'];
    const lookupSede = (c,id) => c.sedi.find(x => x.id === id);
    const societaScelta = (s,id) => Object.hasOwn(s.societa,id) && D.controllo(s,id) ? s.societa[id] : null;
    const postoNonValido = 'Prodotto o località non validi.';

    function impostaSede(x,d) {
        if (x.tipo === 'deposito' || !okIntero(d.ritmo,0,100) || !gradazioni.includes(d.grado) || !['locale','rete'].includes(d.consegna) ||
            !['interno','misto'].includes(d.approvv)) return 'Configurazione di sede non valida.';
        if (x.tipo === 'impianto' && d.turni !== undefined && ![1,2,3].includes(d.turni)) return 'Scegli da uno a tre turni.';
        if (x.tipo === 'negozio' && !okIntero(d.prezzo,1,Math.max(x.prezzo,D.prodotti[x.p].prezzo*4))) return 'Prezzo fuori intervallo.';
        if (x.tipo === 'impianto' && (!okIntero(d.obiettivo,0,20000) || !okIntero(d.riserva,0,5000) || ![0,25,50,100].includes(d.exportAuto))) {
            return 'Controlla obiettivo, riserva ed esportazione.';
        }
        Object.assign(x,{ritmo:d.ritmo,qualitaAcquisti:d.grado,consegna:d.consegna,approvv:d.approvv});
        if (x.tipo === 'negozio') x.prezzo = d.prezzo;
        else Object.assign(x,{obiettivo:d.obiettivo,riservaScorta:d.riserva,exportAuto:d.exportAuto,turni:d.turni || x.turni || 1});
        return '';
    }

    function aggiornaReferenza(x,d) {
        if (x.tipo!=='negozio' || !okIntero(d.p,0,D.prodotti.length-1)) return 'Scegli un prodotto del catalogo.';
        const extra=x.assortimento || [];
        const ref=extra.find(v=>v.p===d.p);
        if (d.prezzo===0) {
            if (!ref || ref.rimossa) return 'Puoi togliere soltanto una referenza aggiuntiva.';
            ref.rimossa=true;
            return '';
        }
        const attuale=d.p===x.p ? x.prezzo : ref?.prezzo || 0;
        if (!okIntero(d.prezzo,1,Math.max(attuale,D.prodotti[d.p].prezzo*4))) return 'Prezzo fuori intervallo.';
        if (d.p===x.p) x.prezzo=d.prezzo;
        else {
            if ((!ref || ref.rimossa) && D.articoliNegozio(x).length>=D.postiNegozio(x.livello)) return 'Amplia il negozio per aggiungere referenze.';
            if (ref) Object.assign(ref,{prezzo:d.prezzo,rimossa:false});
            else x.assortimento=[...extra,{p:d.p,prezzo:d.prezzo,ultimo:{}}];
        }
        return '';
    }

    const sedi = {
        inventarioSede:(s,c,x,d)=>D.configuraInventario(c,x,d.attivo),
        assegnaInventario:(s,c,x,d)=>D.assegnaInventario(s,c,x,d.p,d.q,d.verso),
        referenza:(s,c,x,d) => aggiornaReferenza(x,d),
        pianoLinea:(s,c,x,d) => {
            if (x.tipo !== 'impianto' || !okIntero(d.priorita,1,3) || !okIntero(d.giorniScorta,1,15) ||
                !okIntero(d.obiettivo,0,20000) || !okIntero(d.ritmo,0,100) || ![1,2,3].includes(d.turni) ||
                !['interno','misto'].includes(d.approvv)) return 'Piano di produzione non valido.';
            Object.assign(x,{priorita:d.priorita,giorniScorta:d.giorniScorta,obiettivo:d.obiettivo,
                ritmo:d.ritmo,turni:d.turni,approvv:d.approvv});
            return '';
        },
        forma:(s,c,x) => D.forma(c,x),
        amplia:(s,c,x) => D.amplia(c,x),
        revisione:(s,c,x) => D.revisione(c,x),
        sospendi:(s,c,x) => { x.aperta = !x.aperta; return ''; },
        cedi:(s,c,x) => D.cedi(c,x),
        impostaSede:(s,c,x,d) => impostaSede(x,d),
        personale:(s,c,x,d) => D.cambiaPersonale(s,c,x,d.addetti,d.paga)
    };

    function politica(s,_,d) {
        const c = societaScelta(s,d.id);
        if (!c || ![0,.9,1,1.08].includes(d.offerta)) return 'Parametri societari non validi.';
        if (c.id !== D.CAPOGRUPPO) {
            const errore = D.dividendi(s,c,d.dividendo);
            if (errore) return errore;
        }
        c.offertaB2B = d.offerta;
        return '';
    }

    function revocaOrdine(s,_,d) {
        if (!s.ordini.some(o => o.id === d.id)) return 'Ordine assente.';
        s.ordini = s.ordini.filter(o => o.id !== d.id);
        return '';
    }

    const azioni = {
        riservaLocale:(s,c,d)=>D.riservaLocale(s,c,d),
        annotaPiano:(s,c,d)=>D.annotaPiano(s,c,d),
        reparto:(s,c,d)=>{const x=lookupSede(c,d.id);return x?D.potenziaReparto(c,x,d.reparto):'Sede assente.';},
        formatoNegozio:(s,c,d)=>{const x=lookupSede(c,d.id);return x?D.cambiaFormato(c,x,d.formato):'Sede assente.';},
        dirigente:(s,c,d)=>D.impostaDirigente(c,d),
        factoring:(s,c,d)=>d.atteso&&typeof d.atteso.nome==='string'&&Number.isSafeInteger(d.atteso.mese)&&Number.isSafeInteger(d.atteso.importo)?D.factoring(s,c,d.indice,d.atteso):'Riapri il preventivo del credito.',
        estero:(s,c,d)=>D.scambioEstero(s,c,d),
        rispondiOPA:(s,c,d)=>c.id===D.CAPOGRUPPO?D.rispondiOPA(s,d.id,d.accetta):'Seleziona la capogruppo.',
        trattaRamo:(s,c,d) => D.trattaRamo(s,c,d.id,d.accetta),
        negoziaRamo:(s,c,d) => D.negoziaRamo(s,c,d.id,d.prezzo),
        chiediRamo:(s,c,d) => D.chiediRamo(s,c,d.partner,d.idSede),
        avanza:(s,c,d) => ({report:d.mese ? D.chiudiMese(s) : D.passaGiorni(s,d.giorni)}),
        fondaPrimaSocieta:(s,c,d) => D.fondaPrimaSocieta(s,d.nome,d.settore,d.hq),
        apriSede:(s,c,d) => beneficio(d) && okIntero(d.ritmo,0,100) ?
            D.apriSede(s,c,d.tipo,d.p,d.luogo,d.ritmo,d.lotto || undefined,d.piano,d.riserva) : postoNonValido,
        ricerca:(s,c,d) => D.ricerca(s,c,d.p),
        pubblicita:(s,c,d) => D.prodotti[d.p] ? D.pubblicita(c,d.p,d.importo) : postoNonValido,
        importa:(s,c,d) => beneficio(d) && ['cassa','credito'].includes(d.pagamento) && gradazioni.includes(d.grado)
            ? D.importa(s,c,d.luogo,d.p,d.q,d.pagamento,d.grado) : postoNonValido,
        esporta:(s,c,d) => beneficio(d) ? D.esporta(s,c,d.luogo,d.p,d.q) : postoNonValido,
        fornitore:(s,c,d) => beneficio(d) ? D.compraDomestico(s,c,d.luogo,d.p,d.id,d.q) : postoNonValido,
        trasferisci:(s,c,d) => beneficio(d) && okIntero(d.dest,0,D.citta.length-1) ?
            D.trasferisci(s,c,d.p,d.luogo,d.dest,d.q,undefined,undefined,d.servizio) : postoNonValido,
        registraMarchio:(s,c,d)=>D.registraMarchio(c,d.p,d.nome),
        licenzaMarchio:(s,c,d)=>D.configuraLicenza(s,c,d),
        contrattoAcquisto:(s,c,d)=>D.contrattoAcquisto(s,c,d),
        direttore:(s,c,d)=>D.configuraDirettore(c,d),
        ordineFornitura:(s,c,d) => D.configuraFornitura(s,c,d),
        mandatoCda:(s,c,d) => {
            const societa=societaScelta(s,d.id??c.id);
            return societa?D.impostaMandatoCda(societa,d.tipo,d.riserva):'Società assente o non controllata.';
        },
        collegaFiliera:(s,c,d) => D.collegaFiliera(s,c,d),
        rottaFiliera:(s,c,d) => D.configuraRotta(c,d.da,d.a,d.q,d.p,d),
        spedisciRotta:(s,c,d) => {
            const sedi=D.sediRotta(c,d.da,d.a,d.p);
            return sedi ? D.spedisciSedi(s,c,sedi,d.q,d.servizio) : 'Sedi non compatibili.';
        },
        firma:(s,c,d) => D.firma(s,c,d.id),
        rinuncia:(s,c,d) => D.rinuncia(s,c,d.id),
        nuovaSocieta:(s,c,d) => typeof d.nome === 'string' ? D.nuovoVeicolo(s,d.nome,d.settore,d.hq,d.importo) : 'Ragione sociale assente.',
        politica,
        capitale:(s,c,d) => D.capitalizza(s,d.id,d.importo),
        ipo:(s,c,d) => D.quotaInBorsa(s,d.id,d.percentuale),
        scambia:(s,c,d) => D.scambia(s,d.id,d.lato,d.q),
        ordine:(s,c,d) => D.ordine(s,d.id,d.lato,d.q,d.limite,d.mesi),
        revocaOrdine,
        mutuo:(s,c,d) => D.contraiMutuo(s,c,d.banca,d.importo,d.mesi,d.variabile),
        rimborso:(s,c,d) => D.estingui(s,c,d.id,d.importo),
        deposito:(s,c,d) => D.vincola(s,c,d.banca,d.importo,d.mesi),
        svincola:(s,c,d) => D.svincola(c,d.id),
        aperturaFido:(s,c,d) => D.apriFido(s,c,d.banca,d.limite,d.mesi),
        muoviFido:(s,c,d) => D.muoviFido(s,c,d.importo,d.prelievo),
        emetti:(s,c,d) => societaScelta(s,d.id) ? D.emettiAzioni(s,s.societa[d.id],d.percentuale) : 'Società assente o non controllata.',
        azioniProprie:(s,c,d) => societaScelta(s,d.id) ? D.riacquista(s,s.societa[d.id],d.q) : 'Società assente o non controllata.',
        conferimento:(s,c,d) => typeof d.nome === 'string' && c.id === D.CAPOGRUPPO
            ? D.portaRamo(s,d.id,d.nome,d.importo) : 'Seleziona la capogruppo per conferire una sede.',
        incorpora:(s,c,d) => D.incorpora(s,d.id)
    };

    function eseguiComando(s,actor,codice,dati = {}) {
        const c = societaScelta(s,actor);
        if (!c) return {errore:'La società selezionata non è amministrabile.'};
        if (s.fondazioneInAttesa && codice !== 'avanza' && codice !== 'fondaPrimaSocieta') {
            return {errore:'Fonda la tua prima azienda per avviare le attività.'};
        }
        let r;
        if (Object.hasOwn(sedi,codice)) {
            const x = lookupSede(c,dati.id);
            if (!x) return {errore:'Sede non trovata.'};
            r = sedi[codice](s,c,x,dati);
        } else if (Object.hasOwn(azioni,codice)) r = azioni[codice](s,c,dati);
        else return {errore:'Comando sconosciuto.'};
        if (typeof r === 'string') return r ? {errore:r} : {esito:null};
        if (r?.errore) return {errore:r.errore};
        return {esito:r || null};
    }

    D.eseguiComando = eseguiComando;
})();
