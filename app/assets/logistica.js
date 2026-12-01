'use strict';

(() => {
    const {citta,prodotti,round,sum,clamp,cassa,saldo,registra,oggi,giorniRotta} = DI;
    const chiave = (luogo,p,sede) => luogo+':'+p+(sede?':'+sede:'');
    const idInventario=x=>x?.inventarioDedicato?x.id:undefined;
    const COSTI_LOTTO = ['materie','lavorazione','nolo'];
    const serviziTrasporto = {
        economico:{nome:'Economico',tariffa:.78,tempo:1.6},
        standard:{nome:'Standard',tariffa:1,tempo:1},
        espresso:{nome:'Espresso',tariffa:1.55,tempo:.55}
    };
    const servizioValido = id => Object.hasOwn(serviziTrasporto,id);
    const lotto = (c,luogo,p,sede) => c.magazzini[chiave(luogo,p,sede)] || [];
    const quantitaLotti = arr => sum(arr.map(x => x.q));
    const valoreLotti = arr => sum(arr.map(x => x.costo));
    const scorta = (c,luogo,p,sede) => quantitaLotti(lotto(c,luogo,p,sede));
    const scortaSede=(c,x,p)=>scorta(c,x.luogo,p,idInventario(x));
    const valoreScorta = (c,luogo,p) => valoreLotti(lotto(c,luogo,p));
    const scortaTotale = (c,p) => sum(Object.entries(c.magazzini).filter(([k])=>Number(k.split(':')[1])===p).map(([,v])=>quantitaLotti(v)));
    const movimento = (c,luogo,p,sede) => (c.transito || []).filter(x => x.b === luogo && (p === undefined || x.p === p) && (x.sedeDest||undefined)===sede);
    const inArrivo = (c,luogo,p,sede) => sum(movimento(c,luogo,p,sede).map(x => quantitaLotti(x.lotti)));
    const arriviSede=(c,x,p)=>inArrivo(c,x.luogo,p,idInventario(x));
    const pesoStoccato = (c,luogo) => sum(Object.entries(c.magazzini)
        .filter(([k]) => k.startsWith(luogo+':')).map(([,r]) => quantitaLotti(r)));
    const depositi = (c,luogo) => c.sedi.filter(x => x.tipo === 'deposito' && x.luogo === luogo && x.aperta);
    const spazioTotale = (c,luogo) => 950+sum(depositi(c,luogo).map(d => round(520*d.livello*(d.fattoreLotto || 1))));
    const spazio = (c,luogo) => Math.max(0,spazioTotale(c,luogo)-pesoStoccato(c,luogo)-sum((c.transito||[]).filter(t=>t.b===luogo).map(t=>quantitaLotti(t.lotti))));
    const valoreInViaggio = c => sum((c.transito || []).map(x => valoreLotti(x.lotti)));
    const tronc2 = x => round(x*100)/100;

    function datiLotti(arr) {
        const q = quantitaLotti(arr);
        const costo = valoreLotti(arr);
        const qualità = q ? sum(arr.map(x => x.q*x.qualita))/q : 0;
        const componenti = Object.fromEntries(COSTI_LOTTO.map(k => [k,sum(arr.map(x => x.componenti[k]))]));
        return {q,costo,qualita:qualità,unitario:q ? costo/q : 0,componenti,rettifica:sum(arr.map(l => l.rettifica || 0))};
    }

    function qualitàLocale(c,luogo,p,sede) {
        return datiLotti(lotto(c,luogo,p,sede)).qualita;
    }

    function scadenza(s,c,luogo,p) {
        const mesi = prodotti[p].scadenza;
        return mesi ? oggi(s)+30*(mesi+Number(depositi(c,luogo).some(x => x.personale > 0))) : 0;
    }

    function creaLotto(s,c,luogo,p,q,costo,qualita,componenti) {
        return {q,costo,qualita:clamp(tronc2(qualita),0,100),creato:oggi(s),fino:scadenza(s,c,luogo,p),
            componenti:componenti || {materie:costo,lavorazione:0,nolo:0}};
    }

    function aggiungi(c,luogo,p,righe,sede) {
        const k = chiave(luogo,p,sede);
        const lotti = c.magazzini[k] ||= [];
        for (const r of righe) {
            if (r.q <= 0) continue;
            const carico = lotti.find(l => l.fino === r.fino && Math.floor(l.creato/5) === Math.floor(r.creato/5) &&
                Math.floor(l.qualita/10) === Math.floor(r.qualita/10));
            if (carico) {
                carico.qualita = tronc2((carico.qualita*carico.q+r.qualita*r.q)/(carico.q+r.q));
                carico.q += r.q;
                carico.costo += r.costo;
                carico.rettifica = (carico.rettifica || 0)+(r.rettifica || 0);
                for (const k of COSTI_LOTTO) carico.componenti[k] += r.componenti[k];
            } else lotti.push({...r,componenti:{...r.componenti}});
        }
        lotti.sort((a,b) => ((a.fino || Infinity)-(b.fino || Infinity)) || a.creato-b.creato);
    }

    function preleva(c,luogo,p,q,sede,seleziona) {
        const k = chiave(luogo,p,sede);
        const lotti = c.magazzini[k] || [];
        if (q > quantitaLotti(seleziona ? lotti.filter(seleziona) : lotti)) throw Error('Scorte insufficienti durante il prelievo');
        const uscita = [];
        let restante = q;
        while (restante > 0) {
            const posizione = seleziona ? lotti.findIndex(seleziona) : 0;
            const l = lotti[posizione];
            const n = Math.min(l.q,restante);
            const componenti = {};
            for (const k of COSTI_LOTTO) {
                const quota = n === l.q ? l.componenti[k] : round(l.componenti[k]*n/l.q);
                componenti[k] = quota;
                l.componenti[k] -= quota;
            }
            const costo = sum(Object.values(componenti));
            const rettifica = n === l.q ? l.rettifica || 0 : round((l.rettifica || 0)*n/l.q);
            uscita.push({...l,q:n,costo,componenti,rettifica});
            l.rettifica = (l.rettifica || 0)-rettifica;
            l.q -= n;
            l.costo -= costo;
            if (!l.q) lotti.splice(posizione,1);
            restante -= n;
        }
        if (!lotti.length) delete c.magazzini[k];
        return uscita;
    }

    function rimuoviScaduti(s,c,lotti) {
        const t = oggi(s);
        const scaduti = lotti.filter(l => l.fino && l.fino <= t);
        const calo = valoreLotti(scaduti);
        registra(c,'Svalutazione lotti scaduti',[['cali',calo],['scorte',-calo]]);
        return lotti.filter(l => !l.fino || l.fino > t);
    }

    function deperimento(s,c) {
        for (const [k,arr] of Object.entries(c.magazzini)) {
            const validi = rimuoviScaduti(s,c,arr);
            if (validi.length) c.magazzini[k] = validi;
            else delete c.magazzini[k];
        }
    }

    function efficienzaHub(c,a,b) {
        return c?.sedi.some(x => x.tipo === 'deposito' && x.zonaLotto==='logistica' && x.aperta && x.personale && (x.luogo === a || x.luogo === b)) ? 1.22 : 1;
    }

    const noloUnitario = (s,a,b,c,servizio='standard') => DI.distanza(s,a,b)*.038*s.macro.energia/efficienzaHub(c,a,b)*serviziTrasporto[servizio].tariffa;
    const nolo = (s,a,b,q,c,servizio) => round(noloUnitario(s,a,b,c,servizio)*q);
    function giorniServizio(s,a,b,c,servizio='standard') {
        const giorni=giorniRotta(s,a,b,c);
        if(!giorni||servizio==='standard')return giorni;
        return servizio==='espresso'?Math.max(1,Math.floor(giorni*serviziTrasporto.espresso.tempo)):
            Math.ceil(giorni*serviziTrasporto.economico.tempo);
    }
    const scadeDopo = giorno => l => !l.fino || l.fino>giorno;
    const capacitàCorriere = (s,a,b) => round(220*Math.min(DI.profilo(s,a).infrastruttura,DI.profilo(s,b).infrastruttura));
    function residuoCorriere(s,a,b) {
        if (a === b) return Infinity;
        const k = a+':'+b;
        return Math.max(0,capacitàCorriere(s,a,b)-(s.carichi[k] || 0));
    }

    function spedizione(s,c,p,a,b,lotti,costo,sedeDest,servizio='standard') {
        if (a === b) return aggiungi(c,b,p,lotti,sedeDest);
        const q = quantitaLotti(lotti);
        const k = a+':'+b;
        s.carichi[k] = (s.carichi[k] || 0)+q;
        lotti[0].componenti.nolo += costo;
        lotti[0].costo += costo;
        const partita = {id:DI.nuovaVoce(s,'sped'),p,a,b,parte:oggi(s),arriva:oggi(s)+giorniServizio(s,a,b,c,servizio),lotti,costo,servizio};
        if(sedeDest)partita.sedeDest=sedeDest;
        c.transito.push(partita);
        const flusso = c.id+':'+a+':'+b+':'+p;
        const r = s.flussi[flusso] ||= {id:c.id,p,a,b,q:0,costo:0};
        r.q += q;
        r.costo += costo;
    }

    function trasferisci(s,c,p,a,b,q,sedeDa,sedeDest,servizio='standard') {
        if (!servizioValido(servizio)||!Number.isSafeInteger(q) || q < 1 || a === b && sedeDa===sedeDest || !citta[a] || !citta[b] || !prodotti[p] ||
            q > scorta(c,a,p,sedeDa) || a!==b && q > spazio(c,b)) return 'Controlla quantità, spazio e destinazione.';
        if (q > residuoCorriere(s,a,b)) return 'Capacità della tratta esaurita oggi. Riduci il carico o avanza un giorno.';
        const utilizzabili=a!==b?scadeDopo(oggi(s)+giorniServizio(s,a,b,c,servizio)):undefined;
        if(utilizzabili&&q>quantitaLotti(lotto(c,a,p,sedeDa).filter(utilizzabili)))
            return 'Parte della merce scade prima della consegna. Riduci il carico o scegli un servizio più rapido.';
        const costo = nolo(s,a,b,q,c,servizio);
        if (costo > cassa(c)) return 'Cassa insufficiente per la spedizione.';
        const lotti = preleva(c,a,p,q,sedeDa,utilizzabili);
        registra(c,'Nolo tra depositi',[['scorte',costo],['cassa',-costo]],'operativo');
        spedizione(s,c,p,a,b,lotti,costo,sedeDest,servizio);
        return '';
    }

    const riceveProdotto = (sede,p) => sede.tipo==='deposito' || (sede.tipo==='negozio' ? DI.articoliNegozio(sede).some(v=>v.p===p) :
        sede.tipo==='impianto' && prodotti[sede.p].input.some(([i])=>i===p));
    const sorgentiRotta = (c,p) => c.sedi.filter(x=>x.tipo==='impianto' && x.p===p || x.tipo==='deposito' && (x.aperta && scortaSede(c,x,p)>0 || c.rotteFiliera?.some(r=>r.a===x.id && (r.p ?? c.sedi.find(z=>z.id===r.da)?.p)===p) || c.rotteFiliera?.some(r=>r.da===x.id && r.p===p)));
    const destinazioniRotta = (c,p) => c.sedi.filter(x=>riceveProdotto(x,p));

    function sediRotta(c,da,a,bene) {
        const origine=c.sedi.find(x=>x.id===da && ['impianto','deposito'].includes(x.tipo));
        const destinazione=c.sedi.find(x=>x.id===a);
        if (!origine || !destinazione || da===a) return null;
        const p=origine.tipo==='impianto'?origine.p:bene;
        if (!Number.isSafeInteger(p) || !prodotti[p] || (bene!==undefined && bene!==p) || !riceveProdotto(destinazione,p)) return null;
        return {origine,destinazione,p};
    }

    function limiteTrasferimento(s,c,p,a,b,sedeDa,sedeDest,servizio='standard',riserva=0) {
        if(a===b)return sedeDa===sedeDest?0:scorta(c,a,p,sedeDa);
        const fino = oggi(s)+giorniServizio(s,a,b,c,servizio);
        const spedibili = quantitaLotti(lotto(c,a,p,sedeDa).filter(scadeDopo(fino)));
        return Math.min(spedibili,spazio(c,b),residuoCorriere(s,a,b),Math.floor((Math.max(0,cassa(c)-riserva)+.499)/noloUnitario(s,a,b,c,servizio)));
    }
    function limiteRotta(s,c,v,servizio,riserva){return limiteTrasferimento(s,c,v.p,v.origine.luogo,v.destinazione.luogo,idInventario(v.origine),idInventario(v.destinazione),servizio,riserva);}
    function spedisciSedi(s,c,v,q,servizio){return trasferisci(s,c,v.p,v.origine.luogo,v.destinazione.luogo,q,idInventario(v.origine),idInventario(v.destinazione),servizio);}
    function liberaInventario(c,x){
        for(const [k,lotti] of Object.entries(c.magazzini)){
            const [luogo,p,id]=k.split(':');
            if(id!==x.id)continue;
            aggiungi(c,Number(luogo),Number(p),lotti);delete c.magazzini[k];
        }
        for(const t of c.transito)if(t.sedeDest===x.id)delete t.sedeDest;
    }
    function configuraInventario(c,x,attivo){
        if(typeof attivo!=='boolean')return 'Modalità inventario non valida.';
        if(!attivo)liberaInventario(c,x);
        x.inventarioDedicato=attivo;
        // Ricostruisci il grafo: due inventari separati possono coincidere dopo una disattivazione.
        if(c.rotteFiliera?.length){const vecchie=c.rotteFiliera;c.rotteFiliera=[];for(const r of vecchie)configuraRotta(c,r.da,r.a,r.q,r.p,r);}
        return '';
    }
    function assegnaInventario(s,c,x,p,q,verso){
        if(!x.inventarioDedicato||!Number.isSafeInteger(p)||!prodotti[p]||!Number.isSafeInteger(q)||q<1||typeof verso!=='boolean')
            return 'Controlla sede, prodotto e quantità.';
        if(verso&&!riceveProdotto(x,p)&&!(x.tipo==='impianto'&&x.p===p))return 'Prodotto non compatibile con la sede.';
        return trasferisci(s,c,p,x.luogo,x.luogo,q,verso?undefined:x.id,verso?x.id:undefined);
    }
    function riservaLocale(s,c,d) {
        const v=sediRotta(c,d.da,d.a,d.p);
        if(!v||v.origine.luogo!==v.destinazione.luogo||idInventario(v.origine)||idInventario(v.destinazione))
            return 'Le sedi devono condividere il deposito comunale.';
        if(!Number.isSafeInteger(d.q)||d.q<1||d.q>5000||d.q>scortaSede(c,v.origine,v.p))
            return 'Quantità superiore alle scorte comuni disponibili.';
        // Tutti i vincoli sono verificati prima di separare la destinazione.
        configuraInventario(c,v.destinazione,true);
        return assegnaInventario(s,c,v.destinazione,v.p,d.q,true);
    }

    function contenutoInventario(c,x){
        return prodotti.map((_,p)=>({p,q:scortaSede(c,x,p),arrivi:arriviSede(c,x,p)})).filter(v=>v.q||v.arrivi);
    }

    function configuraRotta(c,da,a,q,bene,opzioni={}) {
        const rotte=c.rotteFiliera || [];
        const origine=c.sedi.find(x=>x.id===da);
        const attuale=rotte.find(r=>r.da===da && r.a===a && (r.p ?? origine?.p)===(bene ?? origine?.p));
        if (q===0) {
            if (!attuale) return 'Collegamento assente.';
            c.rotteFiliera=rotte.filter(r=>r!==attuale);
            return '';
        }
        const sedi=sediRotta(c,da,a,bene);
        if (!sedi || sedi.origine.luogo===sedi.destinazione.luogo && idInventario(sedi.origine)===idInventario(sedi.destinazione) || !Number.isSafeInteger(q) || q<1 || q>5000) return 'Controlla sedi e scorta obiettivo.';
        const {servizio=attuale?.servizio??'mandato',priorita=attuale?.priorita??2,maxGiorno=attuale?.maxGiorno??0}=opzioni;
        if((servizio!=='mandato'&&!servizioValido(servizio))||![1,2,3].includes(priorita)||
            !Number.isSafeInteger(maxGiorno)||maxGiorno<0||maxGiorno>5000)return 'Servizio, priorità o limite giornaliero non valido.';
        const rotta={da,a,q,servizio,priorita,maxGiorno};
        if(sedi.origine.tipo==='deposito')rotta.p=sedi.p;
        if (attuale) Object.assign(attuale,rotta);
        else if (rotte.length>=100) return 'Raggiunto il limite dei collegamenti.';
        else {
            // Evita cicli di rifornimento dello stesso bene tra comuni.
            const nodo=x=>x.luogo+':'+(idInventario(x)||'comune');
            const visto=new Set(), partenza=nodo(sedi.origine);
            const raggiunge=i=>{
                if(i===partenza)return true;
                if(visto.has(i))return false;
                visto.add(i);
                return rotte.some(r=>{const v=sediRotta(c,r.da,r.a,r.p);return v && v.p===sedi.p && nodo(v.origine)===i && raggiunge(nodo(v.destinazione));});
            };
            if(raggiunge(nodo(sedi.destinazione)))return 'Collegamento circolare: scegli una destinazione a valle.';
            c.rotteFiliera=[...rotte,rotta];
        }
        return '';
    }

    function servizioRotta(c,r) {
        if(r.servizio&&r.servizio!=='mandato')return r.servizio;
        if(c.mandatoCda?.tipo==='liquidita')return 'economico';
        if(c.mandatoCda?.tipo==='continuita'&&r.priorita===3)return 'espresso';
        return 'standard';
    }

    function eseguiRotteFiliera(s,c) {
        if (!c.rotteFiliera?.length) return;
        const valide=new Set(c.rotteFiliera);
        for(const r of [...c.rotteFiliera].sort((a,b)=>(b.priorita??2)-(a.priorita??2))){
            const sedi=sediRotta(c,r.da,r.a,r.p);
            if (!sedi) {valide.delete(r);continue;}
            const {origine,destinazione,p}=sedi;
            if (origine.tipo==='deposito' && (!origine.aperta || !origine.personale)) continue;
            if (!destinazione.aperta || !destinazione.personale || destinazione.tipo!=='deposito' && !destinazione.ritmo) continue;
            const servizio=servizioRotta(c,r);
            const mancanti=r.q-scortaSede(c,destinazione,p)-arriviSede(c,destinazione,p);
            const q=Math.min(mancanti,r.maxGiorno||Infinity,limiteRotta(s,c,sedi,servizio,c.mandatoCda?.riserva||0));
            if (q>0) spedisciSedi(s,c,sedi,q,servizio);
        }
        if(valide.size!==c.rotteFiliera.length)c.rotteFiliera=c.rotteFiliera.filter(r=>valide.has(r));
    }

    function prelevaDaRete(s,c,p,luogo,q) {
        let mancanti = Math.max(0,q-scorta(c,luogo,p)-inArrivo(c,luogo,p));
        if (!mancanti) return 0;
        for (const a of DI.connessi(s,luogo)) {
            if (a === luogo) continue;
            const n = Math.min(mancanti,limiteTrasferimento(s,c,p,a,luogo,undefined,undefined));
            if (n < 1) continue;
            const saldo = trasferisci(s,c,p,a,luogo,n);
            if (!saldo) mancanti -= n;
            if (mancanti <= 0) return 0;
        }
        return mancanti;
    }

    function arrivi(s,c) {
        const oggiNumero = oggi(s);
        const future = [];
        for (const t of c.transito) {
            if (t.arriva > oggiNumero) {
                future.push(t);
                continue;
            }
            const lotti = rimuoviScaduti(s,c,t.lotti);
            if (lotti.length) aggiungi(c,t.b,t.p,lotti,t.sedeDest && c.sedi.some(x=>x.id===t.sedeDest&&x.inventarioDedicato)?t.sedeDest:undefined);
            if(t.a!==t.b)DI.registraArrivoLocale(s,t.b,t.p,quantitaLotti(lotti));
            (c.consegne ||= []).unshift({p:t.p,a:t.a,b:t.b,costo:t.costo,giorno:oggiNumero,
                unita:quantitaLotti(t.lotti),ricevute:quantitaLotti(lotti),servizio:t.servizio||'standard'});
            if(c.consegne.length>36)c.consegne.length=36;
        }
        c.transito = future;
    }

    function normalizzaLotti(s,c,legacy = false) {
        c.transito ??= [];
        const t = oggi(s);
        for (const [k,lotti] of Object.entries(c.magazzini)) {
            const p = Number(k.split(':')[1]);
            for (const l of lotti) {
                if (legacy) l.fino = l.fino ? Math.max(t,(l.fino-1)*30+1) : 0;
                l.creato ??= t;
                l.qualita ??= prodotti[p].risorsa ? 66 : 63;
                l.componenti ??= {materie:l.costo,lavorazione:0,nolo:0};
            }
        }
    }

    Object.assign(DI,{idInventario,scortaSede,arriviSede,limiteRotta,spedisciSedi,liberaInventario,configuraInventario,assegnaInventario,contenutoInventario,riservaLocale,COSTI_LOTTO,lotto,quantitaLotti,valoreLotti,scorta,valoreScorta,scortaTotale,movimento,inArrivo,
        pesoStoccato,spazioTotale,spazio,valoreInViaggio,datiLotti,qualitàLocale,efficienzaHub,creaLotto,aggiungi,preleva,
        deperimento,noloUnitario,nolo,spedizione,residuoCorriere,trasferisci,limiteTrasferimento,sorgentiRotta,destinazioniRotta,sediRotta,configuraRotta,eseguiRotteFiliera,prelevaDaRete,arrivi,normalizzaLotti,
        serviziTrasporto,servizioValido,giorniServizio,servizioRotta,capacitàCorriere});
})();
