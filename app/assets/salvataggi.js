'use strict';

(() => {
    const D = DI;
    const lista = Array.isArray;
    const oggetto = x => x !== null && typeof x === 'object' && !lista(x);
    const intero = (v,min,max) => Number.isSafeInteger(v) && v >= min && v <= max;
    const campi = (x,ks,fn) => ks.every(k => fn(x[k]));
    const chiaveLocale = /^\d+:\d+(?::[^:]+)?$/;

    function statoLotto(l) {
        return oggetto(l) && intero(l.q,1,1e8) && intero(l.costo,0,1e12) && intero(l.fino,0,4e6) && intero(l.creato,1,4e6) &&
            Number.isFinite(l.qualita) && l.qualita >= 0 && l.qualita <= 100 && oggetto(l.componenti) &&
            D.COSTI_LOTTO.every(k => intero(l.componenti[k],0,1e12)) && D.sum(D.COSTI_LOTTO.map(k => l.componenti[k])) === l.costo &&
            (l.rettifica === undefined || Number.isSafeInteger(l.rettifica));
    }

    function statoSocieta(s,c,id) {
        if (!oggetto(c) || !/^[A-Z0-9]{2,12}$/.test(id) || c.id !== id || typeof c.nome !== 'string' ||
            !Object.hasOwn(D.settori,c.settore) || !D.citta[c.hq] || !oggetto(c.conti) || !lista(c.sedi) || c.sedi.length > 100 ||
            !campi(c,['storico','righe','mutui','depositiBanca','fatture','transito','sediCedute'],lista) ||
            !campi(c,['magazzini','movimenti','ricerca','marchio','campagne','progetti','analitica','investimenti'],oggetto) ||
            !Object.entries(c.conti).every(([k,v]) => Object.hasOwn(D.conti,k) && Number.isSafeInteger(v)) ||
            D.sum(Object.values(c.conti)) !== 0 || D.cassa(c) < 0) throw Error('Dati societari non validi.');
        if(c.previsioniFiliera!==undefined && (!lista(c.previsioniFiliera)||c.previsioniFiliera.length>32||
            c.previsioniFiliera.some(v=>!oggetto(v)||!intero(v.p,0,D.prodotti.length-1)||!intero(v.luogo,0,D.citta.length-1)||
                !intero(v.origine,0,D.citta.length-1)||!intero(v.mese,1,s.mese)||!intero(v.q,1,20000)||
                !(v.sede===null||typeof v.sede==='string'&&v.sede.length<=80)||
                !['prezzo','costoFabbrica','investimento'].every(k=>Number.isFinite(v[k])&&v[k]>=0&&v[k]<=1e14)||
                !lista(v.consuntivi)||v.consuntivi.length>3||v.consuntivi.some((r,i)=>!oggetto(r)||r.mese!==v.mese+i+1||
                    r.mese>s.mese||!intero(r.volume,0,1e8)||!intero(r.costo,0,1e14)||typeof r.presente!=='boolean'))))
            throw Error('Previsione industriale non valida.');
        if(c.scelteLocali!==undefined && (!lista(c.scelteLocali)||c.scelteLocali.length>6||c.scelteLocali.some(v=>
            !oggetto(v)||!intero(v.mese,1,s.mese)||!intero(v.luogo,0,D.citta.length-1)||!intero(v.p,0,D.prodotti.length-1)||
            (v.servizio!==undefined&&(!D.servizioValido(v.servizio)||!intero(v.quantita,1,5000)||!intero(v.giorni,1,1000)||!intero(v.risparmio,0,1e14)))||
            (v.azione==='rifornisce'&&!intero(v.da,0,D.citta.length-1))||!['sospende','riapre','apre','entra','rifornisce'].includes(v.azione)))) throw Error('Decisioni territoriali non valide.');
        if(c.mandatoCda!==undefined&&(!oggetto(c.mandatoCda)||!Object.hasOwn(D.mandatiCda,c.mandatoCda.tipo)||
            !intero(c.mandatoCda.riserva,0,1e12)))throw Error('Mandato del CDA non valido.');
        if(c.revisioniCda!==undefined&&(!lista(c.revisioniCda)||c.revisioniCda.length>8||c.revisioniCda.some(v=>
            !oggetto(v)||!Object.hasOwn(D.esitiCda,v.esito)||!intero(v.mese,1,s.mese)||!intero(v.riserva,0,1e12)||
            !campi(v,['ricavi','utile'],Number.isSafeInteger)||!intero(v.perdite,0,3)||!intero(v.sedi,0,100))))
            throw Error('Revisioni del CDA non valide.');
        if(c.pianoIA!==undefined){
            const v=c.pianoIA;
            if(!oggetto(v)||!['risanamento','efficienza','innovazione','filiera','holding'].includes(v.tipo)||
                !intero(v.inizio,1,s.mese)||!intero(v.fine,v.inizio,v.inizio+23)||!intero(v.p,0,D.prodotti.length-1)||
                !intero(v.baseRicavi,0,1e12)||!intero(v.baseSedi,0,100)||!intero(v.obiettivoSedi,0,100))throw Error('Piano industriale non valido.');
        }
        if(c.alleanzaIA!==undefined){
            const v=c.alleanzaIA;
            if(!oggetto(v)||typeof v.partner!=='string'||v.partner.length>12||v.partner===id||
                !intero(v.p,0,D.prodotti.length-1)||!intero(v.inizio,1,s.mese)||v.fine!==v.inizio+11||
                !intero(v.quantita,0,1e12)||!intero(v.valore,0,1e12))throw Error('Alleanza commerciale non valida.');
        }
        if(c.dirigenti!==undefined&&(!oggetto(c.dirigenti)||Object.entries(c.dirigenti).some(([k,v])=>!Object.hasOwn(D.ruoli,k)||!oggetto(v)||typeof v.attivo!=='boolean'||!intero(v.budget,1000,50000)||!intero(v.riserva,0,1e12)||!intero(v.ultimo,0,s.mese)||!intero(v.speso,0,50000)||typeof v.esito!=='string')))throw Error('Mandato dirigente non valido.');
        for (const x of c.sedi) {
            if(!oggetto(x))throw Error('Sede non valida.');
            if(x.reparti!==undefined&&(x.tipo!=='impianto'||!oggetto(x.reparti)||Object.entries(x.reparti).some(([k,v])=>!Object.hasOwn(D.reparti,k)||!intero(v,1,3))))throw Error('Reparto non valido.');
            if(x.formatoNegozio!==undefined&&(x.tipo!=='negozio'||!Object.hasOwn(D.formati,x.formatoNegozio)||x.livello<D.formati[x.formatoNegozio].livello))throw Error('Formato commerciale non valido.');
            if (!oggetto(x) || ![1,2,3].includes(x.turni) || !intero(x.terreno,0,1e12) ||
                !Object.hasOwn(D.TIPI,x.tipo) || !D.citta[x.luogo] || !D.prodotti[x.p] ||
                typeof x.id !== 'string' || !intero(x.livello,1,5) || !intero(x.prezzo,0,1e7) || (x.tipo === 'negozio' && x.prezzo < 1) ||
                (x.priorita !== undefined && !intero(x.priorita,1,3)) || (x.giorniScorta !== undefined && !intero(x.giorniScorta,1,15)) ||
                (x.inventarioDedicato!==undefined && typeof x.inventarioDedicato!=='boolean') || !intero(x.personale,0,20) || !intero(x.ritmo,0,100) || !oggetto(x.ultimo) ||
                !campi(x,['valore','fondo','eta','morale','stato','salario','formazione'],Number.isFinite)) throw Error('Sede non valida.');
            if (x.assortimento!==undefined) {
                if (x.tipo!=='negozio' || !lista(x.assortimento) || x.assortimento.length>D.prodotti.length ||
                    x.assortimento.some(v=>!oggetto(v) || !intero(v.p,0,D.prodotti.length-1) || v.p===x.p ||
                        !intero(v.prezzo,1,1e7) || !oggetto(v.ultimo) || (v.rimossa!==undefined && typeof v.rimossa!=='boolean')) ||
                    new Set(x.assortimento.map(v=>v.p)).size!==x.assortimento.length ||
                    D.articoliNegozio(x).length>D.postiNegozio(x.livello)) throw Error('Assortimento del negozio non valido.');
            }
        }
        if (c.rotteFiliera!==undefined) {
            const rotte=c.rotteFiliera;
            if (!lista(rotte) || rotte.length>100 || rotte.some(r=>!oggetto(r) ||
                typeof r.da!=='string' || r.da.length<1 || r.da.length>80 || typeof r.a!=='string' || r.a.length<1 ||
                r.a.length>80 || r.da===r.a || !intero(r.q,1,5000) || (r.p!==undefined && !intero(r.p,0,D.prodotti.length-1)) ||
                (r.servizio!==undefined&&r.servizio!=='mandato'&&!D.servizioValido(r.servizio)) ||
                (r.priorita!==undefined&&!intero(r.priorita,1,3)) || (r.maxGiorno!==undefined&&!intero(r.maxGiorno,0,5000))) ||
                new Set(rotte.map(r=>JSON.stringify([r.da,r.a,r.p ?? c.sedi.find(x=>x.id===r.da)?.p]))).size!==rotte.length) throw Error('Collegamenti di filiera non validi.');
        }
        if(c.marchiNomi!==undefined&&(!oggetto(c.marchiNomi)||Object.entries(c.marchiNomi).some(([p,v])=>!/^\d+$/.test(p)||!D.prodotti[Number(p)]||typeof v!=='string'||v.length<2||v.length>48||/[\x00-\x1f\x7f]/.test(v))))throw Error('Marchi non validi.');
        if(c.licenzeMarchio!==undefined){
            const l=c.licenzeMarchio;
            if(!lista(l)||l.length>30||l.some(x=>!oggetto(x)||typeof x.id!=='string'||x.id.length>80||
                !intero(x.p,0,D.prodotti.length-1)||typeof x.partner!=='string'||x.partner===c.id||x.partner.length>12||
                typeof x.sede!=='string'||x.sede.length>80||![3,5,7].includes(x.aliquota)||!intero(x.inizio,1,1e6)||
                x.fine!==x.inizio+11||!intero(x.ricavi,0,1e12)||!intero(x.royalties,0,1e12)||x.royalties!==Math.floor(x.ricavi*x.aliquota/100))||
                new Set(l.map(x=>x.id)).size!==l.length)throw Error('Licenze commerciali non valide.');
        }
        if(c.direttore!==undefined){
            const d=c.direttore;
            if(!oggetto(d)||!['manutenzione','produzione','commerciale'].includes(d.ruolo)||!intero(d.riserva,0,1e12)||!intero(d.budget,1000,100000)||
                (d.inattivo!==undefined&&typeof d.inattivo!=='boolean')||!intero(d.mese,0,s.mese)||!intero(d.speso,0,100000)||!intero(d.interventi,0,500))throw Error('Mandato direttore non valido.');
        }
        if(c.contrattiAcquisto!==undefined){
            const a=c.contrattiAcquisto;
            if(!lista(a)||a.length>30||a.some(x=>!oggetto(x)||typeof x.id!=='string'||x.id.length>80||!intero(x.p,0,D.prodotti.length-1)||
                !intero(x.luogo,0,D.citta.length-1)||!intero(x.q,1,500)||!intero(x.prezzo,1,1e7)||!intero(x.inizio,1,1e6)||
                !intero(x.fine,x.inizio,x.inizio+11)||!intero(x.mese,0,s.mese)||!intero(x.consegnate,0,x.q))||
                new Set(a.map(x=>x.luogo+':'+x.p)).size!==a.length||new Set(a.map(x=>x.id)).size!==a.length)throw Error('Contratti di acquisto non validi.');
        }
        if(c.ordiniFornitura!==undefined){
            const o=c.ordiniFornitura;
            if(!lista(o)||o.length>100||o.some(x=>!oggetto(x)||!intero(x.p,0,D.prodotti.length-1)||!intero(x.luogo,0,D.citta.length-1)||
                !intero(x.target,1,5000)||!intero(x.prezzoMax,1,1e7)||!intero(x.riserva,0,1e12)||!intero(x.scadenza,1,1e6)||
                typeof x.fornitore!=='string'||x.fornitore.length>12||x.fornitore===c.id)||
                new Set(o.map(x=>x.luogo+':'+x.p)).size!==o.length)throw Error('Mandati di fornitura non validi.');
        }
        let scorte = 0;
        for (const [k,v] of Object.entries(c.magazzini)) {
            const [aa,bb,sede] = k.split(':'),a=Number(aa),b=Number(bb);
            if (sede&&!c.sedi.some(x=>x.id===sede&&x.luogo===a&&x.inventarioDedicato))throw Error('Inventario dedicato non valido.');
            if (!chiaveLocale.test(k) || !D.citta[a] || !D.prodotti[b] || !lista(v) || !v.every(statoLotto)) throw Error('Lotto non valido.');
            scorte += D.valoreLotti(v);
        }
        for (const t of c.transito) {
            if (!oggetto(t) || !D.citta[t.a] || !D.citta[t.b] || !D.prodotti[t.p] || !intero(t.arriva,D.oggi(s),4e6) ||
                (t.servizio!==undefined&&!D.servizioValido(t.servizio)) ||
                (t.sedeDest!==undefined&&!c.sedi.some(x=>x.id===t.sedeDest&&x.luogo===t.b&&x.inventarioDedicato))||!lista(t.lotti) || !t.lotti.length || !t.lotti.every(statoLotto)) throw Error('Spedizione non valida.');
            scorte += D.valoreLotti(t.lotti);
        }
        if(c.consegne!==undefined&&(!lista(c.consegne)||c.consegne.length>36||c.consegne.some(v=>!oggetto(v)||
            !intero(v.a,0,D.citta.length-1)||!intero(v.b,0,D.citta.length-1)||!intero(v.p,0,D.prodotti.length-1)||
            !intero(v.giorno,1,D.oggi(s))||!intero(v.costo,0,1e12)||!intero(v.unita,1,1e9)||
            !intero(v.ricevute,0,v.unita)||!D.servizioValido(v.servizio))))throw Error('Storico consegne non valido.');
        if (scorte !== D.saldo(c,'scorte') || D.sum(c.mutui.map(x => x.residuo)) !== D.debiti(c) ||
            (c.fido?.debito || 0) !== 0-D.saldo(c,'fidi')) throw Error('Saldi del salvataggio incoerenti.');
        if (c.ingressoMercato!==undefined && (!oggetto(c.ingressoMercato) ||
            !intero(c.ingressoMercato.mese,1,s.mese) || !intero(c.ingressoMercato.p,0,D.prodotti.length-1) ||
            !/^R\d+$/.test(id) || !D.archetipo(id,s))) throw Error('Ingresso del concorrente non valido.');
        if (c.mutui.some(m => !D.banca(m.bancaId) || !intero(m.mesi,1,120) || !intero(m.residuo,1,1e12)) ||
            c.depositiBanca.some(d => !D.banca(d.bancaId)) ||
            (c.fido && (!D.banca(c.fido.bancaId) || !intero(c.fido.debito,0,c.fido.limite)))) throw Error('Dati bancari non validi.');
    }

    function validaVita(s) {
        D.inizializzaVita(s);
        const percentuale = v=>Number.isFinite(v) && v>=0 && v<=1;
        const chiaveSettore=k=>{const [i,id]=k.split(':');return k===Number(i)+':'+id&&intero(Number(i),0,D.citta.length-1)&&Object.hasOwn(D.settori,id);};
        if(s.ricevuteLocali!==undefined && (!oggetto(s.ricevuteLocali)||Object.entries(s.ricevuteLocali).some(([k,q])=>
            !chiaveSettore(k)||!intero(q,0,1e12)))) throw Error('Consegne territoriali non valide.');
        if(s.settoriLocali!==undefined || s.meseSettori!==undefined){
            const indice=v=>Number.isFinite(v)&&v>=65&&v<=145;
            if(!oggetto(s.settoriLocali)||!intero(s.meseSettori,1,s.mese)||
                Object.entries(s.settoriLocali).some(([k,v])=>!chiaveSettore(k)||!oggetto(v)||
                    !campi(v,['prodotte','vendute','addetti','ricevute','capacita'],n=>intero(n,0,1e12))||
                    !indice(v.indice)||!Number.isFinite(v.delta)||Math.abs(v.delta)>80||!lista(v.storico)||
                    !intero(v.storico.length,1,12)||!v.storico.every(indice)||v.storico.at(-1)!==v.indice))
                throw Error('Settori territoriali non validi.');
        }
        if (!lista(s.vitaComuni) || s.vitaComuni.length!==D.citta.length || s.vitaComuni.some(v=>v!==null &&
            (!oggetto(v) || !intero(v.mese,1,s.mese) || !campi(v,['media','lavoro'],percentuale) ||
                !campi(v,['variazione','saldoNaturale','migrazione'],Number.isSafeInteger) ||
                (v.industria!==undefined&&!Number.isSafeInteger(v.industria)) || !lista(v.storico) || !v.storico.length || v.storico.length>18 || !v.storico.every(q=>intero(q,1,1e9)) ||
                !lista(v.bisogni) || v.bisogni.length!==D.panieri.length ||
                v.bisogni.some(b=>!oggetto(b)||!campi(b,['copertura','locale'],percentuale))))) {
            throw Error('Dati demografici non validi.');
        }
        for(const m of Object.values(s.mercati)){
            for(const v of [m,m?.corrente]){
                if(v && (v.budget!==undefined||v.speso!==undefined) &&
                    (!intero(v.budget,0,1e14)||!intero(v.speso,0,v.budget)))throw Error('Budget dei consumatori non valido.');
            }
        }
        if(s.migrazioniInterne!==undefined){
            const saldo=D.citta.map(()=>0);
            if(!lista(s.migrazioniInterne)||s.migrazioniInterne.length>D.citta.length||s.migrazioniInterne.some(r=>
                !oggetto(r)||!intero(r.da,0,saldo.length-1)||!intero(r.a,0,saldo.length-1)||r.da===r.a||!intero(r.q,1,1e9)))
                throw Error('Spostamenti demografici non validi.');
            for(const r of s.migrazioniInterne){saldo[r.da]-=r.q;saldo[r.a]+=r.q;}
            if(s.vitaComuni.some((v,i)=>!v||!Number.isSafeInteger(v.migrazioneEsterna)||
                saldo[i]+v.migrazioneEsterna!==v.migrazione||v.saldoNaturale+v.migrazione!==v.variazione))
                throw Error('Saldi demografici non riconciliati.');
        }
        if (!lista(s.offerteRami) || s.offerteRami.length>32 || s.offerteRami.some(o=>!oggetto(o) ||
            typeof o.id!=='string' || !/^\d+-ramo$/.test(o.id) || !campi(o,['venditore','acquirente'],v=>typeof v==='string'&&/^[A-Z0-9]{2,12}$/.test(v)) ||
            o.venditore===o.acquirente || !intero(o.luogo,0,D.citta.length-1) || !intero(o.prezzo,1,1e12) ||
            !intero(o.mese,1,s.mese) || o.scadenza!==o.mese+2 || !lista(o.sedi) || !intero(o.sedi.length,1,3) ||
            new Set(o.sedi).size!==o.sedi.length || o.sedi.some(id=>typeof id!=='string'||!id||id.length>80) ||
            (o.motivata!==undefined&&typeof o.motivata!=='boolean') ||
            (o.dialogo!==undefined&&(!lista(o.dialogo)||!intero(o.dialogo.length,1,4)||
                o.dialogo.some(v=>!oggetto(v)||!intero(v.mese,o.mese,s.mese)||!campi(v,['prezzo','proposta'],q=>intero(q,1,1e12))||
                    !['accettata','controproposta','rifiutata'].includes(v.risposta)||!Object.hasOwn(D.ragioniTrattativa,v.ragione))||
                o.dialogo.at(-1).prezzo!==o.prezzo))) ||
            new Set(s.offerteRami.map(o=>o.id)).size!==s.offerteRami.length) throw Error('Offerte di acquisizione non valide.');
        const idSocieta = v=>typeof v==='string' && /^[A-Z0-9]{2,12}$/.test(v);
        if(!lista(s.relazioniIA)||s.relazioniIA.length>80||s.relazioniIA.some(r=>!oggetto(r)||
            !campi(r,['giocatore','partner'],idSocieta)||r.giocatore===r.partner||!intero(r.fiducia,-5,5)||
            !campi(r,['accordi','rotture'],n=>intero(n,0,1e6)))||
            new Set(s.relazioniIA.map(r=>r.giocatore+'|'+r.partner)).size!==s.relazioniIA.length)
            throw Error('Relazioni societarie non valide.');
        if (!lista(s.cronacaEconomica) || s.cronacaEconomica.length>48 || s.cronacaEconomica.some(v=>!oggetto(v) ||
            !intero(v.mese,1,s.mese) || !['ingresso','uscita','cessione','opa','finanza','fusione','antitrust'].includes(v.tipo) ||
            typeof v.testo!=='string' || v.testo.length>300 || typeof v.id!=='string' || v.id.length>12 ||
            v.luogo!==null&&!intero(v.luogo,0,D.citta.length-1))) throw Error('Cronaca economica non valida.');
    }

    function validaSalvataggio(dati) {
        if (!oggetto(dati) || ![1,2,3,4,5].includes(dati.versione)) throw Error('Formato di salvataggio sconosciuto.');
        const s = dati.versione === D.VERSIONE ? dati : D.migra(dati);
        if (!campi(s,['societa','macro','borsa','private','portafoglio','mercati','flussi','carichi','traguardi','archivioSocieta','intragruppo','dividendiGruppo'],oggetto)
            || !campi(s,['pop','riserve','ordini','bandi','contratti','ultimiFlussi','novita','territori','annuali','frontiera'],lista)
            || [s.pop,s.riserve,s.territori].some(x => x.length !== D.citta.length) || s.frontiera.length !== D.prodotti.length
            || !intero(s.mese,1,99999) || !intero(s.giorno,1,30) || !intero(s.seme,0,4294967295) || !intero(s.sequenza,1,1e9)
            || !intero(s.macro.evento,0,D.eventi.length-1) || !intero(s.macro.fase,0,D.fasi.length-1)
            || !campi(s.macro,['tasso','energia','fiducia','prezzi','inflazione','spesa','salario','durata'],Number.isFinite)
            || !lista(s.macro.storia) || !Object.hasOwn(s.societa,D.CAPOGRUPPO) || Object.keys(s.societa).length > 38) {
            throw Error('Dati obbligatori del salvataggio mancanti.');
        }
        if (s.scenario) {
            const cfg = D.convalidaScenario(s.scenario.config);
            s.scenario.config = cfg;
            s.scenario.rivali = D.preparaRivali(s,cfg);
            s.mondo = D.generaMondo(cfg.seme);
        } else if (s.mondo?.formato === 0) s.mondo = D.attivaLottiStorici();
        else if (s.mondo) throw Error('Mappa e configurazione non corrispondono.');
        validaVita(s);
        for (const [id,c] of Object.entries(s.societa)) statoSocieta(s,c,id);
        if (s.fondazioneInAttesa !== undefined) {
            const c = s.societa[D.CAPOGRUPPO];
            const capitale = D.capitali['senza-azienda'].cassa;
            if (s.fondazioneInAttesa !== true || s.scenario?.config.profilo !== 'senza-azienda' ||
                c.sedi.length || c.sediCedute.length || c.transito.length || c.storico.length ||
                Object.keys(s.private).length || Object.keys(s.portafoglio).length || s.borsa[c.id] ||
                D.cassa(c) !== capitale || D.saldo(c,'capitale') !== -capitale ||
                Object.keys(c.conti).some(k => k !== 'cassa' && k !== 'capitale')) {
                throw Error('Capitale personale o fondazione non validi.');
            }
        }
        for (const [id,t] of Object.entries(s.borsa)) {
            if (!Object.hasOwn(s.societa,id) || t.id !== id || !intero(t.azioni,1,1e7) || !intero(t.proprie,0,t.azioni-1) ||
                !intero(t.prezzo,1,1e7) || !lista(t.storia) || D.posizioni(s,id).q > D.azioniVotanti(t)) throw Error('Listino non valido.');
        }
        if(!lista(s.opaIA)||s.opaIA.length>12||s.opaIA.some(o=>!oggetto(o)||typeof o.id!=='string'||!s.societa[o.acquirente]||!s.borsa[o.target]||o.acquirente===o.target||!intero(o.q,1,1e7)||!intero(o.prezzo,1,1e8)||!intero(o.inizio,1,s.mese)||o.fine!==o.inizio+2))throw Error('OPA non valida.');
        if(!lista(s.prestitiIA)||s.prestitiIA.length>38||s.prestitiIA.some(v=>!oggetto(v)||typeof v.id!=='string'||!s.societa[v.creditore]||!s.societa[v.debitore]||v.creditore===v.debitore||!intero(v.residuo,1,1e12)||!intero(v.rata,1,50000)||!Number.isFinite(v.tasso)||v.tasso<.02||v.tasso>.15||!intero(v.inizio,1,s.mese)||!intero(v.ultimo,v.inizio,s.mese)))throw Error('Finanziamento societario non valido.');
        for(const c of Object.values(s.societa)){
            if(D.saldo(c,'creditiGruppoIA')!==D.sum(s.prestitiIA.filter(v=>v.creditore===c.id).map(v=>v.residuo))||-D.saldo(c,'debitiGruppoIA')!==D.sum(s.prestitiIA.filter(v=>v.debitore===c.id).map(v=>v.residuo)))throw Error('Saldi finanziamenti societari incoerenti.');
        }
        if(s.estero!==undefined&&(!oggetto(s.estero)||Object.entries(s.estero).some(([k,v])=>{const [i,p]=k.split(':').map(Number);return !/^\d+:\d+$/.test(k)||!D.citta[i]||!D.prodotti[p]||!D.portuale(s,i)||!oggetto(v)||!intero(v.mese,1,s.mese)||!intero(v.importate,0,250)||!intero(v.esportate,0,180);})))throw Error('Dati commercio estero non validi.');
        const occupati = new Set();
        for (const c of Object.values(s.societa)) for (const x of c.sedi) {
            if (!x.lotto) continue;
            const lotto = s.mondo?.lotti[x.luogo].find(l => l.id === x.lotto);
            if (!lotto || !D.lottoCompatibile(lotto,x.tipo,x.p) || occupati.has(x.lotto) || x.zonaLotto !== lotto.zona ||
                x.terreno > x.valore || x.fondo > x.valore-x.terreno) throw Error('Dati immobiliari incoerenti.');
            occupati.add(x.lotto);
        }
        return s;
    }

    function snapshot(dati) {
        const copia = D.copia(dati);
        function congela(val) {
            if (val && typeof val === 'object') {
                for (const parte of Object.values(val)) congela(parte);
                Object.freeze(val);
            }
            return val;
        }
        return congela(copia);
    }

    Object.assign(D,{validaSalvataggio,snapshot});
})();
