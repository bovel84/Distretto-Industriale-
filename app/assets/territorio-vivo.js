'use strict';

(() => {
    const D = DI;
    const {round,clamp,sum,cassa,bilancio,registra,prodotti,indice,citta} = D;
    const panieri = [
        {nome:'Alimentari',peso:.55,beni:['pane','pasta','formaggio','conserva']},
        {nome:'Casa',peso:.25,beni:['arredi','infissi','ceramiche']},
        {nome:'Beni essenziali',peso:.20,beni:['abbigliamento','antise','garze']}
    ].map(p=>({...p,beni:p.beni.map(id=>indice[id])}));
    const essenziali = panieri.flatMap(p=>p.beni);

    function inizializzaVita(s) {
        s.vitaComuni ??= citta.map(()=>null);
        s.offerteRami ??= [];
        s.relazioniIA ??= [];
        s.cronacaEconomica ??= [];
        s.opaIA ??= [];
        s.prestitiIA ??= [];
    }

    function mercatoLocale(s,i,p,mese=s.mese) {
        const q = D.quotazione(s,i,p);
        const m = q.ultimo;
        const misurato = m.mese === mese && m.domanda > 0;
        const domanda = misurato ? m.domanda : q.domanda;
        const esterno = misurato ? (m.esterno||0) : q.esterno;
        const operatori = misurato ? Object.values(m.societa) : [];
        const locale = sum(operatori.map(v=>v.q));
        const accessibile = sum(operatori.map(v=>v.q*clamp((m.quotato*v.q/Math.max(1,v.totale))**1.3,.45,1)));
        return {domanda,locale,copertura:clamp((esterno+accessibile)/domanda,0,1)};
    }

    function demografiaComune(s,i,base,occupati,rumore) {
        const abitanti = s.pop[i];
        const prima = s.vitaComuni[i];
        const bisogni = panieri.map(p=>{
            const beni = p.beni.map(articolo=>mercatoLocale(s,i,articolo));
            return {copertura:sum(beni.map(v=>v.copertura))/beni.length,
                locale:sum(beni.map(v=>v.locale/v.domanda))/beni.length};
        });
        const copertura = sum(bisogni.map((v,k)=>v.copertura*panieri[k].peso));
        const media = prima ? prima.media*.64+copertura*.36 : copertura;
        const lavoro = s.territori[i].occupazione;
        const saldoNaturale = Math.max(1,round(abitanti*.00045));
        const industria=D.impulsoUrbano(s,i);
        const migrazione = industria + round(abitanti*clamp((media-.415)*.018+(lavoro-base)*.030+
            Math.min(.0018,occupati/Math.max(900,abitanti)*.085),-.010,.010)+rumore);
        const riferimento = D.comune(s,i).abitanti;
        s.pop[i] = clamp(abitanti+saldoNaturale+migrazione,round(riferimento*.38),round(riferimento*2.50));
        const storico = [...(prima?.storico||[]),s.pop[i]].slice(-18);
        s.vitaComuni[i] = {mese:s.mese,bisogni,media,lavoro,industria,variazione:s.pop[i]-abitanti,saldoNaturale,migrazione,storico};
    }

    function bilanciaMigrazioni(s,inizio) {
        const residui=s.vitaComuni.map((v,i)=>{
            const limite=round(D.comune(s,i).abitanti*2.50);
            v.saldoNaturale=Math.min(v.saldoNaturale,Math.max(0,limite-inizio[i]));
            return s.pop[i]-inizio[i]-v.saldoNaturale;
        });
        const interni=inizio.map(()=>0),collegamenti=[];
        for(const [da,d] of residui.entries())if(d<0){
            for(const [a,n] of residui.entries())if(n>0){
                const km=D.distanza(s,da,a);
                if(Number.isFinite(km))collegamenti.push({da,a,km});
            }
        }
        collegamenti.sort((x,y)=>x.km-y.km||x.da-y.da||x.a-y.a);
        s.migrazioniInterne=[];
        for(const {da,a} of collegamenti){
            const q=Math.min(-residui[da],residui[a]);
            if(q<=0)continue;
            residui[da]+=q;residui[a]-=q;
            interni[da]-=q;interni[a]+=q;
            s.migrazioniInterne.push({da,a,q});
        }
        for(const [i,v] of s.vitaComuni.entries()){
            // Parte della pressione residua si traduce in spostamenti fuori dallo scenario.
            v.migrazioneEsterna=Math.sign(residui[i])*round(Math.abs(residui[i])*.25);
            v.migrazione=interni[i]+v.migrazioneEsterna;
            v.variazione=v.saldoNaturale+v.migrazione;
            s.pop[i]=inizio[i]+v.variazione;
            v.storico[v.storico.length-1]=s.pop[i];
        }
    }

    function cronaca(s,tipo,testo,id='',luogo=null) {
        s.cronacaEconomica.unshift({mese:s.mese,tipo,testo,id,luogo});
        s.cronacaEconomica = s.cronacaEconomica.slice(0,48);
        D.notizia(s,testo,id);
    }

    const indipendenti = s => Object.values(s.societa).filter(c=>!D.controllo(s,c.id));

    function chiudiConcorrente(s,c,motivo) {
        if (D.controllo(s,c.id)) return false;
        const id = c.id;
        D.chiudiPrestitiIA(s,id);
        s.opaIA=(s.opaIA||[]).filter(o=>o.target!==id&&o.acquirente!==id);
        const parent = s.societa[D.CAPOGRUPPO];
        const azionisti = [[parent,s.portafoglio[id]],...Object.values(s.societa)
            .filter(x=>x!==c).map(x=>[x,x.investimenti[id]])];
        for (const [titolare,v] of azionisti) {
            if (v?.costo) registra(titolare,'Svalutazione dopo liquidazione · '+c.nome,[['cali',v.costo],['titoli',-v.costo]]);
            delete titolare.investimenti[id];
        }
        for (const x of Object.values(s.societa)) {
            if (x.licenzeMarchio) x.licenzeMarchio=x.licenzeMarchio.filter(v=>v.partner!==id);
            if (x.ordiniFornitura) x.ordiniFornitura=x.ordiniFornitura.filter(v=>v.fornitore!==id);
        }
        s.archivioSocieta[id] = c.nome;
        s.contratti = s.contratti.filter(v=>v.idSoc!==id);
        s.ordini = s.ordini.filter(o=>o.titolo!==id&&o.idSoc!==id);
        delete s.portafoglio[id];
        delete s.borsa[id];
        delete s.societa[id];
        cronaca(s,'uscita',c.nome+' esce dal mercato '+motivo+'. Le sue sedi cessano l’attività.',id,c.hq);
        return true;
    }

    function cercaEntrante(s,rivali) {
        const k=D.competizione(s),extra=k.ingresso===1?9:k.ingresso===2?7:k.ingresso===3?5:k.ingresso===4?3:2;
        if (s.mese<3 || s.mese%k.ingresso || rivali.length>=Math.min(19,(D.scenario(s)?.rivali||8)+extra) ||
            Object.keys(s.societa).length>=36) return;
        const apertiPerBene = new Map();
        for (const c of rivali) if (c.ingressoMercato) {
            const p = c.ingressoMercato.p;
            apertiPerBene.set(p,(apertiPerBene.get(p)||0)+1);
        }
        const candidati = citta.flatMap((_,i)=>{
            const locali = rivali.filter(c=>c.hq===i&&c.ingressoMercato).length;
            if (locali>=2) return [];
            return essenziali.map(p=>{
                const mercato = mercatoLocale(s,i,p,s.mese-1);
                const q = D.quotazione(s,i,p);
                const score = (1-mercato.copertura)*mercato.domanda*(1-q.acquisto/q.prezzo)/
                    (1+locali*.9+(apertiPerBene.get(p)||0)*.85);
                return {i,p,score};
            }).filter(v=>v.score>13/Math.sqrt(Math.max(.45,D.scenario(s)?.aggressivita||1)));
        }).sort((a,b)=>b.score-a.score);
        for (const {i,p} of candidati.slice(0,16)) {
            const id = 'R'+String(s.sequenza++).padStart(3,'0');
            const bene = prodotti[p],luogo = D.comune(s,i).nome;
            const c = D.creaSocieta(id,'Emporio '+luogo+' '+id.slice(1),bene.settoreId,i,'rivale');
            c.strategia = s.territori[i].occupazione>.92 ? 'premium' : 'costi';
            c.ingressoMercato = {mese:s.mese,p};
            const capitale = clamp(round(29000+bene.prezzo*35),30000,52000);
            D.avviaCassa(c,[['cassa',capitale],['capitale',-capitale]]);
            const sede = D.apriSede(s,c,'negozio',p,i,79);
            if (typeof sede==='string') continue;
            sede.approvv = 'misto';
            sede.prezzo = D.quotazione(s,i,p).prezzo;
            const q = Math.min(16,D.quotazione(s,i,p).disponibili,Math.floor(cassa(c)/sede.prezzo));
            if (q) D.importa(s,c,i,p,q);
            s.societa[id] = c;
            D.registraSceltaLocale(s,c,'entra',i,p);
            cronaca(s,'ingresso',c.nome+' apre a '+luogo+' per servire la domanda di '+bene.nome.toLowerCase()+'.',id,i);
            return;
        }
    }

    function sediVendibili(s,c) {
        const bloccate = new Set(Object.values(s.societa).flatMap(az=>(az.licenzeMarchio||[])
            .filter(l=>l.partner===c.id&&l.fine>=s.mese).map(l=>l.sede)));
        return c.sedi.filter(x=>!bloccate.has(x.id));
    }

    function valutaRamo(s,o) {
        const venditore = s.societa[o.venditore], acquirente = s.societa[o.acquirente];
        if (!venditore || !acquirente || o.scadenza<s.mese || D.controllo(s,o.venditore)===D.controllo(s,o.acquirente)) return null;
        const sedi = sediVendibili(s,venditore).filter(x=>o.sedi.includes(x.id));
        if (sedi.length!==o.sedi.length || sedi.some(x=>x.luogo!==o.luogo)) return null;
        const elenchi = new Set(sedi.filter(x=>x.inventarioDedicato).map(x=>x.id));
        const chiavi = Object.keys(venditore.magazzini).filter(k=>elenchi.has(k.split(':')[2]));
        const carichi = venditore.transito.filter(x=>elenchi.has(x.sedeDest));
        const lotti = [...chiavi.map(k=>venditore.magazzini[k]),...carichi.map(x=>x.lotti)];
        const scorte = sum(lotti.map(D.valoreLotti));
        const unita = sum(lotti.map(D.quantitaLotti));
        const capienza = sum(sedi.filter(x=>x.aperta&&x.tipo==='deposito').map(x=>round(520*x.livello*(x.fattoreLotto||1))));
        const costo = o.prezzo+scorte;
        const errore = acquirente.sedi.length+sedi.length>100 ? 'L’acquirente ha raggiunto il limite di sedi.' :
            cassa(acquirente)<costo ? 'Cassa dell’acquirente insufficiente.' :
            o.motivata && !D.controllo(s,o.acquirente) && costo>D.prospettivaIA(s,acquirente).capitale ?
                'L’acquirente deve conservare la sua riserva di liquidità.' :
            unita>D.spazio(acquirente,o.luogo)+capienza ? 'Spazio insufficiente per trasferire le scorte dedicate.' : '';
        return {venditore,acquirente,sedi,chiavi,carichi,scorte,unita,costo,errore};
    }

    function trattaRamo(s,c,id,accetta) {
        if (typeof accetta!=='boolean') return 'Risposta non valida.';
        const o = s.offerteRami.find(x=>x.id===id);
        if (!o || ![o.acquirente,o.venditore].includes(c.id) || !D.controllo(s,c.id)) return 'Offerta non disponibile.';
        const v = valutaRamo(s,o);
        if (!v) return 'L’offerta è scaduta o le sedi hanno cambiato proprietà.';
        if (accetta && v.errore) return v.errore;
        D.registraLegame(s,c.id,c.id===o.acquirente?o.venditore:o.acquirente,accetta?'accordo':'rottura');
        if (accetta) {
            const {venditore,acquirente,sedi,scorte,chiavi,carichi,costo} = v;
            for (const x of sedi) if (D.rilevaCosti(venditore,x)) venditore.sediCedute.push(D.copia(x));
            const lordo = sum(sedi.map(x=>x.valore));
            const fondo = sum(sedi.map(x=>x.fondo));
            const delta = o.prezzo-(lordo-fondo);
            registra(venditore,'Cessione ramo · '+acquirente.nome,[['cassa',costo],['impianti',-lordo],['fondo',fondo],
                ['scorte',-scorte],[delta>=0?'plus':'cali',-delta]],'investimento');
            registra(acquirente,'Acquisizione ramo · '+venditore.nome,
                [['cassa',-costo],['impianti',o.prezzo],['scorte',scorte]],'investimento');
            for (const k of chiavi) {
                acquirente.magazzini[k] = venditore.magazzini[k];
                delete venditore.magazzini[k];
            }
            acquirente.transito.push(...carichi);
            venditore.transito = venditore.transito.filter(x=>!carichi.includes(x));
            venditore.sedi = venditore.sedi.filter(x=>!o.sedi.includes(x.id));
            if (venditore.rotteFiliera) venditore.rotteFiliera = venditore.rotteFiliera.filter(r=>!o.sedi.includes(r.da)&&!o.sedi.includes(r.a));
            let residuo = o.prezzo;
            for (const [i,x] of sedi.entries()) {
                x.valore = i===sedi.length-1 ? residuo : Math.floor(o.prezzo*x.valore/Math.max(1,lordo));
                residuo -= x.valore;
                x.terreno = Math.min(x.terreno,x.valore);
                x.costoEdificio = x.valore-x.terreno;
                x.fondo = 0;
                x.ultimo = {};
                if (x.assortimento) x.assortimento = x.assortimento.filter(z=>!z.rimossa).map(z=>({...z,ultimo:{}}));
                acquirente.sedi.push(x);
            }
            cronaca(s,'cessione',acquirente.nome+' rileva '+sedi.length+' '+(sedi.length===1?'sede':'sedi')+' di '+
                venditore.nome+' a '+D.comune(s,o.luogo).nome+'.',acquirente.id,o.luogo);
        }
        s.offerteRami = s.offerteRami.filter(x=>x!==o && (!accetta || !x.sedi.some(idSede=>o.sedi.includes(idSede))));
        return '';
    }

    function proponiRami(s,rivali) {
        s.offerteRami = s.offerteRami.filter(o=>valutaRamo(s,o));
        if (s.mese<2 || !rivali.length) return;
        const gruppo = D.controllate(s);
        const budget = new Map(rivali.map(c=>[c.id,cassa(c)-D.riservaRivale(s,c)]));
        const proposte = new Set(s.offerteRami.flatMap(o=>o.sedi));
        const vendute = new Set(s.offerteRami.map(o=>o.venditore+'|'+o.acquirente));
        function aggiungi(venditore,acquirente,ramo) {
            if (s.offerteRami.length>=32 || vendute.has(venditore.id+'|'+acquirente.id) || !ramo.length) return false;
            const o = {venditore:venditore.id,acquirente:acquirente.id,luogo:ramo[0].luogo,sedi:ramo.map(x=>x.id),prezzo:1,motivata:true,
                mese:s.mese,scadenza:s.mese+2};
            const v = valutaRamo(s,o);
            if (!v) return false;
            o.prezzo=D.prezzoAperturaRamo(s,o,v);
            if(!o.prezzo||valutaRamo(s,o)?.errore)return false;
            o.id = D.nuovaVoce(s,'ramo');
            s.offerteRami.push(o);
            vendute.add(venditore.id+'|'+acquirente.id);
            ramo.forEach(x=>proposte.add(x.id));
            return true;
        }
        function compatti(venditore) {
            const gruppi = new Map();
            for (const x of sediVendibili(s,venditore)) {
                if (proposte.has(x.id)) continue;
                const settore = x.tipo==='deposito' ? venditore.settore : prodotti[x.p].settoreId;
                const chiave = x.luogo+':'+settore;
                if (!gruppi.has(chiave)) gruppi.set(chiave,{settore,sedi:[]});
                gruppi.get(chiave).sedi.push(x);
            }
            return [...gruppi.values()].map(({settore,sedi})=>({settore,sedi:sedi.slice(0,3)}));
        }
        for (const c of [...gruppo.slice(s.mese%gruppo.length),...gruppo.slice(0,s.mese%gruppo.length)]) {
            if (!s.offerteRami.some(o=>o.acquirente===c.id)) {
                const candidati = rivali.flatMap(r=>compatti(r).map(z=>({...z,r,
                    score:Number(!z.sedi.some(x=>x.aperta))*5+Number(z.settore===c.settore)*3+
                        Number(c.sedi.some(x=>x.luogo===z.sedi[0].luogo))*2+
                        Number((r.storico.at(-1)?.utile??0)<0)}))).sort((a,b)=>b.score-a.score);
                for (const {r,sedi,score} of candidati) {
                    if (score<=0) break;
                    const ramo = sedi.filter(x=>!proposte.has(x.id));
                    if (aggiungi(r,c,ramo)) break;
                }
            }
            if (!s.offerteRami.some(o=>o.venditore===c.id)) {
                for (const {settore,sedi} of compatti(c)) {
                    const acquirenti = rivali.filter(r=>r.settore===settore || r.hq===sedi[0].luogo ||
                        r.sedi.some(x=>x.luogo===sedi[0].luogo)).sort((a,b)=>budget.get(b.id)-budget.get(a.id));
                    const r = acquirenti.find(r=>aggiungi(c,r,sedi));
                    if (r) {
                        D.notizia(s,r.nome+' presenta un’offerta per un ramo di '+c.nome+'.',c.id);
                        break;
                    }
                }
            }
        }
    }

    function aggiornaSocietaVive(s) {
        const rivali = indipendenti(s);
        for (const c of rivali) {
            const ultimi = c.storico.slice(-4);
            const inattiva = c.ingressoMercato && !s.borsa[c.id] && ultimi.length===4 && ultimi.every(r=>!r.ricavi) &&
                !s.contratti.some(r=>r.idSoc===c.id&&r.residui>0);
            if (D.termina(c)) chiudiConcorrente(s,c,'per insolvenza');
            else if (inattiva) chiudiConcorrente(s,c,'dopo quattro mesi senza ricavi');
        }
        s.opaIA=(s.opaIA||[]).filter(o=>o.fine>=s.mese&&s.societa[o.target]&&s.societa[o.acquirente]);
        D.fusioniIA(s);
        cercaEntrante(s,indipendenti(s));
        proponiRami(s,indipendenti(s));
    }

    Object.assign(D,{panieri,inizializzaVita,demografiaComune,bilanciaMigrazioni,aggiornaSocietaVive,sediVendibili,valutaRamo,trattaRamo});
})();

