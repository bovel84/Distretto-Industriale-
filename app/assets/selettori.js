'use strict';

(() => {
    const D = DI;
    const {sum,round,clamp} = D;

    function fornita(s,i,p) {
        const voce = D.quotazione(s,i,p);
        const m = voce.ultimo;
        const parziale = m.corrente;
        const dati = parziale || (m.mese ? m : null);
        const operatori = Object.entries(dati?.societa || {}).filter(([id,v]) => s.societa[id] && v.q > 0).map(([id,v]) =>
            ({id,q:v.q,prezzo:v.totale/v.q,qualita:v.qualita === undefined ? null : v.qualita/v.q,marchio:s.societa[id].marchio[p] || .03}));
        const volume = sum(operatori.map(x => x.q))+(dati?.esterno || 0);
        const capacita = sum(Object.values(s.societa).flatMap(c => c.sedi.filter(x=>x.aperta && x.luogo===i).map(x=>D.vistaReferenza(c,x,p)?.capacitaReferenza || 0)));
        return {voce,dati,operatori,volume,offertaNominale:capacita+voce.esterno,osservata:dati?.domanda || 0};
    }

    function confrontoMercato(s,c,i,p) {
        const mercato = fornita(s,i,p);
        const pos = mercato.operatori.find(o => o.id === c.id);
        const sito=c.sedi.filter(x=>x.aperta && x.luogo===i).map(x=>D.vistaReferenza(c,x,p)).find(Boolean);
        const noi = pos || (sito ? {id:c.id,q:0,prezzo:sito.prezzo,qualita:D.qualitàLocale(c,i,p) || null,marchio:c.marchio[p] || .03} : null);
        const rivale = mercato.operatori.filter(o => o.id!==c.id).sort((a,b) => b.q-a.q)[0];
        const mediana = {prezzo:null,qualita:null,marchio:null};
        for (const k of Object.keys(mediana)) {
            const campione = mercato.operatori.filter(o => Number.isFinite(o[k]));
            const q = sum(campione.map(o => o.q));
            mediana[k] = q ? sum(campione.map(o => o.q*o[k]))/q : k === 'prezzo' ? mercato.voce.prezzo : null;
        }
        return {noi,media:mediana,leader:rivale,quota:pos && mercato.volume ? pos.q/mercato.volume : 0,...mercato};
    }

    function stimaNegozio(s,c,x,prezzo = x.prezzo,budget = 0) {
        const p = x.p, i = x.luogo;
        const listino = D.quotazione(s,i,p);
        const grado = x.qualitaAcquisti || 'standard';
        const prezzoAcquisto = D.prezzoGrado(listino,grado);
        const lotti = D.datiLotti([...D.lotto(c,i,p,D.idInventario(x)),...D.movimento(c,i,p,D.idInventario(x)).flatMap(t=>t.lotti)]);
        const qualita = lotti.q ? lotti.qualita : D.qualitàImportata(s,i,p,grado);
        const marchio = clamp((c.marchio[p] || .03)+Math.min(.30,((c.campagne[p] || 0)+budget)/18000),0,1.1);
        const pesi = D.attrattivaFasce(s,{...x,prezzo},listino.prezzo,qualita,marchio);
        const attivi = Object.values(s.societa).flatMap(k => k.sedi.filter(r=>r.luogo===i && (k.id!==c.id || r.id!==x.id)).map(r=>D.vistaReferenza(k,r,p)).filter(r=>r?.capacitaReferenza>0).map(r =>
            D.attrattivaFasce(s,r,listino.prezzo,D.qualitàLocale(k,i,p,D.idInventario(r)) || 60,k.marchio[p] || .03)));
        const fasce=D.profilo(s,i).fasce,offerte=[pesi,...attivi];
        const forza=sum(offerte.map(v=>sum(v.map((w,j)=>w*fasce[j]))));
        const esterno=Math.min(listino.esterno,listino.domanda*.65/(1+forza));
        const scelta=D.sceltaClientela(fasce,offerte)[0];
        const segmenti=scelta.segmenti.map(v=>v*(listino.domanda-esterno));
        const interesse=sum(segmenti);
        const limiteBudget=D.prodotti[p].consumo?D.budgetConsumo(s,i,listino)/prezzo:Infinity;
        const domanda=Math.floor(Math.min(round(interesse),limiteBudget));
        const capacita = D.capacita(c,x);
        const acquisti = x.approvv === 'misto' && prezzo >= prezzoAcquisto*1.03
            ? Math.min(listino.disponibili,D.spazio(c,i),Math.floor(Math.max(0,D.cassa(c)-budget)/prezzoAcquisto)) : 0;
        const vendite = Math.max(0,Math.min(domanda,capacita,lotti.q+acquisti));
        const costoVenduto = Math.min(vendite,lotti.q)*lotti.unitario+Math.max(0,vendite-lotti.q)*prezzoAcquisto;
        const costi = D.costiMensiliSede(s,x);
        const margine = round(prezzo*vendite-costoVenduto-costi.stipendi-costi.fissi-costi.tasseLocali-costi.ammortamenti-budget);
        return {domanda,segmenti:segmenti.map(v=>interesse?v*domanda/interesse:0),vendite,margine,capacita,qualita,costoUnitario:vendite ? costoVenduto/vendite : prezzoAcquisto};
    }

    function stimaImpianto(s,c,x,obiettivo = x.obiettivo,turni = x.turni || 1,ritmo = x.ritmo) {
        const p = D.prodotti[x.p];
        const i = x.luogo;
        const sede = {...x,turni,ritmo};
        const capacita = D.capacita(c,sede);
        const piano = obiettivo ? Math.min(obiettivo,capacita) : capacita;
        const input = p.input.map(([k,dose]) => {
            const lotti = D.datiLotti(D.lotto(c,i,k,D.idInventario(x)));
            const acquisto = D.quotazione(s,i,k);
            const transito = D.arriviSede(c,x,k);
            const unita = lotti.q+transito;
            const listino = D.prezzoGrado(acquisto,x.qualitaAcquisti);
            const esterni = x.approvv === 'misto' ? Math.min(acquisto.disponibili,Math.floor(D.cassa(c)/listino)) : 0;
            const prezzo = lotti.q ? lotti.unitario : listino;
            return {p:k,dose,qualita:lotti.qualita,scorte:lotti.q,inArrivo:transito,prezzo,massimo:Math.floor((unita+esterni)/dose),richiesto:dose*piano};
        });
        const riserva = p.risorsa ? s.riserve[i][x.p] || 0 : Infinity;
        const scala=D.economiaScala(c,{...sede,obiettivo});
        const variabile = D.costoLavorazione(s,c,{...sede,obiettivo});
        const costo = sum(input.map(l => l.prezzo*l.dose))+variabile;
        const limiteScorte = Math.max(0,p.cap*3*x.livello-(x.inventarioDedicato?D.scortaSede(c,x,x.p):D.scortaTotale(c,x.p))-D.arriviSede(c,x,x.p));
        const vincoli = [
            {valore:Math.floor(D.cassa(c)/Math.max(.01,variabile)),causa:'Cassa disponibile per la lavorazione'},
            {valore:Math.min(limiteScorte,p.risorsa ? D.spazio(c,i) : Infinity),causa:'Capacità residua di stoccaggio'},
            {valore:riserva,causa:'Riserva estraibile'},
            ...input.map(l => ({valore:l.massimo,causa:'Fornitura di '+D.prodotti[l.p].nome.toLowerCase()}))
        ].sort((a,b) => a.valore-b.valore);
        const limite = vincoli[0];
        const possibile = Math.min(piano,limite.valore);
        const costi = D.costiMensiliSede(s,sede);
        const totaleFissi = costi.stipendi+costi.fissi+costi.tasseLocali+costi.ammortamenti;
        const rivendita = D.quotazione(s,i,x.p);
        const domanda = rivendita.ritiro;
        const vendita = Math.min(possibile,domanda);
        const margine = round((rivendita.offerta-costo)*vendita-totaleFissi);
        return {input,piano,capacita,possibile,costo,variabile,scala,riserva,domanda,vendita,margine,collo:possibile < piano ? limite.causa : '',
            perTurno:D.capacita(c,{...sede,turni:1,personale:Math.min(sede.personale,D.organico({...sede,turni:1}))})};
    }

    function allarmi(s,c) {
        const voci = [];
        const immesso = x => x.luogo+':'+x.p;
        const iscritti = new Set();
        const tot = D.bilancio(c);
        const costo = sum(c.sedi.map(x => {
            const m = D.costiMensiliSede(s,x);
            return m.stipendi+m.fissi+m.tasseLocali;
        }));
        if (tot.scaduti || c.insoluto) voci.push({id:'scaduti',livello:'critico',titolo:'Pagamenti scaduti',nota:'Debiti scaduti o rate insolute da controllare.',pagina:'bilancio'});
        if (costo > 0 && tot.cassa < costo*.90) voci.push({id:'cassa',livello:'critico',titolo:'Liquidità bassa',
            nota:'La cassa è inferiore a circa un mese di costi operativi.',pagina:'banche'});
        const ospitanti = new Set(c.sedi.filter(x => x.aperta && x.tipo==='impianto').map(immesso));
        for (const x of c.sedi) {
            if (!x.aperta || x.tipo === 'deposito') continue;
            const titolo = D.prodotti[x.p].nome+' · '+D.citta[x.luogo].nome;
            if (!x.personale) {
                voci.push({id:x.id,livello:'critico',titolo:'Sede ferma · '+titolo,nota:'Organico assente.',sede:x.id});
                continue;
            }
            for (const v of D.articoliNegozio(x)) {
                if (D.scortaSede(c,x,v.p) || D.arriviSede(c,x,v.p) || !x.inventarioDedicato&&ospitanti.has(immesso({...x,p:v.p}))) continue;
                const q=D.quotazione(s,x.luogo,v.p);
                if (x.approvv!=='misto' || !q.disponibili || D.cassa(c)<D.prezzoGrado(q,x.qualitaAcquisti)) {
                    const nome=D.prodotti[v.p].nome+' · '+D.citta[x.luogo].nome;
                    voci.push({id:x.id+':'+v.p,livello:'critico',titolo:'Rottura di stock · '+nome,
                        nota:'Disponibilità locale e consegne in arrivo esaurite.',sede:x.id});
                }
            }
            if (x.tipo === 'impianto') {
                const assente = D.prodotti[x.p].risorsa && !s.riserve[x.luogo][x.p];
                const blocco = x.ultimo.causa && (!x.ultimo.prodotte || x.stato < 58);
                if (assente || blocco) {
                    voci.push({id:x.id,livello:'critico',titolo:'Collo di bottiglia · '+titolo,
                        nota:assente ? 'Giacimento esaurito.' : x.ultimo.causa,sede:x.id});
                    iscritti.add(x.id);
                }
            }
            if (x.stato < 61 && !iscritti.has(x.id)) voci.push({id:x.id,livello:'avviso',titolo:'Manutenzione · '+titolo,
                nota:'L’efficienza è scesa sotto il 61%.',sede:x.id});
        }
        return voci;
    }

    // La sede di prova usa le stesse regole dell'apertura. Le scritture e la sequenza
    // degli identificativi restano nella copia di lavoro.
    function valutaAvvio(s,c,tipo,p,luogo,ritmo,piano,lotto,riserva=0) {
        const prova = {...c,conti:{...c.conti},movimenti:{...c.movimenti},righe:[],sedi:[...c.sedi]};
        const mondo = {...s,societa:{...s.societa,[c.id]:prova}};
        const sede = D.apriSede(mondo,prova,tipo,p,luogo,ritmo,lotto,piano,riserva);
        if (typeof sede === 'string') return {errore:sede};
        const costi = D.costiMensiliSede(mondo,sede);
        const base = {luogo,investimento:sede.valore,cassa:D.cassa(prova),
            costi:round(costi.stipendi+costi.fissi+costi.tasseLocali)};
        if (tipo === 'deposito') return {...base,spazio:D.spazioTotale(prova,luogo)-D.spazioTotale(c,luogo)};
        if (tipo === 'negozio') {
            const v = stimaNegozio(mondo,prova,sede);
            return {...base,volume:v.vendite,margine:v.margine,domanda:v.domanda};
        }
        const v = stimaImpianto(mondo,prova,sede);
        const trattenute=Math.min(v.possibile,Math.max(0,riserva-D.scortaSede(c,sede,p)));
        const ritiro=Math.min(v.domanda,v.possibile-trattenute);
        const margine=v.margine-(v.vendita-ritiro)*(D.quotazione(s,luogo,p).offerta-v.costo);
        return {...base,volume:v.possibile,ritiro,margine:piano==='ingrosso' ? round(margine) : null,collo:v.collo};
    }

    function confrontaComuni(s,c,tipo,p,ritmo,piano,riserva=0) {
        const voci = D.citta.map((_,i)=>valutaAvvio(s,c,tipo,p,i,ritmo,piano,undefined,riserva)).filter(v=>!v.errore);
        return voci.sort((a,b)=>(b.margine ?? 0)-(a.margine ?? 0) ||
            (b.volume ?? 0)-(a.volume ?? 0) || a.investimento-b.investimento || a.luogo-b.luogo);
    }

    function stimaInvestimento(s,c,tipo,p,luogo,id) {
        const q=D.preventivoSede(s,c,tipo,p,luogo,id);
        if (q.errore || tipo==='deposito') return q;
        const piano=tipo==='negozio'?'misto':'ingrosso';
        const stima=valutaAvvio(s,c,tipo,p,luogo,75,piano,id);
        return {...q,roi:12*stima.margine/q.totale};
    }

    function centroStimato(s,x) {
        return {tipo:x.tipo,costoMaterie:x.ultimo.materie || 0,costoLavorazione:x.ultimo.lavorazione || 0,
            noloInput:x.ultimo.noloInput || 0,logistica:x.ultimo.logistica || 0,costoVenduto:x.ultimo.costoVenduto || 0,
            centro:x.ultimo.maturati || {}};
    }

    function indicatoriSede(s,c,x,r) {
        const v=x.tipo==='negozio' ? D.risultatiNegozio(x) : x.ultimo;
        const utilizzo=x.tipo==='deposito' ? D.pesoStoccato(c,x.luogo)/D.spazioTotale(c,x.luogo) :
            v.cap ? (v.prodotte || v.vendute || 0)/v.cap : r?.utilizzo || 0;
        const fermo=!x.personale || x.tipo!=='deposito' && (!x.ritmo || Boolean(v.causa) && !(v.prodotte || v.vendute));
        const [stato,colore]=!x.aperta ? ['Sospesa','warm-text'] : fermo ? ['Ferma','down'] :
            utilizzo>.90 ? ['Satura','warm-text'] : ['Attiva','up'];
        const margine=x.tipo==='negozio' && r ? r.margine-D.sum(Object.values(r.centro)) : null;
        return {utilizzo,stato,colore,margine};
    }

    function classifica(s) {
        const volumi={};
        let totale=0;
        for (const m of Object.values(s.mercati)) {
            const dati=s.aperto ? m.corrente : m.mese===s.mese-1 ? m : null;
            if (!dati) continue;
            totale+=dati.esterno || 0;
            for (const [id,r] of Object.entries(dati.societa)) {
                volumi[id]=(volumi[id] || 0)+r.q;
                totale+=r.q;
            }
        }
        return D.societaAttive(s).map(c => ({id:c.id,nome:c.nome,patrimonio:D.bilancio(c).patrimonio,
            utile:c.storico.at(-1)?.utile ?? null,quota:totale ? (volumi[c.id] || 0)/totale : null}));
    }

    // Fabbisogno condiviso: ogni coppia comune/materiale compare una sola volta.
    function pianoProduzione(s,c) {
        const linee = c.sedi.filter(x=>x.tipo==='impianto').map(x=>{
            const stima=stimaImpianto(s,c,x);
            return {x,stima,...D.fabbisognoLinea(s,c,x)};
        });
        const materiali=new Map();
        for(const l of linee) {
            if(!l.x.aperta || !l.orizzonte) continue;
            for(const [p,dose] of D.prodotti[l.x.p].input) {
                const k=l.x.luogo+':'+p+(l.x.inventarioDedicato?':'+l.x.id:'');
                const m=materiali.get(k) || {p,luogo:l.x.luogo,sede:D.idInventario(l.x),richiesto:0,mensile:0,sedi:0,
                    scorte:D.scortaSede(c,l.x,p),arrivi:D.arriviSede(c,l.x,p)};
                m.richiesto+=l.orizzonte*dose;
                m.mensile+=l.residuo*dose;
                m.sedi++;
                materiali.set(k,m);
            }
        }
        const fabbisogni=Array.from(materiali.values()).map(m=>({...m,
            scoperto:Math.max(0,m.richiesto-m.scorte-m.arrivi),mancaOggi:Math.max(0,m.richiesto-m.scorte)}))
            .sort((a,b)=>b.scoperto-a.scoperto || a.luogo-b.luogo || a.p-b.p);
        return {linee,fabbisogni};
    }

    function prossimoPasso(s,c) {
        const negozi=c.sedi.filter(x=>x.tipo==='negozio');
        const pronto=x=>x.aperta && x.personale && x.ritmo;
        const negozio=negozi.find(x=>pronto(x) && D.scortaSede(c,x,x.p)>0) || negozi.find(pronto) || negozi[0];
        const impianti=c.sedi.filter(x=>x.tipo==='impianto');
        const allarme=D.allarmi(s,c).find(x=>!x.sede && x.livello==='critico');
        if (allarme) return {tipo:'cassa',allarme};
        if (!negozio && (!impianti.length || s.mese===1 && impianti.every(x=>x.p===D.indice.pane))) {
            return {tipo:'negozio',p:D.indice.pane,luogo:c.hq};
        }
        if (negozio && !impianti.length) {
            const {p,luogo}=negozio, q=D.scortaSede(c,negozio,p);
            if (!pronto(negozio)) return {tipo:'riattiva',sede:negozio};
            if (!q && D.arriviSede(c,negozio,p)) return {tipo:'attendi',p,luogo};
            if(!q && negozio.inventarioDedicato)return {tipo:'inventario',sede:negozio};
            if (!q && D.quotazione(s,luogo,p).disponibili) return {tipo:'compra',p,luogo,richiesto:30};
            if (!q) return {tipo:'cerca',p,luogo};
            if (s.mese===1) return {tipo:s.aperto ? 'mese' : 'giorno',sede:negozio};
            if (!D.prodotti[p].risorsa && !D.preventivoSede(s,c,'impianto',p,luogo).errore) return {tipo:'fabbrica',p,luogo};
            return {tipo:'mese',sede:negozio};
        }
        const linea=impianti.find(x=>!pronto(x));
        const operativi=impianti.some(pronto);
        if (linea && !operativi && !(negozio && pronto(negozio))) return {tipo:'riattiva',sede:linea};
        const mancante=pianoProduzione(s,c).fabbisogni.find(x=>x.scoperto && !x.scorte &&
            (s.mese===1 || impianti.some(z=>z.aperta && z.luogo===x.luogo && (!z.eta || z.ultimo.causa) &&
                D.prodotti[z.p].input.some(([p])=>p===x.p))));
        if(mancante?.sede)return {tipo:'inventario',sede:c.sedi.find(x=>x.id===mancante.sede)};
        if (mancante && D.quotazione(s,mancante.luogo,mancante.p).disponibili) {
            return {tipo:'compra',p:mancante.p,luogo:mancante.luogo,richiesto:mancante.scoperto};
        }
        const nuova=impianti.find(x=>pronto(x) && !x.eta && !x.ultimo.prodotte && stimaImpianto(s,c,x).possibile>0);
        if (nuova) return {tipo:'produci'};
        if (s.mese===1 && !s.aperto) return {tipo:'giorno'};
        return {tipo:'mese'};
    }

    function pianoFiliera(s,c,p,luogo,quantita,produzione=false) {
        const componenti=new Set();
        function visita(i) {
            if (componenti.has(i)) return;
            componenti.add(i);
            for (const [k] of D.prodotti[i].input) visita(k);
        }
        visita(p);
        const ordine=[...componenti].sort((a,b)=>D.prodotti[b].livello-D.prodotti[a].livello || a-b);
        const lordo=new Map([[p,quantita]]), richieste=new Map([[p,quantita]]);
        return ordine.map(i=>{
            const scorte=D.scorta(c,luogo,i), arrivi=D.inArrivo(c,luogo,i);
            const richiesta=richieste.get(i) || 0, completa=lordo.get(i) || 0;
            const manca=produzione && i===p ? richiesta : Math.max(0,richiesta-scorte-arrivi);
            for (const [k,dose] of D.prodotti[i].input) {
                lordo.set(k,(lordo.get(k)||0)+completa*dose);
                richieste.set(k,(richieste.get(k)||0)+manca*dose);
            }
            const sedi=c.sedi.filter(x=>x.tipo==='impianto' && x.p===i).sort((a,b)=>
                Number(!!(b.aperta && b.personale && b.ritmo))-Number(!!(a.aperta && a.personale && a.ritmo)) || D.distanza(s,luogo,a.luogo)-D.distanza(s,luogo,b.luogo));
            const deposito=D.connessi(s,luogo).find(k=>k!==luogo && D.scorta(c,k,i)>0);
            return {p:i,completa,richiesta,scorte,arrivi,manca,sede:sedi[0],deposito};
        }).sort((a,b)=>D.prodotti[a.p].livello-D.prodotti[b.p].livello || a.p-b.p);
    }

    function reteFiliera(s,c,p,luogo,q,arrivo) {
        const piano = pianoFiliera(s,c,p,luogo,q,true);
        const attiva = x => x.aperta && x.personale>0 && (x.tipo==='deposito' || x.ritmo>0);
        const produzione = new Map(piano.map(n=>[n.p,n.sede]));
        const sbocchi = D.destinazioniRotta(c,p).filter(x=>x.luogo===luogo && x.tipo===arrivo);
        const finale = sbocchi.find(attiva) || sbocchi[0];
        const tratte = [];
        function tratta(bene,dest,prodottoDest,quantita) {
            const target = Math.min(5000,quantita);
            const r = {p:bene,dest,prodottoDest,quantita,target};
            if (!dest) return {...r,stato:'destinazione'};
            const scorte = D.scortaSede(c,dest,bene), viaggio = D.arriviSede(c,dest,bene);
            const fonti = D.sorgentiRotta(c,bene).filter(x=>x.id!==dest.id);
            const regola = (c.rotteFiliera || []).find(z=>z.a===dest.id && fonti.some(x=>x.id===z.da && (z.p??x.p)===bene));
            const comune = x => x.luogo===dest.luogo && D.idInventario(x)===D.idInventario(dest);
            const origine = fonti.find(x=>x.id===regola?.da) || fonti.filter(x=>dest.tipo!=='deposito'||x.tipo==='impianto').sort((a,b)=>
                Number(attiva(b))-Number(attiva(a)) || Number(comune(b))-Number(comune(a)) ||
                Number(D.scortaSede(c,b,bene)>0)-Number(D.scortaSede(c,a,bene)>0) ||
                D.distanza(s,a.luogo,dest.luogo)-D.distanza(s,b.luogo,dest.luogo))[0];
            const stato = !attiva(dest)?'ferma':regola?'automatica':!origine?'fonte':!attiva(origine)?'origineFerma':comune(origine)?'locale':'proposta';
            return {...r,origine,scorte,viaggio,regola,stato};
        }
        // Risali dallo sbocco scelto. Somma le richieste dei rami che usano lo stesso impianto.
        const richieste=new Map();
        function richiedi(bene,dest,prodottoDest,unita) {
            if (!richieste.has(bene)) richieste.set(bene,new Map());
            const destinazioni=richieste.get(bene),chiave=dest?.id || 'manca:'+prodottoDest;
            const precedente=destinazioni.get(chiave);
            if(precedente) precedente.unita+=unita;
            else destinazioni.set(chiave,{dest,prodottoDest,unita});
        }
        richiedi(p,finale,null,q);
        for(const n of [...piano].reverse()) {
            const impianti=new Map();
            for(const {dest,prodottoDest,unita} of richieste.get(n.p)?.values() || []) {
                let r=tratta(n.p,dest,prodottoDest,unita);
                const visitati=new Set();
                while(true) {
                    const gia=tratte.find(z=>z.p===r.p && z.dest && z.dest.id===r.dest?.id);
                    if(gia){gia.quantita+=unita;gia.target=Math.min(5000,gia.quantita);}
                    else tratte.push(r);
                    if(r.origine?.tipo!=='deposito' || visitati.has(r.origine.id))break;
                    visitati.add(r.origine.id);
                    r=tratta(n.p,r.origine,null,unita);
                }
                const sede=r.origine?.tipo==='impianto'?r.origine:produzione.get(n.p);
                impianti.set(sede,(impianti.get(sede)||0)+unita);
            }
            for(const [sede,unita] of impianti){
                for(const [bene,dose] of D.prodotti[n.p].input) richiedi(bene,sede,n.p,unita*dose);
            }
        }
        // Più utilizzatori nello stesso inventario attingono alla stessa scorta obiettivo.
        const obiettivi=new Map();
        const inventario=r=>r.p+':'+r.dest.luogo+':'+(D.idInventario(r.dest)||'comune');
        for(const r of tratte) if(r.dest) obiettivi.set(inventario(r),(obiettivi.get(inventario(r))||0)+r.quantita);
        for(const r of tratte) if(r.dest) r.target=Math.min(5000,obiettivi.get(inventario(r)));
        tratte.reverse();
        return tratte;
    }

    function collegaFiliera(s,c,d) {
        if (!Number.isSafeInteger(d.p) || !D.prodotti[d.p] || !Number.isSafeInteger(d.luogo) || !D.citta[d.luogo] ||
            !Number.isSafeInteger(d.q) || d.q<1 || d.q>100 || !['negozio','deposito'].includes(d.arrivo)) return 'Piano di filiera non valido.';
        const nuove = reteFiliera(s,c,d.p,d.luogo,d.q,d.arrivo).filter(r=>r.stato==='proposta');
        if (!nuove.length) return 'Nessun nuovo collegamento disponibile.';
        const prova = {...c,rotteFiliera:(c.rotteFiliera || []).map(r=>({...r}))};
        for (const r of nuove) {
            const errore = D.configuraRotta(prova,r.origine.id,r.dest.id,r.target,r.p);
            if (errore) return errore;
        }
        c.rotteFiliera=prova.rotteFiliera;
        return {collegate:nuove.length};
    }

    // Confronto indicativo dei costi con volumi mensili omogenei; la logistica resta separata.
    function confrontoApprovvigionamento(s,c,p,luogo,q) {
        if(!D.prodotti[p]||!D.citta[luogo]||!Number.isSafeInteger(q)||q<1)return null;
        const mercato=D.quotazione(s,luogo,p),acquisto=D.prezzoGrado(mercato,'standard');
        const esistente=c.sedi.filter(x=>x.tipo==='impianto' && x.p===p && x.aperta && x.personale && x.ritmo)
            .sort((a,b)=>D.distanza(s,luogo,a.luogo)-D.distanza(s,luogo,b.luogo))[0];
        const progetto=esistente?null:comuneFiliera(s,c,p,luogo);
        if(!esistente && !progetto?.preventivo?.totale)return {q,acquisto,disponibili:mercato.disponibili,totaleAcquisto:acquisto*q};
        const v=progetto?.preventivo;
        const x=esistente||{tipo:'impianto',p,luogo:progetto.luogo,livello:1,turni:1,salario:100,ritmo:75,stato:100,morale:78,formazione:0,
            aperta:true,personale:v.personale,approvv:'misto',qualitaAcquisti:'standard',obiettivo:0,valore:v.totale,terreno:v.terreno,
            fattoreLotto:v.lotto?.capacita,costiLotto:v.lotto?D.zoneLotti[v.lotto.zona].costi:1};
        const stima=stimaImpianto(s,c,x,q),costi=D.costiMensiliSede(s,x);
        const fissi=costi.stipendi+costi.fissi+costi.tasseLocali+costi.ammortamenti;
        const nolo=x.luogo===luogo?0:D.nolo(s,x.luogo,luogo,q,c);

        const monetari=fissi-costi.ammortamenti, investimento=esistente?0:v.totale;
        const noloUnitario=x.luogo===luogo?0:D.noloUnitario(s,x.luogo,luogo,c);
        const differenza=acquisto-stima.costo-noloUnitario;
        const risparmio=acquisto*q-stima.costo*q-nolo-monetari;
        const materiali=sum(stima.input.map(l=>Math.max(0,q*l.dose-l.scorte-l.inArrivo)*D.prezzoGrado(D.quotazione(s,x.luogo,l.p),x.qualitaAcquisti)));
        const circolante=Math.ceil(materiali+q*stima.variabile+nolo+monetari);
        const cassaLibera=D.cassa(c)-investimento-circolante-D.riservaDirezione(c);
        const fattibile=!v?.errore && stima.possibile>=q && cassaLibera>=0;
        const soglia=f=>differenza>0?Math.ceil(f/differenza):null;
        return {q,acquisto,disponibili:mercato.disponibili,totaleAcquisto:acquisto*q,produzione:{luogo:x.luogo,
            investimento:esistente?0:v.totale,variabile:stima.costo,fissi,nolo,totale:stima.costo*q+fissi+nolo,capacita:stima.capacita,
            idSede:esistente?.id||null,monetari,circolante,risparmio,pareggioCassa:soglia(monetari),pareggioEconomico:soglia(fissi),
            cassaLibera,
            rientro:!esistente && fattibile && risparmio>0?(investimento+circolante)/risparmio:null,
            collo:stima.collo||(cassaLibera<0?'Primo mese non coperto dopo la riserva di cassa.':''),possibile:stima.possibile,fattibile,errore:v?.errore||'',esistente:!!esistente}};
    }

    function annotaPiano(s,c,{p,luogo,q}) {
        if(!Number.isSafeInteger(p)||!Number.isSafeInteger(luogo)||!Number.isSafeInteger(q)||q<1||q>20000)return 'Piano non valido.';
        const v=confrontoApprovvigionamento(s,c,p,luogo,q),z=v?.produzione;
        if(!z)return 'Nessun progetto produttivo disponibile.';
        const piani=c.previsioniFiliera||[];
        if(piani.some(r=>r.p===p && r.luogo===luogo && s.mese<=r.mese+3))return 'Il confronto trimestrale è già in corso.';
        const piano={p,luogo,q,mese:s.mese,origine:z.luogo,sede:z.idSede,prezzo:v.acquisto,
            investimento:z.investimento,costoFabbrica:z.totale-z.nolo,consuntivi:[]};
        const conservati=piani.filter(r=>r.p!==p||r.luogo!==luogo);
        if(conservati.length>=32){
            const i=conservati.findIndex(r=>s.mese>r.mese+3);
            if(i<0)return 'Sono già attivi 32 confronti trimestrali.';
            conservati.splice(i,1);
        }
        c.previsioniFiliera=[...conservati,piano];
        return '';
    }

    function comuneFiliera(s,c,p,luogo) {
        let alternativa=null;
        for (const i of D.connessi(s,luogo)) {
            if (D.prodotti[p].risorsa && !s.riserve[i][p]) continue;
            const preventivo=D.preventivoSede(s,c,'impianto',p,i);
            if (!preventivo.errore) return {luogo:i,preventivo};
            if (!alternativa && preventivo.totale) alternativa={luogo:i,preventivo};
        }
        return alternativa;
    }

    Object.assign(D,{annotaPiano,reteFiliera,collegaFiliera,valutaAvvio,confrontaComuni,confrontoApprovvigionamento,pianoFiliera,comuneFiliera,prossimoPasso,pianoProduzione,fornita,confrontoMercato,stimaNegozio,stimaImpianto,allarmi,centroStimato,indicatoriSede,classifica,stimaInvestimento});
})();
