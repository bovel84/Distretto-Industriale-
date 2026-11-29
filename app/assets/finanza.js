'use strict';

(() => {
    const {
        banche,citta,imprese,settori,round,clamp,sum,creaSocieta,saldo,cassa,debiti,registra,addebitoObbligatorio,bilancio
    } = DI;
    const CAPOGRUPPO = 'GRP';
    const rating = ['D','C','B','BB','BBB','A','AA'];
    const posizioni = (s,id) => s.portafoglio[id] || {q:0,costo:0};
    const controllo = (s,id) => id === CAPOGRUPPO || !!s.private[id] || Boolean(s.borsa[id] && posizioni(s,id).q * 2 > DI.azioniVotanti(s.borsa[id]));
    const societaAttive = s => Object.values(s.societa).filter(c => !s.fondazioneInAttesa || c.id !== CAPOGRUPPO);
    const controllate = s => societaAttive(s).filter(c => controllo(s,c.id));
    const banca = id => banche.find(b => b.id === id);
    const nuovaVoce = (s,id) => s.sequenza++ + '-' + id;

    function merito(c) {
        const b = bilancio(c);
        const serie = c.storico.slice(-6);
        const mesi = serie.length;
        const ebitda = mesi ? sum(serie.map(m => m.ebitda)) / mesi : 0;
        const punti = b.patrimonio > 0
            ? clamp(2 + Number(mesi >= 3) + Number(ebitda > 1200) + Number(cassa(c) > 18000)
                + Number(debiti(c) * 2 < b.patrimonio && mesi >= 6) - Number(ebitda < -800) - Number(b.scaduti > 0) * 3
                - Number(c.insoluto > 0) * 2,0,6)
            : 0;
        return {punti,descrizione:rating[punti],ebitda};
    }

    function rataFrancese(importo,annuo,mesi) {
        const r = annuo / 12;
        return r > 0 ? Math.ceil(importo * r / (1 - (1+r) ** -mesi)) : Math.ceil(importo / mesi);
    }

    function tassoDelMutuo(s,m) {
        return m.variabile ? clamp(s.macro.tasso + m.spread,.009,.28) : m.tasso;
    }

    function rataDelMutuo(s,m) {
        return m.variabile ? rataFrancese(m.residuo,tassoDelMutuo(s,m),Math.max(1,m.mesi)) : m.rata;
    }

    function preventivoMutuo(s,c,bancaId,importo,mesi,variabile) {
        const b = banca(bancaId);
        if (!b || !b.mesi.includes(mesi) || !Number.isSafeInteger(importo) || importo < 1000) return {errore:'Verifica importo, banca e durata.'};
        const m = merito(c);
        const bS = bilancio(c);
        const spread = b.spread + (6-m.punti)*.006 + (variabile ? -.004 : .008) + Math.max(0,mesi-24)*.00017;
        const tasso = clamp(s.macro.tasso + spread,.009,.28);
        const commissione = Math.max(45,round(importo*.009));
        const rata = rataFrancese(importo,tasso,mesi);
        const esistenti = sum(c.mutui.map(x => rataDelMutuo(s,x))) + (c.fido ? round(c.fido.debito*.04) : 0);
        const garanzie = Math.max(0,bS.patrimonio - saldo(c,'partecipazioni')*.66 - saldo(c,'titoli')*.45);
        const tettoPatrimoniale = Math.max(0,Math.floor(garanzie*b.leva + b.capitale - bS.mutui));
        const cuscinetto = Math.max(330,Math.min(2250,cassa(c)*.022) + b.capitale/(mesi*2.5));
        const maxRata = Math.max(0,Math.floor(Math.max(0,m.ebitda)*.58 + cuscinetto - esistenti));
        const max = Math.max(0,Math.min(tettoPatrimoniale,Math.floor(maxRata / rataFrancese(100000,tasso,mesi) * 100000)));
        const errore = c.insoluto > 0 || bS.scaduti > 0 ? 'Regolarizza gli insoluti prima di chiedere nuovo credito.'
            : m.punti < b.soglia ? 'Il rating è sotto la soglia di questa banca.'
            : cassa(c) + importo < commissione ? 'Commissione oltre la disponibilità.'
            : importo > max || rata > maxRata ? 'Importo superiore alla capacità di rimborso stimata.' : '';
        return {tasso,spread,commissione,rata,garanzie,max,maxRata,errore};
    }

    function contraiMutuo(s,c,bancaId,importo,mesi,variabile) {
        const q = preventivoMutuo(s,c,bancaId,importo,mesi,variabile);
        if (q.errore) return q.errore;
        const id = nuovaVoce(s,'mutuo');
        registra(c,'Erogazione · ' + banca(bancaId).nome,[['cassa',importo],['prestiti',-importo]],'finanziario');
        registra(c,'Istruttoria mutuo',[['commissioni',q.commissione],['cassa',-q.commissione]],'finanziario');
        c.mutui.push({id,bancaId,residuo:importo,iniziale:importo,mesi,rata:q.rata,tasso:q.tasso,spread:q.spread,variabile,pregresso:0});
        return '';
    }

    function estingui(s,c,id,importo) {
        const mutuo = c.mutui.find(m => m.id === id);
        if (!mutuo || !Number.isSafeInteger(importo) || importo < 1 || importo > mutuo.residuo) return 'Importo non valido.';
        const penale = mutuo.variabile ? 0 : round(importo*.008);
        if (cassa(c) < importo + penale) return 'Liquidità insufficiente per capitale e penale.';
        registra(c,'Rimborso anticipato',[['prestiti',importo],['commissioni',penale],['cassa',-importo-penale]],'finanziario');
        mutuo.residuo -= importo;
        mutuo.pregresso = Math.max(0,mutuo.pregresso - importo);
        if (mutuo.residuo) mutuo.rata = rataFrancese(mutuo.residuo,tassoDelMutuo(s,mutuo),mutuo.mesi);
        c.mutui = c.mutui.filter(m => m.residuo > 0);
        c.insoluto = sum(c.mutui.map(m => m.pregresso));
        return '';
    }

    function vincola(s,c,bancaId,importo,mesi) {
        const b = banca(bancaId);
        if (!b || ![3,6,12].includes(mesi) || !Number.isSafeInteger(importo) || importo < 1000 || importo > cassa(c)) return 'Verifica importo e liquidità.';
        const tasso = Math.max(.004,s.macro.tasso*.60 + b.deposito + (mesi === 12 ? .004 : 0));
        registra(c,'Deposito vincolato · ' + b.nome,[['deposito',importo],['cassa',-importo]],'investimento');
        c.depositiBanca.push({id:nuovaVoce(s,'deposito'),bancaId,importo,mesi,scade:s.mese+mesi,tasso});
        return '';
    }

    function svincola(c,id) {
        const d = c.depositiBanca.find(x => x.id === id);
        if (!d) return 'Deposito assente.';
        const costo = Math.min(d.importo,Math.max(20,round(d.importo*.012)));
        registra(c,'Svincolo anticipato',[['deposito',-d.importo],['cassa',d.importo-costo],['commissioni',costo]],'investimento');
        c.depositiBanca = c.depositiBanca.filter(x => x.id !== id);
        return '';
    }

    function maturazioni(s,c) {
        for (const d of c.depositiBanca) {
            if (d.scade > s.mese) continue;
            const interesse = round(d.importo*d.tasso*d.mesi/12);
            registra(c,'Rimborso deposito · ' + banca(d.bancaId).nome,[['deposito',-d.importo],['cassa',d.importo]],'investimento');
            registra(c,'Interessi su deposito',[['cassa',interesse],['rendite',-interesse]],'operativo');
        }
        c.depositiBanca = c.depositiBanca.filter(d => d.scade > s.mese);
    }

    function servizioMutui(s,c) {
        for (const m of c.mutui) {
            const interessi = round(m.residuo * tassoDelMutuo(s,m) / 12);
            addebitoObbligatorio(c,'interessi',interessi,'Interessi · ' + banca(m.bancaId).nome);
            const quota = m.mesi <= 1 ? m.residuo : Math.min(m.residuo,Math.max(0,rataDelMutuo(s,m)-interessi) + m.pregresso);
            const pagato = Math.min(quota,cassa(c));
            registra(c,'Quota capitale · ' + banca(m.bancaId).nome,[['prestiti',pagato],['cassa',-pagato]],'finanziario');
            m.residuo -= pagato;
            m.pregresso = quota-pagato;
            m.mesi = Math.max(1,m.mesi-1);
        }
        c.mutui = c.mutui.filter(m => m.residuo > 0);
        c.insoluto = sum(c.mutui.map(m => m.pregresso));
    }

    function valoreTeorico(c) {
        const b = bilancio(c);
        const recenti = c.storico.slice(-8);
        const medio = recenti.length ? sum(recenti.map(q => q.utile)) / recenti.length : 0;
        const valoreLibri = Math.max(10000,b.patrimonio);
        return Math.max(8000,valoreLibri*.88 + Math.max(-valoreLibri*.50,Math.min(valoreLibri*2.20,medio*17)));
    }

    function nuovoTitolo(c,azioni) {
        const prezzo = Math.max(1,round(valoreTeorico(c)/azioni));
        return {id:c.id,azioni,proprie:0,prezzo,apertura:prezzo,domanda:0,volume:0,capacita:Math.max(100,round(azioni*.13)),
            storia:[],dividendo:0,volumi:0};
    }

    function datiCostituzione(s,nome,settore,hq) {
        const pulito = typeof nome === 'string' ? nome.trim().replace(/\s+/g,' ') : '';
        if (pulito.length < 3 || pulito.length > 37 || /[\x00-\x1f\x7f]/.test(nome) ||
            !Object.hasOwn(settori,settore) || !Number.isSafeInteger(hq) || !citta[hq]) {
            return {errore:'Controlla ragione sociale, settore e sede.'};
        }
        if (societaAttive(s).some(x => x.nome.toLowerCase() === pulito.toLowerCase())) return {errore:'Ragione sociale già esistente.'};
        return {nome:pulito,settore,hq};
    }

    function fondaPrimaSocieta(s,nome,settore,hq) {
        if (!s.fondazioneInAttesa) return 'La prima azienda è già stata fondata.';
        const dati = datiCostituzione(s,nome,settore,hq);
        if (dati.errore) return dati.errore;
        const c = s.societa[CAPOGRUPPO];
        Object.assign(c,dati);
        delete s.fondazioneInAttesa;
        DI.notizia(s,'Società fondata · '+c.nome,c.id);
        return {id:c.id};
    }

    function nuovoVeicolo(s,nome,settore,hq,importo) {
        const parent = s.societa[CAPOGRUPPO];
        const dati = datiCostituzione(s,nome,settore,hq);
        if (dati.errore) return dati.errore;
        const pulito = dati.nome;
        if (controllate(s).length >= 25) return 'Il gruppo può amministrare fino a 25 società.';
        if (!Number.isSafeInteger(importo) || importo < 10000 || importo > cassa(parent)) return 'Capitale minimo 10.000 € e non superiore alla cassa della capogruppo.';
        const id = 'S' + String(s.sequenza++).padStart(3,'0');
        const c = creaSocieta(id,pulito,settore,hq,'gruppo');
        registra(parent,'Sottoscrizione capitale · ' + pulito,[['partecipazioni',importo],['cassa',-importo]],'investimento');
        registra(c,'Costituzione società',[['cassa',importo],['capitale',-importo]],'finanziario');
        s.societa[id] = c;
        s.private[id] = importo;
        return {id};
    }

    function capitalizza(s,id,importo) {
        const parent = s.societa[CAPOGRUPPO];
        const c = s.societa[id];
        if (!s.private[id] || !c || !Number.isSafeInteger(importo) || importo < 1000 || importo > cassa(parent)) return 'Controlla importo e liquidità della capogruppo.';
        registra(parent,'Aumento di capitale · ' + c.nome,[['partecipazioni',importo],['cassa',-importo]],'investimento');
        registra(c,'Capitale versato dalla capogruppo',[['cassa',importo],['capitale',-importo]],'finanziario');
        s.private[id] += importo;
        return '';
    }

    function quota(s,id) {
        if (id === CAPOGRUPPO || s.private[id]) return 1;
        const titolo = s.borsa[id];
        return titolo ? posizioni(s,id).q/DI.azioniVotanti(titolo) : 0;
    }

    function quotaInBorsa(s,id,percentuale) {
        const c = s.societa[id];
        const parent = s.societa[CAPOGRUPPO];
        const valore = s.private[id];
        if (!valore || !c || ![15,25,35].includes(percentuale)) return 'Controlla società e quota da collocare.';
        if (bilancio(c).patrimonio < 15000 || c.storico.length < 2 || c.storico.slice(-2).every(m => m.ricavi === 0) || -saldo(c,'arretrati') > 0) {
            return 'Per la quotazione servono due consuntivi, ricavi recenti, almeno 15.000 € di patrimonio e assenza di debiti scaduti.';
        }
        const prima = 10000;
        const nuove = round(prima*percentuale/(100-percentuale));
        const prezzo = Math.max(1,round(valoreTeorico(c)/prima));
        const raccolta = nuove*prezzo;
        const costo = round(raccolta*.032);
        registra(c,'Collocamento primario',[['cassa',raccolta],['capitale',-raccolta]],'finanziario');
        registra(c,'Spese di quotazione',[['commissioni',costo],['cassa',-costo]],'finanziario');
        registra(parent,'Riclassifica partecipazione quotata',[['titoli',valore],['partecipazioni',-valore]]);
        s.portafoglio[id] = {q:prima,costo:valore};
        s.borsa[id] = nuovoTitolo(c,prima+nuove);
        delete s.private[id];
        return '';
    }

    function quotazioneTitolo(s,id) {
        const t = s.borsa[id];
        if (!t) return null;
        const p = posizioni(s,id);
        const libero = Math.max(0,t.capacita-t.volume);
        const spread = t.prezzo < 18 ? 1 : Math.ceil(t.prezzo*.018);
        return {denaro:Math.max(1,t.prezzo-spread),lettera:t.prezzo+spread,
            comprabili:Math.min(libero,DI.flottante(s,id)),vendibili:Math.min(libero,p.q)};
    }

    function scambia(s,id,lato,q,limite = 0) {
        const t = s.borsa[id];
        if (!t || !['compra','vendi'].includes(lato) || !Number.isSafeInteger(q) || q < 1) return {errore:'Controlla il titolo e la quantità.'};
        const prezzo = quotazioneTitolo(s,id);
        const acquisto = lato === 'compra';
        const unitario = acquisto ? prezzo.lettera : prezzo.denaro;
        const c = s.societa[CAPOGRUPPO];
        const p = posizioni(s,id);
        if (limite && (acquisto ? unitario > limite : unitario < limite)) return {errore:'Prezzo fuori limite.'};
        const pagabile = Math.max(0,Math.floor((cassa(c)-6)/(unitario*1.0025)));
        const n = Math.min(q,acquisto ? Math.min(prezzo.comprabili,pagabile) : prezzo.vendibili);
        if (!n) return {errore:'Liquidità, volume disponibile o azioni insufficienti.'};
        const somma = n*unitario;
        const costo = Math.max(6,round(somma*.0025));
        if (acquisto) {
            registra(c,'Acquisto azioni · ' + id,[['titoli',somma+costo],['cassa',-somma-costo]],'investimento');
            s.portafoglio[id] = {q:p.q+n,costo:p.costo+somma+costo};
        } else {
            const valore = n === p.q ? p.costo : round(p.costo*n/p.q);
            const esito = somma-costo-valore;
            if (somma+cassa(c) < costo) return {errore:'La cassa deve coprire le commissioni.'};
            registra(c,'Vendita azioni · ' + id,[['titoli',-valore],['cassa',somma-costo],[esito >= 0 ? 'plus' : 'commissioni',-esito]],'investimento');
            s.portafoglio[id] = {q:p.q-n,costo:p.costo-valore};
        }
        t.volume += n;
        t.domanda += acquisto ? n : -n;
        return {q:n,prezzo:unitario,costo,controllo:controllo(s,id)};
    }

    function ordine(s,id,lato,q,limite,mesi) {
        if (!s.borsa[id] || !['compra','vendi'].includes(lato) || !Number.isSafeInteger(q) || q < 1 || q > s.borsa[id].azioni ||
            !Number.isSafeInteger(limite) || limite < 1 || ![1,3,6].includes(mesi) || s.ordini.length >= 35) return 'Controlla i dati dell’ordine.';
        s.ordini.push({id:nuovaVoce(s,'ordine'),titolo:id,lato,q,limite,scade:s.mese+mesi});
        return '';
    }

    function dividendi(s,c,percentuale) {
        if (c.id === CAPOGRUPPO || ![0,10,25,40,60].includes(percentuale)) return 'Politica non valida.';
        c.politicaDividendi = percentuale;
        return '';
    }

    function pagaDividendi(s,c) {
        if (s.mese <= 3 || (s.mese-1)%3 || c.id === CAPOGRUPPO || !c.politicaDividendi || -saldo(c,'arretrati') || c.insoluto) return;
        const utile = sum(c.storico.slice(-3).map(r => r.utile));
        const distribuzione = Math.max(0,Math.min(round(utile*c.politicaDividendi/100),-saldo(c,'riserve')-saldo(c,'dividendiUscita'),
            cassa(c)-15000,round(bilancio(c).patrimonio*.18)));
        if (!distribuzione) return;
        const parent = s.societa[CAPOGRUPPO];
        registra(c,'Distribuzione trimestrale',[['dividendiUscita',distribuzione],['cassa',-distribuzione]],'finanziario');
        const parte = round(distribuzione*quota(s,c.id));
        if (parte) {
            registra(parent,'Dividendi di ' + c.nome,[['cassa',parte],['rendite',-parte]],'operativo');
            s.novita.unshift({mese:s.mese,testo:c.nome + ' distribuisce un dividendo alla capogruppo.'});
            if (controllo(s,c.id)) s.dividendiGruppo[c.id] = (s.dividendiGruppo[c.id] || 0)+parte;
        }
        if (s.borsa[c.id]) {
            s.borsa[c.id].dividendo = distribuzione;
            const votanti = DI.azioniVotanti(s.borsa[c.id]);
            for (const altro of Object.values(s.societa)) {
                const q = altro.investimenti[c.id]?.q || 0;
                const incasso = Math.floor(distribuzione*q/votanti);
                if (!incasso) continue;
                registra(altro,'Dividendi di '+c.nome,[['cassa',incasso],['rendite',-incasso]],'operativo');
                if (controllo(s,c.id) && controllo(s,altro.id)) s.dividendiGruppo[c.id] = (s.dividendiGruppo[c.id] || 0)+incasso;
            }
        }
    }

    function aggiornaBorsa(s) {
        for (const t of Object.values(s.borsa)) {
            const c = s.societa[t.id];
            const precedente = t.prezzo;
            const asset = valoreTeorico(c)/t.azioni;
            const pressione = clamp(t.domanda/Math.max(1,t.capacita)*.045,-.08,.08);
            const volatilita = (DI.casuale(s)-.5)*.056;
            const macro = (s.macro.fiducia-1)*.12;
            const rischio = c.insoluto || bilancio(c).scaduti > 2000 ? -.09 : 0;
            const fattore = clamp((asset/t.prezzo-1)*.20 + pressione + volatilita + macro + rischio,-.24,.23);
            const stacco = t.dividendo/t.azioni;
            t.apertura = precedente;
            t.prezzo = Math.max(1,round(precedente*(1+fattore)-stacco));
            t.storia.push({mese:s.mese,prezzo:t.prezzo,volume:t.volume,dividendo:t.dividendo,patrimonio:bilancio(c).patrimonio});
            t.storia = t.storia.slice(-42);
            t.volumi = t.volume;
            t.volume = 0;
            t.dividendo = 0;
            t.domanda = 0;
            t.capacita = Math.max(120,round(t.azioni*(.10 + DI.casuale(s)*.066)));
        }
        for (const o of s.ordini) {
            if (o.scade < s.mese) continue;
            const fatto = scambia(s,o.titolo,o.lato,o.q,o.limite);
            if (!fatto.q) continue;
            o.q -= fatto.q;
            s.novita.unshift({mese:s.mese,testo:`Ordine ${o.titolo} eseguito per ${fatto.q} azioni a ${fatto.prezzo} €.`});
        }
        s.ordini = s.ordini.filter(o => o.q > 0 && o.scade > s.mese);
    }

    Object.assign(DI,{CAPOGRUPPO,posizioni,controllo,societaAttive,controllate,banca,nuovaVoce,merito,rataFrancese,tassoDelMutuo,rataDelMutuo,
        preventivoMutuo,contraiMutuo,estingui,vincola,svincola,maturazioni,servizioMutui,fondaPrimaSocieta,nuovoVeicolo,capitalizza,quota,quotaInBorsa,
        nuovoTitolo,valoreTeorico,quotazioneTitolo,scambia,ordine,dividendi,pagaDividendi,aggiornaBorsa});
})();