// Consuntivi territoriali e risposta degli operatori indipendenti.
(() => {
    const D=DI;
    function registraArrivoLocale(s,luogo,p,q){
        if(!q)return;
        const k=luogo+':'+D.prodotti[p].settoreId;
        const arrivi=s.ricevuteLocali ||= {};
        arrivi[k]=(arrivi[k]||0)+q;
    }
    function chiudiSettori(s){
        if(s.meseSettori===s.mese)return;
        const prima=s.settoriLocali||{}, valori={};
        function riga(k){return valori[k] ||= {prodotte:0,vendute:0,capacita:0,addetti:0,ricevute:0};}
        for(const c of D.societaAttive(s))for(const x of [...c.sedi,...c.sediCedute]){
            if(x.tipo==='deposito')continue;
            const articoli=x.tipo==='negozio'?D.articoliNegozio(x,true):[x];
            for(const [i,a] of articoli.entries()){
                const v=riga(x.luogo+':'+D.prodotti[a.p].settoreId);
                if(i===0&&c.sedi.includes(x)&&x.aperta)v.addetti+=x.personale;
                v.prodotte+=a.ultimo.prodotte||0;
                v.vendute+=a.ultimo.vendute||0;
                v.capacita+=a.ultimo.cap||0;
            }
        }
        for(const [k,q] of Object.entries(s.ricevuteLocali||{}))riga(k).ricevute=q;
        for(const k of Object.keys(prima))riga(k);
        for(const [k,v] of Object.entries(valori)){
            const prec=prima[k], volume=v.prodotte+v.vendute;
            const precedente=prec?prec.prodotte+prec.vendute:volume;
            const utilizzo=D.clamp(volume/Math.max(1,v.capacita),0,1);
            const crescita=D.clamp((volume-precedente)/Math.max(30,precedente),-1,1);
            const trasporto=Math.min(1,v.ricevute/Math.max(30,volume));
            const target=v.addetti||volume?85+30*utilizzo+12*trasporto*utilizzo+15*crescita:precedente?75:100;
            const base=prec?.indice??100;
            v.indice=Math.round((base*.7+target*.3)*10)/10;
            v.delta=Math.round((v.indice-base)*10)/10||0;
            v.storico=[...(prec?.storico||[]),v.indice].slice(-12);
        }
        s.settoriLocali=valori;
        s.ricevuteLocali={};
        s.meseSettori=s.mese;
    }
    function impulsoUrbano(s,i){
        let spinta=0;
        for(const settore of Object.keys(D.settori)){
            const v=s.settoriLocali?.[i+':'+settore];
            if(v)spinta+=(v.indice-100)*Math.min(1,(v.addetti+1)/5);
        }
        return Math.round(s.pop[i]*D.clamp(spinta*.000045,-.003,.003))||0;
    }
    function registraSceltaLocale(s,c,azione,luogo,p,da,dati={}){
        c.scelteLocali=[{mese:s.mese,azione,luogo,p,...dati,...(da===undefined?{}:{da})},...(c.scelteLocali||[])].slice(0,6);
    }
    function valutaRottaLocale(s,c,riserva){
        let migliore;
        for(const dest of c.sedi){
            if(!dest.aperta||!dest.personale||!dest.ritmo||dest.tipo==='deposito')continue;
            const beni=dest.tipo==='negozio'?D.articoliNegozio(dest).map(a=>[a.p,1]):D.prodotti[dest.p].input;
            for(const [p,dose] of beni){
                const target=D.clamp(Math.ceil(D.capacita(c,dest)*dose/4),1,5000);
                const manca=target-D.scortaSede(c,dest,p)-D.arriviSede(c,dest,p);
                if(manca<=0||(c.rotteFiliera||[]).some(r=>r.a===dest.id&&(r.p??c.sedi.find(x=>x.id===r.da)?.p)===p))continue;
                for(const origine of D.sorgentiRotta(c,p)){
                    if(!origine.aperta||!origine.personale||origine.luogo===dest.luogo)continue;
                    const costo=D.datiLotti(D.lotto(c,origine.luogo,p,D.idInventario(origine))).unitario;
                    const acquisto=D.quotazione(s,dest.luogo,p).acquisto;
                    const consumo=D.capacita(c,dest)*dose/30;
                    const giorniCoperti=D.scortaSede(c,dest,p)/Math.max(.01,consumo);
                    for(const servizio of ['economico','standard','espresso']){
                        const q=Math.min(manca,D.limiteRotta(s,c,{origine,destinazione:dest,p},servizio,riserva));
                        if(!q)continue;
                        const giorni=D.giorniServizio(s,origine.luogo,dest.luogo,c,servizio);
                        const risparmio=q*(acquisto-costo)-D.nolo(s,origine.luogo,dest.luogo,q,c,servizio);
                        if(risparmio<=0)continue;
                        const mancanti=Math.min(q,Math.max(0,giorni-giorniCoperti)*consumo);
                        const beneficio=risparmio-mancanti*acquisto*.15;
                        if(beneficio>0&&(!migliore||beneficio>migliore.beneficio))migliore={origine,dest,p,target,beneficio,servizio,q,giorni,risparmio};
                    }
                }
            }
        }
        return migliore;
    }
    function adattaSedeLocale(s,c,debole){
        if(D.controllo(s,c.id)||!s.meseSettori||s.mese<4||s.mese-(c.scelteLocali?.[0]?.mese??0)<3)return;
        const riserva=D.riservaRivale(s,c);
        for(const x of c.sedi){
            if(x.tipo==='deposito')continue;
            const v=s.settoriLocali?.[x.luogo+':'+D.prodotti[x.p].settoreId];
            if(!v||v.storico.length<3)continue;
            const volumi=x.tipo==='negozio'?D.risultatiNegozio(x).vendute:x.ultimo.prodotte;
            if(x.aperta&&debole&&v.indice<96&&!(volumi>0)&&x.eta>=3){
                x.aperta=false;
                registraSceltaLocale(s,c,'sospende',x.luogo,x.p);
                return;
            }
            if(!x.aperta&&!debole&&x.personale&&x.stato>=50&&v.indice>103&&v.delta>0){
                const attiva={...x,aperta:true},costi=D.costiMensiliSede(s,attiva);
                const stima=x.tipo==='negozio'?D.stimaNegozio(s,c,attiva):D.stimaImpianto(s,c,attiva);
                if(stima.margine<=0||D.cassa(c)<riserva+3*(costi.fissi+costi.stipendi+costi.tasseLocali))continue;
                x.aperta=true;
                registraSceltaLocale(s,c,'riapre',x.luogo,x.p);
                return;
            }
        }
        if(debole||D.cassa(c)<=riserva)return;
        const r=valutaRottaLocale(s,c,riserva);
        if(r&&!D.configuraRotta(c,r.origine.id,r.dest.id,r.target,r.p,{servizio:r.servizio})){
            registraSceltaLocale(s,c,'rifornisce',r.dest.luogo,r.p,r.origine.luogo,{servizio:r.servizio,quantita:r.q,giorni:r.giorni,risparmio:Math.round(r.risparmio)});
        }
    }
    Object.assign(D,{registraArrivoLocale,chiudiSettori,impulsoUrbano,registraSceltaLocale,adattaSedeLocale});
})();
