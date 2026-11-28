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
    function investiRivale(s,c,id,acquista) {
        const t = s.borsa[id];
        if (!t || c.id === id) return 0;
        const m = c.investimenti[id] || {q:0,costo:0};
        const q = DI.quotazioneTitolo(s,id);
        const unitario = acquista ? q.lettera : q.denaro;
        const limite = t.capacita-t.volume;
        const quantita = acquista ? Math.min(flottante(s,id),limite,Math.max(0,round(t.azioni*clamp(.16*DI.profiloIA(s,c).pressione,.08,.32))-m.q),
            Math.floor(Math.max(0,cassa(c)-Math.max(38000,DI.riservaRivale(s,c)))*.17/unitario),600) : Math.min(m.q,limite,650);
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

    Object.assign(DI,{acquisisciSedeRivale,classi,archetipo,preventivoFido,apriFido,tassoFido,muoviFido,servizioFido,flottante,azioniVotanti,
        preventivoEmissione,emettiAzioni,limiteBuyback,riacquista,portaRamo,incorpora,investiRivale});
})();
