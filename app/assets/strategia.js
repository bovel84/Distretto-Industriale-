'use strict';

(() => {
    const {cassa,saldo,bilancio,registra,debiti,addebitoObbligatorio,spesa,round,clamp,sum,banca,merito,nuovaVoce,CAPOGRUPPO} = DI;
    const classi = {
        TSP:'costi',VDR:'premium',CDP:'verticale',FDN:'verticale',ACC:'costi',ORA:'opportunita',
        ELV:'premium',MER:'costi',FOR:'opportunita',VIT:'premium',POL:'opportunita',CAR:'costi'
    };
    const archetipi = {
        costi:{nome:'Leadership di costo',nota:'Riduce i costi di acquisto, vende a prezzi competitivi e privilegia produttività e volumi.'},
        premium:{nome:'Qualità e innovazione',nota:'Sviluppa tecnologia e marchio, acquista materie selezionate e cerca clienti meno sensibili al prezzo.'},
        verticale:{nome:'Integrazione verticale',nota:'Acquista terreni per materie e componenti che alimentano le proprie fabbriche e botteghe.'},
        opportunita:{nome:'Finanza e opportunità',nota:'Cerca domanda inevasa, sposta il capitale tra mercati e titoli e difende la liquidità.'}
    };
    const archetipo = (id,s) => archetipi[s?.societa[id]?.strategia || classi[id]];

    function preventivoFido(s,c,bancaId) {
        const b = banca(bancaId);
        if (!b) return {errore:'Banca assente.'};
        const rating = merito(c);
        const stato = bilancio(c);
        const tasso = clamp(s.macro.tasso+b.spread+.026+(6-rating.punti)*.004,.021,.21);
        const copertura = cassa(c)*.35+Math.max(0,stato.patrimonio-debiti(c)*.43)*.33+Math.max(0,rating.ebitda)*4.1;
        const massimo = Math.min(95000,Math.max(0,Math.floor(copertura/500)*500));
        const errore = c.fido ? 'Questa società ha già una linea attiva.'
            : stato.scaduti || c.insoluto || rating.punti < b.soglia ? 'Insoluti o merito insufficienti.'
            : massimo < 1000 ? 'Capacità di credito insufficiente.' : '';
        return {tasso,massimo,errore};
    }

    function apriFido(s,c,bancaId,limite,mesi) {
        const p = preventivoFido(s,c,bancaId);
        if (p.errore) return p.errore;
        const costo = Math.max(35,round(limite*.004));
        if (!Number.isSafeInteger(limite) || limite < 1000 || limite > p.massimo || ![6,12].includes(mesi)) return 'Importo o durata non ammessi.';
        if (costo > cassa(c)) return 'Cassa insufficiente per la commissione.';
        spesa(c,'commissioni',costo,'Apertura linea · '+banca(bancaId).nome,'finanziario');
        c.fido = {bancaId,limite,debito:0,scade:s.mese+mesi-1,spread:p.tasso-s.macro.tasso};
        return '';
    }

    const tassoFido = (s,f) => clamp(s.macro.tasso+f.spread,.015,.30);
    function muoviFido(s,c,importo,prelievo) {
        const f = c.fido;
        if (!f || !Number.isSafeInteger(importo) || importo <= 0) return 'Importo non valido.';
        if (prelievo) {
            if (importo > f.limite-f.debito || bilancio(c).scaduti || c.insoluto) return 'Disponibilità insufficiente o insoluti presenti.';
            registra(c,'Utilizzo linea di credito',[['cassa',importo],['fidi',-importo]],'finanziario');
            f.debito += importo;
        } else {
            if (importo > Math.min(f.debito,cassa(c))) return 'Importo oltre il saldo utilizzato o la cassa.';
            registra(c,'Rientro linea di credito',[['fidi',importo],['cassa',-importo]],'finanziario');
            f.debito -= importo;
        }
        return '';
    }

    function servizioFido(s,c) {
        const f = c.fido;
        if (!f) return;
        const costo = round(f.debito*tassoFido(s,f)/12+(f.limite-f.debito)*.004/12);
        addebitoObbligatorio(c,'interessi',costo,'Costo linea di credito');
        if (s.mese < f.scade) return;
        const quota = Math.min(cassa(c),f.debito);
        registra(c,'Chiusura linea di credito',[['fidi',f.debito],['cassa',-quota],['arretrati',quota-f.debito]],'finanziario');
        c.fido = null;
        if (DI.controllo(s,c.id)) DI.notizia(s,'Linea bancaria scaduta'+(quota < f.debito ? '. Capitale residuo tra i debiti scaduti.' : ' e chiusa.'),c.id);
    }

    function flottante(s,id) {
        const t = s.borsa[id];
        if (!t) return 0;
        const istituzionali = sum(Object.values(s.societa).map(c => c.investimenti?.[id]?.q || 0));
        return Math.max(0,t.azioni-(t.proprie || 0)-DI.posizioni(s,id).q-istituzionali);
    }
    const azioniVotanti = t => Math.max(1,t.azioni-(t.proprie || 0));

    function preventivoEmissione(s,c,percentuale) {
        const t = s.borsa[c.id];
        if (!t || !DI.controllo(s,c.id) || ![10,20,30].includes(percentuale)) return {errore:'La società deve essere quotata e amministrata dal gruppo.'};
        if (t.azioni >= 1000000) return {errore:'Raggiunto il limite di azioni previste dal gioco.'};
        if (t.ultimaEmissione === s.mese) return {errore:'La società ha già collocato azioni questo mese.'};
        if (bilancio(c).patrimonio < 1000) return {errore:'Un patrimonio insufficiente blocca il collocamento.'};
        const nuove = round(t.azioni*percentuale/100);
        const prezzo = Math.max(1,Math.floor(t.prezzo*.94));
        const valore = nuove*prezzo;
        const costo = Math.ceil(valore*.018);
        const quota = DI.posizioni(s,c.id).q/(azioniVotanti(t)+nuove);
        return {nuove,prezzo,valore,costo,quota,errore:''};
    }

    function emettiAzioni(s,c,percentuale) {
        const q = preventivoEmissione(s,c,percentuale);
        if (q.errore) return q.errore;
        const t = s.borsa[c.id];
        registra(c,'Emissione azioni',[['cassa',q.valore],['capitale',-q.valore]],'finanziario');
        registra(c,'Spese di collocamento',[['commissioni',q.costo],['cassa',-q.costo]],'finanziario');
        t.prezzo = Math.max(1,round((t.prezzo*t.azioni+q.valore)/(t.azioni+q.nuove)));
        t.azioni += q.nuove;
        t.ultimaEmissione = s.mese;
        return '';
    }

    function limiteBuyback(s,c) {
        const t = s.borsa[c.id];
        if (!t || !DI.controllo(s,c.id) || bilancio(c).scaduti || c.insoluto) return 0;
        const q = DI.quotazioneTitolo(s,c.id);
        return Math.max(0,Math.min(flottante(s,c.id),t.capacita-t.volume,Math.floor((cassa(c)-6000-6)/Math.ceil(q.lettera*1.0025))));
    }

    function riacquista(s,c,q) {
        const t = s.borsa[c.id];
        if (!t || !Number.isSafeInteger(q) || q < 1 || q > limiteBuyback(s,c)) return 'Quantità oltre la capacità di riacquisto della società.';
        const unitario = DI.quotazioneTitolo(s,c.id).lettera;
        const spesa = unitario*q;
        const commissione = Math.max(6,round(spesa*.0025));
        registra(c,'Riacquisto azioni proprie',[['azioniProprie',spesa],['commissioni',commissione],['cassa',-spesa-commissione]],'finanziario');
        t.proprie += q;
        t.volume += q;
        t.domanda += q;
        return '';
    }

    function portaRamo(s,idSede,nome,capitale) {
        const parent = s.societa[CAPOGRUPPO];
        const x = parent.sedi.find(z => z.id === idSede);
        if (!x) return {errore:'Sede della capogruppo assente.'};
        if(x.inventarioDedicato)return {errore:'Disattiva prima l’inventario dedicato per conferire il ramo.'};
        const settore = x.tipo === 'deposito' ? parent.settore : DI.prodotti[x.p].settoreId;
        const risultato = DI.nuovoVeicolo(s,nome,settore,x.luogo,capitale);
        if (typeof risultato === 'string') return {errore:risultato};
        const ramo = s.societa[risultato.id];
        if (DI.rilevaCosti(parent,x)) parent.sediCedute.push({...x});
        x.ultimo = {};
        if (x.assortimento) x.assortimento=x.assortimento.filter(v=>!v.rimossa).map(v=>({...v,ultimo:{}}));
        const prodotti=x.tipo==='negozio'?DI.articoliNegozio(x).map(v=>v.p):x.tipo==='impianto'?[x.p]:[];
        const lotti=prodotti.map(p=>[p,DI.preleva(parent,x.luogo,p,DI.scorta(parent,x.luogo,p))]);
        const scorte=sum(lotti.map(([,v])=>DI.valoreLotti(v)));
        const valore = x.valore-x.fondo+scorte;
        registra(parent,'Conferimento ramo · '+ramo.nome,
            [['impianti',-x.valore],['fondo',x.fondo],['scorte',-scorte],['partecipazioni',valore]]);
        registra(ramo,'Conferimento dalla capogruppo',
            [['impianti',x.valore],['fondo',-x.fondo],['scorte',scorte],['capitale',-valore]]);
        parent.sedi = parent.sedi.filter(z => z.id !== x.id);
        ramo.sedi.push(x);
        for (const [p,v] of lotti) if (v.length) DI.aggiungi(ramo,x.luogo,p,v);
        s.private[ramo.id] += valore;
        return {id:ramo.id};
    }

    function incorpora(s,id) {
        const parent = s.societa[CAPOGRUPPO];
        const target = s.societa[id];
        if(target?.licenzeMarchio?.some(x=>x.fine>=s.mese))return 'Chiudi prima le licenze di marchio della società da incorporare.';
        if(target?.contrattiAcquisto?.length)return 'Chiudi prima i contratti di acquisto della società da incorporare.';
        if(s.prestitiIA?.some(v=>v.creditore===id||v.debitore===id))return 'Estingui prima i finanziamenti societari.';
        if (!target || target === parent || DI.quota(s,id) < 1) return 'Serve il 100% dei diritti di voto della società da incorporare.';
        if (parent.sedi.length+target.sedi.length > 100 || parent.fido && target.fido) return 'Limite di sedi o due linee di credito attive. Chiudi prima una linea.';
        const privata = Boolean(s.private[id]);
        const costo = privata ? s.private[id] : DI.posizioni(s,id).costo;
        const conti = Object.entries(DI.conti).filter(([,v]) => ['attivo','passivo'].includes(v[1])).map(([k]) => [k,saldo(target,k)]);
        const patrimonio = sum(conti.map(([,v]) => v));
        registra(parent,'Fusione per incorporazione · '+target.nome,
            [...conti,[privata ? 'partecipazioni' : 'titoli',-costo],['riserve',costo-patrimonio]],'investimento');
        parent.sedi.push(...target.sedi);
        parent.transito.push(...target.transito);
        for (const [k,arr] of Object.entries(target.magazzini)) {
            const [luogo,p,sede] = k.split(':');
            DI.aggiungi(parent,Number(luogo),Number(p),arr,sede);
        }
        parent.fatture.push(...target.fatture);
        parent.mutui.push(...target.mutui);
        parent.depositiBanca.push(...target.depositiBanca);
        parent.fido ||= target.fido;
        parent.insoluto += target.insoluto;
        for (const [p,livello] of Object.entries(target.ricerca)) parent.ricerca[p] = Math.max(parent.ricerca[p] || 0,livello);
        for (const [p,progetto] of Object.entries(target.progetti)) {
            if (!parent.progetti[p] && progetto.obiettivo > (parent.ricerca[p] || 0)) parent.progetti[p] = progetto;
        }
        for (const [p,brand] of Object.entries(target.marchio)) parent.marchio[p] = Math.max(parent.marchio[p] || 0,brand*.91);
        for(const [p,nome] of Object.entries(target.marchiNomi||{}))(parent.marchiNomi||={})[p]??=nome;
        for (const [p,v] of Object.entries(target.investimenti)) {
            const posizione = s.portafoglio[p] ||= {q:0,costo:0};
            posizione.q += v.q;
            posizione.costo += v.costo;
        }
        for (const b of s.contratti) if (b.idSoc === id) b.idSoc = parent.id;
        s.archivioSocieta[id] = target.nome;
        delete s.private[id];
        delete s.portafoglio[id];
        delete s.borsa[id];
        delete s.societa[id];
        s.ordini = s.ordini.filter(o => o.titolo !== id);
        s.opaIA=(s.opaIA||[]).filter(o=>o.target!==id&&o.acquirente!==id);
        return '';
    }

    // Acquisizione di un cespite, non del controllo azionario del venditore.
    function acquisisciSedeRivale(s,acquirente,riserva){
        if(DI.controllo(s,acquirente.id)||acquirente.sedi.length>=100||!Number.isFinite(riserva)||riserva<0)return false;
        const candidati=Object.values(s.societa).filter(c=>c!==acquirente&&!DI.controllo(s,c.id)&&
            (cassa(c)<12000||c.insoluto||bilancio(c).scaduti>0)).flatMap(c=>c.sedi.filter(x=>
                !x.aperta&&x.tipo==='impianto'&&!x.inventarioDedicato&&DI.prodotti[x.p].settoreId===acquirente.settore&&
                (!DI.prodotti[x.p].risorsa||s.riserve[x.luogo][x.p]>0)&&!acquirente.sedi.some(z=>z.aperta&&z.p===x.p&&z.luogo===x.luogo))
            .map(x=>({c,x,prezzo:DI.ricavoCessione(x)})))
            .filter(v=>v.prezzo>0&&v.prezzo>=v.x.terreno&&cassa(acquirente)-v.prezzo>=riserva)
            .sort((a,b)=>a.prezzo-b.prezzo||a.x.id.localeCompare(b.x.id));
        const offerta=candidati.find(v=>{
            const prova={...v.x,aperta:true,approvv:'misto',ritmo:85,personale:Math.min(DI.organico(v.x),DI.posti(s,v.x.luogo)),valore:v.prezzo,fondo:0};
            const stima=DI.stimaImpianto(s,acquirente,prova);
            // L'integrazione a valle può giustificare l'acquisizione anche senza sbocco all'ingrosso.
            const bisogno=acquirente.sedi.filter(z=>z.aperta&&z.luogo===prova.luogo).reduce((tot,z)=>{
                if(z.tipo==='negozio'&&DI.articoliNegozio(z).some(a=>a.p===prova.p))return tot+Math.floor(DI.capacita(acquirente,z)/DI.articoliNegozio(z).length);
                if(z.tipo==='impianto')return tot+DI.capacita(acquirente,z)*(DI.prodotti[z.p].input.find(([p])=>p===prova.p)?.[1]||0);
                return tot;
            },0);
            const costi=DI.costiMensiliSede(s,prova);
            const evitato=DI.prezzoGrado(DI.quotazione(s,prova.luogo,prova.p),'standard');
            const beneficioInterno=Math.min(bisogno,stima.possibile)*(evitato-stima.costo)-costi.stipendi-costi.fissi-costi.tasseLocali-costi.ammortamenti;
            const beneficio=Math.max(stima.margine,beneficioInterno);
            return prova.personale>0&&beneficio>0&&v.prezzo/beneficio<=48;
        });
        if(!offerta)return false;
        const {c,x,prezzo}=offerta;
        const nuova={...DI.copia(x),id:nuovaVoce(s,'sede'),aperta:true,ritmo:85,approvv:'misto',personale:Math.min(DI.organico(x),DI.posti(s,x.luogo)),
            valore:prezzo,fondo:0,eta:0,ultimo:{},obiettivo:0,costoEdificio:prezzo-x.terreno};
        DI.cedi(c,x);
        registra(acquirente,'Acquisizione stabilimento · '+c.nome,[['impianti',prezzo],['cassa',-prezzo]],'investimento');
        acquirente.sedi.push(nuova);
        DI.notizia(s,acquirente.nome+' rileva uno stabilimento di '+c.nome+' a '+DI.citta[x.luogo].nome+'.',acquirente.id);
        return true;
    }
    // Il controllo è desunto dai voti realmente acquistati, mai da un flag.
    function azionistaControllante(s,id){
        const t=s.borsa[id];if(!t)return '';
        if(DI.controllo(s,id))return CAPOGRUPPO;
        return Object.values(s.societa).find(c=>c.id!==id&&(c.investimenti[id]?.q||0)*2>azioniVotanti(t))?.id||'';
    }
    const controllateIA=(s,id)=>Object.keys(s.borsa).filter(k=>azionistaControllante(s,k)===id&&id!==CAPOGRUPPO);
    const mandatiCda = {
        equilibrio:{nome:'Equilibrio',nota:'Le rotte senza preferenze usano il servizio standard.'},
        liquidita:{nome:'Tutela della liquidità',nota:'Le rotte senza preferenze usano il servizio economico.'},
        continuita:{nome:'Continuità della filiera',nota:'Le rotte di priorità alta senza preferenze usano il servizio espresso.'}
    };
    const esitiCda = {
        difesa:'Ridurre il rischio',
        selettivo:'Investire con prudenza',
        sviluppo:'Accelerare gli investimenti'
    };

    function impostaMandatoCda(c,tipo,riserva) {
        if(!Object.hasOwn(mandatiCda,tipo)||!Number.isSafeInteger(riserva)||riserva<0||riserva>1e12)
            return 'Controlla indirizzo e riserva minima.';
        c.mandatoCda={tipo,riserva};
        return '';
    }

    function quadroCda(s,c) {
        const ultimi=c.storico.slice(-3);
        const ricavi=sum(ultimi.map(v=>v.ricavi||0)),utile=sum(ultimi.map(v=>v.utile||0));
        const perdite=ultimi.filter(v=>v.utile<0).length;
        const riserva=DI.controllo(s,c.id)?(c.mandatoCda?.riserva||0):DI.riservaRivale(s,c);
        const cassaAttuale=cassa(c);
        const stato=bilancio(c);
        const margine=ricavi?utile/ricavi:0;
        const tensione=Boolean(c.insoluto||stato.scaduti||cassaAttuale<riserva*.65);
        const esito=tensione||perdite>=2&&cassaAttuale<riserva*1.35?'difesa':
            ultimi.length>=2&&margine>=.08&&cassaAttuale>Math.max(22000,riserva*1.85)?'sviluppo':'selettivo';
        return {mese:s.mese,esito,riserva,ricavi,utile,perdite,sedi:c.sedi.filter(x=>x.aperta).length};
    }

    function revisioneCda(s,c) {
        const quadro=quadroCda(s,c);
        const ultima=c.revisioniCda?.[0];
        if(ultima?.mese===s.mese||s.mese>1&&s.mese%3!==1&&!(quadro.esito==='difesa'&&ultima?.esito!=='difesa'))
            return;
        c.revisioniCda=[quadro,...(c.revisioniCda||[])].slice(0,8);
        if(ultima&&ultima.esito!==quadro.esito&&!DI.controllo(s,c.id))
            DI.notizia(s,c.nome+' aggiorna le priorità del CDA: '+esitiCda[quadro.esito].toLowerCase()+'.',c.id);
    }

    function pianoCda(s,c){
        if(DI.controllo(s,c.id))return null;
        const precedente=c.pianoIA,ultimi=c.storico.slice(-3);
        const crisi=c.insoluto>0||bilancio(c).scaduti>0||cassa(c)<11500||
            (ultimi.length===3&&ultimi.every(v=>v.utile<0)&&cassa(c)<DI.riservaRivale(s,c));
        if(precedente&&s.mese<=precedente.fine&&(!crisi||precedente.tipo==='risanamento'))return precedente;
        const azionista=azionistaControllante(s,c.id),holding=s.societa[azionista];
        const strategia=holding&&!DI.controllo(s,holding.id)?DI.profiloIA(s,holding).strategia:DI.profiloIA(s,c).strategia;
        const tipo=crisi?'risanamento':({costi:'efficienza',premium:'innovazione',verticale:'filiera',opportunita:'holding'})[strategia]||'efficienza';
        const sedi=c.sedi.filter(x=>x.aperta&&x.tipo!=='deposito');
        const focus=sedi.slice().sort((a,b)=>(b.ultimo.ricavi||0)-(a.ultimo.ricavi||0))[0]?.p??DI.prodotti.findIndex(b=>b.settoreId===c.settore&&b.consumo);
        const baseRicavi=sum(ultimi.map(v=>v.ricavi||0));
        const baseSedi=sedi.length;
        const obiettivoSedi=tipo==='risanamento'?baseSedi:Math.min(DI.profiloIA(s,c).sedi,baseSedi+(tipo==='filiera'?3:2));
        c.pianoIA={tipo,inizio:s.mese,fine:s.mese+(tipo==='risanamento'?5:23),p:Math.max(0,focus),baseRicavi,baseSedi,obiettivoSedi};
        DI.notizia(s,c.nome+' approva un piano di '+tipo+' fino al mese '+c.pianoIA.fine+'.',c.id);
        return c.pianoIA;
    }
    function alleanzaAttiva(s,c,p,id){
        const a=c.alleanzaIA;
        return Boolean(a&&a.p===p&&a.partner===id&&s.mese<=a.fine&&s.societa[id]&&!DI.controllo(s,c.id)&&!DI.controllo(s,id));
    }
    function valutaAlleanza(s,c){
        if(DI.controllo(s,c.id))return;
        if(c.alleanzaIA&&alleanzaAttiva(s,c,c.alleanzaIA.p,c.alleanzaIA.partner))return;
        delete c.alleanzaIA;
        if(s.mese<3||cassa(c)<18000||c.pianoIA?.tipo==='risanamento')return;
        const opzioni=[];
        for(const x of c.sedi.filter(x=>x.aperta&&x.tipo!=='deposito')){
            const beni=x.tipo==='impianto'?DI.prodotti[x.p].input.map(([p])=>p):DI.articoliNegozio(x).map(v=>v.p);
            for(const p of beni){
                const prezzo=DI.prezzoGrado(DI.quotazione(s,x.luogo,p),x.qualitaAcquisti||'standard');
                for(const o of DI.offerteDomestiche(s,c,x.luogo,p)){
                    const fornitore=s.societa[o.id];
                    if(!fornitore||DI.controllo(s,o.id)||!fornitore.sedi.some(z=>z.aperta&&z.tipo==='impianto'&&z.p===p)||o.giorni>1||o.stima>=prezzo)continue;
                    const costi=DI.datiLotti(DI.lotto(fornitore,o.da,p));
                    if(o.prezzo<costi.unitario||o.qualita<(x.qualitaAcquisti==='scelta'?73:0))continue;
                    opzioni.push({p,partner:o.id,score:(prezzo-o.stima)*o.q});
                }
            }
        }
        const v=opzioni.sort((a,b)=>b.score-a.score)[0];if(!v)return;
        c.alleanzaIA={p:v.p,partner:v.partner,inizio:s.mese,fine:s.mese+11,quantita:0,valore:0};
        DI.notizia(s,c.nome+' stipula un accordo di fornitura con '+s.societa[v.partner].nome+' per '+DI.prodotti[v.p].nome.toLowerCase()+'.',c.id);
    }
    function registraAlleanza(s,c,p,id,q,valore){
        if(alleanzaAttiva(s,c,p,id)){c.alleanzaIA.quantita+=q;c.alleanzaIA.valore+=valore;}
    }
    // Regolatore di gioco: quote osservate per prodotto e comune, incluse vendite esterne.
    function concentrazioneIA(s,acquirente,id){
        const gruppo=new Set([acquirente.id,...controllateIA(s,acquirente.id)]),target=new Set([id,...controllateIA(s,id)]);
        let massimo=0,blocco=null;
        for(const [k,m] of Object.entries(s.mercati)){
            const v=Object.entries(m.societa||{}),tot=sum(v.map(([,x])=>x.q||0))+(m.esterno||0);
            if(tot<30)continue;
            const a=sum(v.filter(([i])=>gruppo.has(i)).map(([,x])=>x.q||0))/tot;
            const b=sum(v.filter(([i])=>target.has(i)).map(([,x])=>x.q||0))/tot;
            if(a>=.10&&b>=.10&&a+b>massimo){massimo=a+b;blocco=k;}
        }
        return {quota:massimo,mercato:blocco,bloccata:massimo>.65};
    }
    function notiziaFinanza(s,tipo,testo,id){
        s.cronacaEconomica??=[];
        s.cronacaEconomica.unshift({mese:s.mese,tipo,testo:testo.slice(0,300),id,luogo:null});
        s.cronacaEconomica=s.cronacaEconomica.slice(0,48);
        DI.notizia(s,testo,id);
    }
    function propostaOPA(s,c,id){
        const t=s.borsa[id],target=s.societa[id],p=DI.posizioni(s,id);
        if(!t||!target||!p.q||DI.controllo(s,c.id)||c.id===id||azionistaControllante(s,c.id)||controllateIA(s,c.id).length>=3||controllateIA(s,id).length||
            (azionistaControllante(s,id)&&azionistaControllante(s,id)!==CAPOGRUPPO)||concentrazioneIA(s,c,id).bloccata)return null;
        const gia=c.investimenti[id]?.q||0,q=Math.floor(azioniVotanti(t)/2)+1-gia;
        if(q<1||q>p.q)return null;
        const prezzo=Math.ceil(DI.quotazioneTitolo(s,id).lettera*1.15);
        const valore=prezzo*q,commissione=Math.max(6,round(valore*.0025));
        if(valore+commissione>cassa(c)-DI.riservaRivale(s,c))return null;
        return {acquirente:c.id,target:id,q,prezzo,inizio:s.mese,fine:s.mese+2};
    }
    function cercaOPA(s,c){
        if(s.mese<12||DI.profiloIA(s,c).pressione<1.15||!['holding','filiera'].includes(c.pianoIA?.tipo))return;
        s.opaIA??=[];
        if(s.opaIA.length>=12||s.opaIA.some(o=>o.acquirente===c.id))return;
        const opzioni=Object.keys(s.borsa).map(id=>propostaOPA(s,c,id)).filter(Boolean).filter(o=>DI.valoreTeorico(s.societa[o.target])>=o.prezzo*s.borsa[o.target].azioni*.85);
        const o=opzioni.sort((a,b)=>a.q*a.prezzo-b.q*b.prezzo)[0];if(!o)return;
        o.id=nuovaVoce(s,'opa');s.opaIA.push(o);
        notiziaFinanza(s,'opa',c.nome+' presenta un’offerta pubblica per il controllo di '+s.societa[o.target].nome+'.',c.id);
    }
    function rispondiOPA(s,id,accetta){
        const o=s.opaIA?.find(v=>v.id===id);
        if(!o||typeof accetta!=='boolean'||o.fine<s.mese)return 'Offerta non disponibile.';
        if(!accetta){s.opaIA=s.opaIA.filter(v=>v!==o);return '';}
        const c=s.societa[o.acquirente],t=s.borsa[o.target],p=DI.posizioni(s,o.target),parent=s.societa[CAPOGRUPPO];
        if(!c||!t||!propostaOPA(s,c,o.target)||p.q<o.q||((c.investimenti[o.target]?.q||0)+o.q)*2<=azioniVotanti(t))return 'Le condizioni di controllo sono cambiate.';
        const valore=o.q*o.prezzo,fee=Math.max(6,round(valore*.0025));
        if(cassa(c)-valore-fee<DI.riservaRivale(s,c))return 'L’offerente non dispone più della liquidità necessaria.';
        const costo=o.q===p.q?p.costo:round(p.costo*o.q/p.q),esito=valore-costo,m=c.investimenti[o.target]||{q:0,costo:0};
        registra(parent,'Adesione OPA · '+o.target,[['cassa',valore],['titoli',-costo],[esito>=0?'plus':'commissioni',-esito]],'investimento');
        registra(c,'Acquisizione mediante OPA · '+o.target,[['titoli',valore+fee],['cassa',-valore-fee]],'investimento');
        s.portafoglio[o.target]={q:p.q-o.q,costo:p.costo-costo};
        c.investimenti[o.target]={q:m.q+o.q,costo:m.costo+valore+fee};
        s.opaIA=s.opaIA.filter(v=>v.target!==o.target);
        notiziaFinanza(s,'opa',c.nome+' acquisisce la maggioranza di '+s.societa[o.target].nome+' tramite OPA accettata.',c.id);return '';
    }
    // Finanziamenti tra holding IA e controllata: crediti/debiti separati dai mutui bancari.
    function finanziaIA(s,c,target,importo){
        if(!target||DI.controllo(s,c.id)||DI.controllo(s,target.id)||azionistaControllante(s,target.id)!==c.id||
            !Number.isSafeInteger(importo)||importo<1000||importo>50000||importo>cassa(c)-DI.riservaRivale(s,c)||s.prestitiIA?.some(v=>v.debitore===target.id))return false;
        registra(c,'Finanziamento a '+target.nome,[['creditiGruppoIA',importo],['cassa',-importo]],'investimento');
        registra(target,'Finanziamento da '+c.nome,[['cassa',importo],['debitiGruppoIA',-importo]],'finanziario');
        (s.prestitiIA??=[]).push({id:nuovaVoce(s,'prestitoIA'),creditore:c.id,debitore:target.id,residuo:importo,rata:Math.ceil(importo/12),tasso:Math.min(.15,Math.max(.02,s.macro.tasso+.02)),inizio:s.mese,ultimo:s.mese});
        notiziaFinanza(s,'finanza',c.nome+' finanzia '+target.nome+' per '+importo+' €.',c.id);return true;
    }
    function servizioPrestitiIA(s){
        for(const v of s.prestitiIA||[]){
            const c=s.societa[v.creditore],d=s.societa[v.debitore];
            if(!c||!d||v.ultimo>=s.mese)continue;
            v.ultimo=s.mese;
            const interesse=round(v.residuo*v.tasso/12),capitale=Math.min(v.rata,v.residuo);
            // Se manca cassa il capitale rimane dovuto; gli interessi maturati aumentano il debito.
            const pagInteresse=Math.min(interesse,cassa(d)),pagCapitale=Math.min(capitale,cassa(d)-pagInteresse),nonPagato=interesse-pagInteresse;
            registra(d,'Rata infragruppo · '+c.nome,[['interessi',interesse],['debitiGruppoIA',pagCapitale-nonPagato],['cassa',-pagCapitale-pagInteresse]],'finanziario');
            registra(c,'Incasso infragruppo · '+d.nome,[['rendite',-interesse],['creditiGruppoIA',nonPagato-pagCapitale],['cassa',pagCapitale+pagInteresse]],'operativo');
            v.residuo+=nonPagato-pagCapitale;
        }
        s.prestitiIA=(s.prestitiIA||[]).filter(v=>v.residuo>0);
    }
    function chiudiPrestitiIA(s,id){
        for(const v of s.prestitiIA||[]){
            if(v.debitore===id&&s.societa[v.creditore])registra(s.societa[v.creditore],'Svalutazione finanziamento IA',[['cali',v.residuo],['creditiGruppoIA',-v.residuo]]);
            else if(v.creditore===id&&s.societa[v.debitore])registra(s.societa[v.debitore],'Estinzione semplificata credito liquidato',[['debitiGruppoIA',v.residuo],['plus',-v.residuo]]);
        }
        s.prestitiIA=(s.prestitiIA||[]).filter(v=>v.creditore!==id&&v.debitore!==id);
    }
    function ricapitalizzaIA(s,c,d,importo){
        const t=s.borsa[d.id],v=c.investimenti[d.id];
        if(!t||!v||DI.controllo(s,c.id)||DI.controllo(s,d.id)||azionistaControllante(s,d.id)!==c.id||t.ultimaEmissione===s.mese||
            !Number.isSafeInteger(importo)||importo<1000||importo>50000||importo>cassa(c)-DI.riservaRivale(s,c))return false;
        const prezzo=Math.max(1,Math.ceil(t.prezzo*.95)),q=Math.floor(importo/prezzo),valore=q*prezzo;
        if(!q||t.azioni+q>1e6)return false;
        registra(c,'Sottoscrizione capitale · '+d.nome,[['titoli',valore],['cassa',-valore]],'investimento');
        registra(d,'Aumento capitale riservato',[['cassa',valore],['capitale',-valore]],'finanziario');
        v.q+=q;v.costo+=valore;t.azioni+=q;t.ultimaEmissione=s.mese;
        notiziaFinanza(s,'finanza',c.nome+' ricapitalizza '+d.nome+' per '+valore+' €.',c.id);return true;
    }
    function assistenzaHolding(s,c){
        if(DI.controllo(s,c.id)||s.mese%3)return;
        for(const id of controllateIA(s,c.id)){
            const d=s.societa[id],budget=Math.floor(Math.min(50000,Math.max(0,cassa(c)-DI.riservaRivale(s,c))*.20));
            if(budget<1000||cassa(d)>11500&&bilancio(d).scaduti===0)continue;
            if(bilancio(d).patrimonio<10000)ricapitalizzaIA(s,c,d,budget);
            else finanziaIA(s,c,d,budget);
        }
    }
    function condizioniFusioneIA(s,c,d){
        if(!d||!s.borsa[d.id]||DI.controllo(s,c.id)||DI.controllo(s,d.id)||azionistaControllante(s,d.id)!==c.id||
            c.sedi.length+d.sedi.length>100||c.fido&&d.fido||d.insoluto||bilancio(d).scaduti||saldo(d,'creditiGruppoIA')||saldo(d,'debitiGruppoIA')||
            (s.prestitiIA||[]).some(v=>v.creditore===d.id||v.debitore===d.id)||
            (d.contrattiAcquisto||[]).length||(d.ordiniFornitura||[]).length||
            (s.contratti||[]).some(v=>v.idSoc===d.id)||
            Object.values(s.societa).some(z=>(z.licenzeMarchio||[]).some(l=>(z===d||l.partner===d.id)&&l.fine>=s.mese))||
            Object.values(d.investimenti).some(v=>v.q||v.costo)||controllateIA(s,d.id).length)return false;
        return true;
    }
    function incorporaIA(s,c,id){
        const d=s.societa[id],t=s.borsa[id],parte=c.investimenti[id];
        if(!condizioniFusioneIA(s,c,d)||!parte||parte.q!==azioniVotanti(t))return false;
        // Eseguita tra due mesi contabili: nessuna riclassificazione di risultati correnti aperti.
        const conti=Object.entries(DI.conti).filter(([,v])=>['attivo','passivo'].includes(v[1])).map(([k])=>[k,saldo(d,k)]);
        const patrimonio=sum(conti.map(([,v])=>v)),costo=parte.costo;
        registra(c,'Fusione IA · '+d.nome,[...conti,['titoli',-costo],['riserve',costo-patrimonio]],'investimento');
        c.sedi.push(...d.sedi);c.transito.push(...d.transito);
        for(const [k,lotti] of Object.entries(d.magazzini)){
            const [luogo,p,sede]=k.split(':');DI.aggiungi(c,Number(luogo),Number(p),lotti,sede);
        }
        c.fatture.push(...d.fatture);c.mutui.push(...d.mutui);c.depositiBanca.push(...d.depositiBanca);c.fido ||= d.fido;
        for(const [p,v] of Object.entries(d.ricerca))c.ricerca[p]=Math.max(c.ricerca[p]||0,v);
        for(const [p,v] of Object.entries(d.progetti))if(!c.progetti[p]&&v.obiettivo>(c.ricerca[p]||0))c.progetti[p]=v;
        for(const [p,v] of Object.entries(d.marchio))c.marchio[p]=Math.max(c.marchio[p]||0,v);
        for(const [p,v] of Object.entries(d.marchiNomi||{}))(c.marchiNomi||={})[p]??=v;
        c.rotteFiliera=[...(c.rotteFiliera||[])];
        for(const r of d.rotteFiliera||[])DI.configuraRotta(c,r.da,r.a,r.q,r.p,r);
        delete c.investimenti[id];delete s.borsa[id];delete s.portafoglio[id];delete s.societa[id];
        s.archivioSocieta[id]=d.nome;
        s.ordini=s.ordini.filter(v=>v.titolo!==id);
        s.offerteRami=(s.offerteRami||[]).filter(v=>v.venditore!==id&&v.acquirente!==id);
        s.opaIA=(s.opaIA||[]).filter(v=>v.acquirente!==id&&v.target!==id);
        for(const z of Object.values(s.societa)){
            if(z.alleanzaIA?.partner===id)delete z.alleanzaIA;
            if(z.ordiniFornitura)z.ordiniFornitura=z.ordiniFornitura.filter(v=>v.fornitore!==id);
            if(z.licenzeMarchio)z.licenzeMarchio=z.licenzeMarchio.filter(v=>v.partner!==id);
        }
        notiziaFinanza(s,'fusione',c.nome+' incorpora '+d.nome+' dopo l’acquisto di tutti i diritti di voto.',c.id);return true;
    }
    function fusioniIA(s){
        if(s.mese<12||s.mese%3)return;
        for(const c of Object.values(s.societa)){
            if(DI.controllo(s,c.id)||DI.profiloIA(s,c).pressione<1.15)continue;
            for(const id of controllateIA(s,c.id)){
                const d=s.societa[id],t=s.borsa[id],v=c.investimenti[id];
                if(!condizioniFusioneIA(s,c,d))continue;
                const mancanti=azioniVotanti(t)-v.q;
                if(mancanti===0){incorporaIA(s,c,id);break;}
                if(mancanti>flottante(s,id))continue;
                const prezzo=DI.quotazioneTitolo(s,id).lettera,riserva=DI.riservaRivale(s,c);
                if(mancanti*prezzo*1.003+6>cassa(c)-riserva)continue;
                const q=Math.min(mancanti,Math.max(0,t.capacita-t.volume),1500);
                if(!q)continue;
                const valore=q*prezzo,fee=Math.max(6,round(valore*.0025));
                if(valore+fee>cassa(c)-riserva)continue;
                registra(c,'Acquisto azioni residue · '+id,[['titoli',valore+fee],['cassa',-valore-fee]],'investimento');
                v.q+=q;v.costo+=valore+fee;t.volume+=q;t.domanda+=q;
                if(v.q===azioniVotanti(t))incorporaIA(s,c,id);
                break;
            }
        }
    }
    function puoScalare(s,c,id){
        const t=s.borsa[id],target=s.societa[id];
        if(!t||!target||c.id===id||DI.controllo(s,c.id)||DI.controllo(s,id)||azionistaControllante(s,c.id)||azionistaControllante(s,id))return false;
        // Un solo livello di gruppo: evita catene circolari e controllo indiretto ambiguo.
        if(controllateIA(s,id).length||controllateIA(s,c.id).length>=3||concentrazioneIA(s,c,id).bloccata)return false;
        return DI.profiloIA(s,c).pressione>=1.15&&['holding','filiera'].includes(c.pianoIA?.tipo)&&!c.insoluto&&!bilancio(c).scaduti;
    }
    function cercaScalata(s,c){
        if(s.mese<7||cassa(c)<=DI.riservaRivale(s,c))return 0;
        const candidati=Object.values(s.borsa).filter(t=>puoScalare(s,c,t.id)).map(t=>{
            const target=s.societa[t.id],voti=azioniVotanti(t),gia=c.investimenti[t.id]?.q||0;
            const mancanti=Math.floor(voti/2)+1-gia;
            const prezzo=DI.quotazioneTitolo(s,t.id).lettera;
            const costo=Math.ceil(mancanti*prezzo*1.003)+6;
            const sinergia=target.settore===c.settore?1.2:1;
            const valutazione=DI.valoreTeorico(target)/(t.prezzo*t.azioni);
            return {id:t.id,score:valutazione*sinergia,costo,mancanti};
        }).filter(v=>v.mancanti>0&&v.mancanti<=flottante(s,v.id)&&v.costo<=cassa(c)-DI.riservaRivale(s,c)&&v.score>=1.05)
            .sort((a,b)=>b.score-a.score);
        const scelta=candidati[0];if(!scelta)return 0;
        const q=investiRivale(s,c,scelta.id,true,true);
        if(q){DI.notizia(s,c.nome+(azionistaControllante(s,scelta.id)===c.id?' acquisisce il controllo di ':' prosegue la scalata di ')+s.societa[scelta.id].nome+'.',c.id);}
        return q;
    }
    function investiRivale(s,c,id,acquista,scalata=false) {
        const t = s.borsa[id];
        if (!t || c.id === id || scalata&&(!acquista||!puoScalare(s,c,id))) return 0;
        const m = c.investimenti[id] || {q:0,costo:0};
        const q = DI.quotazioneTitolo(s,id);
        const unitario = acquista ? q.lettera : q.denaro;
        const limite = t.capacita-t.volume;
        const riserva=Math.max(scalata?18000:38000,DI.riservaRivale(s,c));
        const budget=Math.max(0,cassa(c)-riserva);
        const tetto=scalata?Math.floor(azioniVotanti(t)/2)+1:round(t.azioni*clamp(.16*DI.profiloIA(s,c).pressione,.08,.32));
        const quantita = acquista ? Math.min(flottante(s,id),limite,Math.max(0,tetto-m.q),
            Math.max(0,Math.floor((budget*(scalata?1:.17)-6)/(unitario*1.0025))),scalata?1500:600) : Math.min(m.q,limite,650);
        if(!acquista&&azionistaControllante(s,id)===c.id&&!c.insoluto&&bilancio(c).scaduti===0&&cassa(c)>=11500)return 0;
        if (!quantita) return 0;
        const valore = quantita*unitario;
        const commissione = Math.max(6,round(valore*.0025));
        if (acquista) {
            registra(c,'Investimento azionario · '+id,[['titoli',valore+commissione],['cassa',-valore-commissione]],'investimento');
            c.investimenti[id] = {q:m.q+quantita,costo:m.costo+valore+commissione};
        } else {
            const uscita = m.q === quantita ? m.costo : round(m.costo*quantita/m.q);
            const risultato = valore-commissione-uscita;
            registra(c,'Realizzo titoli · '+id,[['titoli',-uscita],['cassa',valore-commissione],
                [risultato >= 0 ? 'plus' : 'commissioni',-risultato]],'investimento');
            c.investimenti[id] = {q:m.q-quantita,costo:m.costo-uscita};
        }
        t.domanda += acquista ? quantita : -quantita;
        t.volume += quantita;
        return quantita;
    }

    Object.assign(DI,{mandatiCda,esitiCda,impostaMandatoCda,quadroCda,revisioneCda,condizioniFusioneIA,incorporaIA,fusioniIA,concentrazioneIA,notiziaFinanza,propostaOPA,cercaOPA,rispondiOPA,finanziaIA,servizioPrestitiIA,chiudiPrestitiIA,ricapitalizzaIA,assistenzaHolding,azionistaControllante,controllateIA,pianoCda,alleanzaAttiva,valutaAlleanza,registraAlleanza,puoScalare,cercaScalata,acquisisciSedeRivale,classi,archetipo,preventivoFido,apriFido,tassoFido,muoviFido,servizioFido,flottante,azioniVotanti,
        preventivoEmissione,emettiAzioni,limiteBuyback,riacquista,portaRamo,incorpora,investiRivale});
})();
