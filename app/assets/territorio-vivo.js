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
        const migrazione = round(abitanti*clamp((media-.415)*.018+(lavoro-base)*.030+
            Math.min(.0018,occupati/Math.max(900,abitanti)*.085),-.010,.010)+rumore);
        const riferimento = D.comune(s,i).abitanti;
        s.pop[i] = clamp(abitanti+saldoNaturale+migrazione,round(riferimento*.38),round(riferimento*2.50));
        const storico = [...(prima?.storico||[]),s.pop[i]].slice(-18);
        s.vitaComuni[i] = {mese:s.mese,bisogni,media,lavoro,variazione:s.pop[i]-abitanti,saldoNaturale,migrazione,storico};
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

    Object.assign(D,{panieri,inizializzaVita,demografiaComune,aggiornaSocietaVive,sediVendibili,valutaRamo,trattaRamo});
})();
