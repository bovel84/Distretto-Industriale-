'use strict';
const A = require('node:assert/strict');
const D = require('./carica-motore.cjs')(process.argv[2]);
const parent = s => s.societa[D.CAPOGRUPPO];

function quadratura(s) {
    for (const c of Object.values(s.societa)) {
        A.equal(D.sum(Object.values(c.conti)),0,c.id+' giornale');
        A.ok(D.cassa(c) >= 0);
        A.equal(D.sum(c.mutui.map(m => m.residuo)),D.debiti(c) || 0,c.id+' indebitamento');
        A.equal(D.sum(c.mutui.map(m => m.pregresso)),c.insoluto);
        A.equal(c.fido?.debito || 0,0-D.saldo(c,'fidi'));
        for (const l of [...Object.values(c.magazzini).flat(),...c.transito.flatMap(t => t.lotti)]) {
            A.equal(l.costo,D.sum(Object.values(l.componenti)));
            A.ok(l.qualita >= 0 && l.qualita <= 100);
        }
        A.equal(D.sum(Object.values(c.magazzini).map(D.valoreLotti))+D.valoreInViaggio(c),D.saldo(c,'scorte'),c.id+' rimanenze');
        A.equal(D.sum(c.depositiBanca.map(m => m.importo)),D.saldo(c,'deposito'),c.id+' depositi');
        A.equal(D.sum(c.fatture.filter(x=>x.tipo==='attiva').map(m=>m.importo)),D.crediti(c));
        A.equal(D.sum(c.fatture.filter(x=>x.tipo==='passiva').map(m=>m.importo)),-D.saldo(c,'fornitori') || 0);
        const b = D.bilancio(c);
        A.equal(b.attivo,b.passivo+b.patrimonio,c.id+' bilancio');
        const r = c.storico.at(-1);
        if (r) A.equal(r.cassa,r.cassaInizio+D.sum(Object.values(r.flussi)),c.id+' rendiconto');
    }
    A.equal(D.saldo(parent(s),'titoli'),D.sum(Object.values(s.portafoglio).map(q=>q.costo)));
    for (const c of Object.values(s.societa).filter(x => x.id !== D.CAPOGRUPPO)) {
        A.equal(D.saldo(c,'titoli'),D.sum(Object.values(c.investimenti).map(q => q.costo)));
    }
    A.equal(D.saldo(parent(s),'partecipazioni'),D.sum(Object.values(s.private)));
    for (const t of Object.values(s.borsa)) {
        const q = D.posizioni(s,t.id).q;
        const altri = D.sum(Object.values(s.societa).map(c => c.investimenti[t.id]?.q || 0));
        A.equal(q+altri+(t.proprie || 0)+D.flottante(s,t.id),t.azioni);
        A.ok(q >= 0 && q <= D.azioniVotanti(t));
    }
    for (const m of Object.values(s.mercati)) {
        A.ok(D.sum(Object.values(m.societa).map(v => v.q))+(m.esterno || 0) <= m.domanda);
    }
}

function prestitiECommesse() {
    const s = D.nuovaPartita('standard',16);
    const c = parent(s);
    const b = s.bandi.find(b => b.luogo === 0 && b.p === D.indice.grano);
    const cassa = D.cassa(c);
    const mutuo = D.preventivoMutuo(s,c,'porto',16000,48,true);
    A.ok(mutuo.rata > 300,JSON.stringify(mutuo));
    A.equal(D.contraiMutuo(s,c,'porto',16000,48,true),'');
    A.equal(D.cassa(c),cassa+16000-mutuo.commissione);
    A.equal(D.debiti(c),16000);
    A.equal(D.vincola(s,c,'industria',3000,3),'');
    A.equal(D.saldo(c,'deposito'),3000);
    A.equal(D.firma(s,c,b.id),'');
    A.equal(D.saldo(c,'garanzie'),D.round(70*11*3*.045));
    A.equal(D.importa(s,c,0,D.indice.farina,10,'credito'),'');
    const pagabile = D.saldo(c,'fornitori');
    A.ok(pagabile < 0);
    D.chiudiMese(s);
    A.ok(D.debiti(c) < 16000);
    A.equal(D.saldo(c,'fornitori'),pagabile);
    D.chiudiMese(s);
    A.equal(D.crediti(c),770);
    A.equal(c.storico.at(-1).contoEconomico.commesse,-770);
    D.chiudiMese(s);
    A.equal(D.saldo(c,'fornitori'),0);
    D.chiudiMese(s);
    A.equal(D.saldo(c,'deposito'),0);
    A.equal(D.saldo(c,'garanzie'),0);
    const deb = D.debiti(c);
    A.equal(D.estingui(s,c,c.mutui[0].id,5000),'');
    A.equal(D.debiti(c),deb-5000);
    quadratura(s);
}

function gruppoEBorsa() {
    const s = D.nuovaPartita('sandbox',16);
    const c = parent(s);
    const result = D.nuovoVeicolo(s,'Impresa di Collaudo','agro',2,46000);
    A.ok(result.id);
    const child = s.societa[result.id];
    A.equal(D.cassa(child),46000);
    A.equal(D.quota(s,child.id),1);
    const p = D.indice['uva'];
    const plant = D.apriSede(s,child,'impianto',p,2,75);
    A.ok(plant.id);
    plant.exportAuto = 100;
    const shop = D.apriSede(s,child,'negozio',p,2,92);
    A.ok(shop.id);
    A.equal(D.capitalizza(s,child.id,1000),'');
    D.chiudiMese(s);
    D.chiudiMese(s);
    const primaIPO = D.cassa(child);
    A.equal(D.quotaInBorsa(s,child.id,25),'');
    A.ok(D.cassa(child) > primaIPO);
    A.ok(Math.abs(D.quota(s,child.id)-.75)<.001);
    A.ok(D.controllo(s,child.id));
    A.equal(D.ordine(s,'ACC','compra',18,3000,3),'');
    D.chiudiMese(s);
    A.equal(D.posizioni(s,'ACC').q,18);
    A.equal(s.ordini.length,0);
    let aquisti = 0;
    for(let i=0;i<12 && !D.controllo(s,'TSP');i++) {
        const r = D.scambia(s,'TSP','compra',2500);
        A.ok(r.q,JSON.stringify(r));
        aquisti += r.q;
        D.chiudiMese(s);
        quadratura(s);
    }
    A.ok(aquisti > 5000);
    A.ok(D.controllo(s,'TSP'));
    A.ok(D.controllate(s).some(c=>c.id==='TSP'));
    const qPrima = D.posizioni(s,'TSP').q;
    const vendita = D.scambia(s,'TSP','vendi',1500);
    A.ok(vendita.q);
    A.equal(D.posizioni(s,'TSP').q,qPrima-vendita.q);
    quadratura(s);
}

function filieraLunga() {
    const s = D.nuovaPartita('sandbox',27);
    const c = parent(s);
    const finale = D.indice['data-room'];
    A.equal(D.prodotti[finale].livello,9);
    D.registra(c,'Aumento capitale collaudo',[['cassa',20000000],['capitale',-20000000]],'finanziario');
    const richiesti = new Map();
    const trova = (p,n) => {
        richiesti.set(p,(richiesti.get(p) || 0)+n);
        for(const [i,dose] of D.prodotti[p].input) trova(i,n*dose);
    };
    trova(finale,2);
    for (let i=0;i<4;i++) A.ok(D.apriSede(s,c,'deposito',0,13).id);
    for (const [p,q] of richiesti) {
        const a = D.prodotti[p];
        let daFare = q;
        do {
            const l = a.risorsa ? D.rotte[13].find(i=>s.riserve[i][p] && D.posti(s,i)>1) : 13;
            A.ok(l !== undefined,a.nome);
            const x = D.apriSede(s,c,'impianto',p,l,100);
            A.ok(x.id,typeof x === 'string' ? a.nome+' · '+x : a.nome);
            x.obiettivo = Math.min(daFare,D.capacita(c,x)-2);
            daFare -= x.obiettivo;
        } while (daFare > 0);
    }
    const x = D.apriSede(s,c,'negozio',finale,13,100);
    A.ok(x.id);
    for (let i=0;i<8;i++) {
        D.chiudiMese(s);
        quadratura(s);
        if (c.storico.at(-1).volumi[finale].vendute > 0 && c.storico.at(-1).volumi[finale].prodotte > 0) break;
    }
    const r = c.storico.at(-1);
    A.ok(r.volumi[finale].prodotte > 0,'Produzione completata');
    A.ok(r.volumi[finale].vendute > 0,'Vendita completata');
    A.ok(s.ultimiFlussi.some(f=>f.id===c.id && f.b===13));
    quadratura(s);
    console.log('Distinta per il centro dati:',richiesti.size,'prodotti, 9 stadi,',r.volumi[finale].vendute,'venduti');
}

function ripartenze() {
    const old = {versione:2,mese:11,liquidita:45678,debito:10000,ricerca:[2],depositi:[[80,44]],
        sedi:[{tipo:'impianto',prodotto:0,luogo:0,prezzo:13,livello:2,addetti:2,paga:100,attivo:true}],
        storico:[{mese:10,ricavi:6000,utile:1500,patrimonio:60000}],seme:88};
    const s = D.migra(old);
    const c = parent(s);
    A.equal(s.mese,11);
    A.equal(D.cassa(c),old.liquidita);
    A.equal(D.debiti(c),old.debito);
    A.equal(D.scorta(c,0,0),80);
    A.equal(c.archivioV2[0].utile,1500);
    quadratura(s);
    D.chiudiMese(s);
    quadratura(s);
}

function giornateQualitaTrasporti() {
    let s = D.nuovaPartita('standard',15);
    let c = parent(s);
    const p = D.indice.grano;
    const costo = D.saldo(c,'scorte');
    const durata = D.giorniRotta(s,0,21);
    A.ok(durata >= 2);
    const before = D.scorta(c,0,p);
    A.equal(D.trasferisci(s,c,p,0,21,18),'');
    A.equal(D.scorta(c,0,p),before-18);
    A.equal(D.scorta(c,21,p),0);
    A.equal(D.inArrivo(c,21,p),18);
    A.equal(D.saldo(c,'scorte'),costo+D.nolo(s,0,21,18));
    A.equal(D.validaSalvataggio(D.copia(s)).giorno,1);
    D.passaGiorni(s,durata-1);
    A.equal(D.scorta(c,21,p),0);
    A.equal(D.saldo(c,'stipendi'),0);
    D.passaGiorni(s,1);
    A.equal(D.scorta(c,21,p),18);
    A.equal(D.inArrivo(c,21,p),0);
    A.equal(D.importa(s,c,0,D.indice.farina,10,'cassa','economica'),'');
    A.equal(D.importa(s,c,0,D.indice.farina,10,'cassa','scelta'),'');
    const dati = D.datiLotti(D.lotto(c,0,D.indice.farina));
    A.equal(dati.costo,D.valoreScorta(c,0,D.indice.farina));
    A.ok(D.qualitàImportata(s,0,p,'economica') < D.qualitàImportata(s,0,p,'scelta'));
    const acquisto = D.cassa(c);
    A.equal(D.ricerca(s,c,p),'');
    A.ok(c.progetti[p] && c.progetti[p].arriva === s.mese+2);
    A.equal(c.ricerca[p],undefined);
    A.equal(acquisto-D.cassa(c),D.costoRicerca(c,p));
    D.chiudiMese(s);
    A.ok(c.storico.at(-1).centri.sedi[0].centro.stipendi > 0);
    D.chiudiMese(s);
    D.passaGiorni(s,1);
    A.equal(c.ricerca[p],1);
    quadratura(s);

    const s1 = D.nuovaPartita('standard',414);
    const s2 = D.copia(s1);
    D.chiudiMese(s1);
    for (let i=0;i<30;i++) D.passaGiorni(s2,1);
    A.deepEqual(D.copia(s1),D.copia(s2));

    const alto = D.profilo(s,13);
    const basso = D.profilo(s,17);
    A.ok(alto.reddito>basso.reddito && alto.elasticita<basso.elasticita);
    A.ok(D.attrattiva(s,{luogo:13,prezzo:130},100,90,.3) > D.attrattiva(s,{luogo:17,prezzo:130},100,90,.3));
    c.marchio[p] = .66;
    c.campagne[p] = 25000;
    const erosione = D.aggiornaMarchio(c,p,{q:40,qualità:40*45,ricavi:40*20,riferimento:40*13});
    A.ok(erosione.erosione>.08);
    A.ok(c.marchio[p]<.66);
}

function costiMaturati() {
    const s = D.nuovaPartita('standard',15);
    const c = parent(s);
    const sede = c.sedi[0];
    D.passaGiorni(s,10);
    const maturato = sede.ultimo.maturati.stipendi;
    A.ok(maturato > 90);
    A.equal(D.saldo(c,'stipendi'),0);
    A.equal(D.cedi(c,sede),'');
    A.equal(D.saldo(c,'stipendi'),Math.round(maturato));
    const r = D.chiudiMese(s);
    A.ok(r.centri.sedi.some(x => x.id === sede.id && x.centro.stipendi === Math.round(maturato)));
    A.equal(c.sediCedute.length,0);
    quadratura(s);
}

function nuovaFinanza() {
    const s = D.nuovaPartita('sandbox',178);
    const c = parent(s);
    A.equal(D.apriFido(s,c,'porto',10000,6),'');
    A.equal(D.muoviFido(s,c,3800,true),'');
    A.equal(c.fido.debito,3800);
    A.equal(D.bilancio(c).mutui,3800);
    A.equal(D.muoviFido(s,c,800,false),'');
    const copia = D.copia(s);
    A.ok(D.eseguiComando(copia,'TSP','muoviFido',{importo:100,prelievo:true}).errore);
    A.deepEqual(copia,D.copia(s),'comando respinto senza mutazioni');
    const r = D.portaRamo(s,c.sedi[0].id,'Campi del Gruppo',32000);
    A.ok(r.id);
    const target = s.societa[r.id];
    A.ok(target.sedi.length && D.scorta(target,0,D.indice.grano) > 0);
    A.equal(D.scorta(c,0,D.indice.grano),0);
    A.equal(D.incorpora(s,r.id),'');
    A.ok(!s.societa[r.id] && !s.private[r.id]);
    A.ok(D.scorta(c,0,D.indice.grano) > 0);
    quadratura(s);
    const qq = D.nuovoVeicolo(s,'Forni del Distretto','agro',0,65000);
    const forni = s.societa[qq.id];
    const negozio = D.apriSede(s,forni,'negozio',D.indice.pane,0,100);
    A.ok(negozio.id);
    negozio.approvv = 'misto';
    D.chiudiMese(s);
    D.chiudiMese(s);
    A.equal(D.quotaInBorsa(s,qq.id,25),'');
    const p0 = D.quota(s,qq.id);
    A.equal(D.emettiAzioni(s,forni,20),'');
    const p1 = D.quota(s,qq.id);
    A.ok(p1<p0 && p1>.5);
    A.equal(D.riacquista(s,forni,100),'');
    A.ok(D.quota(s,qq.id)>p1);
    A.equal(s.borsa[qq.id].proprie,100);
    A.ok(D.incorpora(s,qq.id));
    for(let i=0;i<5;i++) D.chiudiMese(s);
    A.equal(c.fido,null);
    A.equal(D.saldo(c,'fidi'),0);
    quadratura(s);
}

A.equal(D.prodotti.length,110);
A.equal(D.citta.length,22);
A.ok(D.prodotti.every((p,i)=>p.input.every(([j,q])=>j<i && q>0)));
A.ok(D.prodotti.every((p,i)=>!p.risorsa || D.citta.some(c=>c.risorse[i])));
prestitiECommesse();
gruppoEBorsa();
filieraLunga();
ripartenze();
giornateQualitaTrasporti();
costiMaturati();
nuovaFinanza();
for (const seed of [12,77,316]) {
    let s = D.nuovaPartita('standard',seed);
    for (let i=0;i<60;i++) {
        D.chiudiMese(s);
        quadratura(s);
        if (i%10===0) s=D.validaSalvataggio(D.copia(s));
    }
    A.equal(s.annuali.length,5);
    A.ok(s.frontiera.some(n => n>0));
    A.equal(new Set(s.macro.storia.map(x => x.fase)).size,5);
    const rivalAttivi = Object.values(s.societa).filter(c=>c.id !== D.CAPOGRUPPO && c.storico.at(-1).ricavi > 0).length;
    console.log('60 mesi seed',seed,'rivali con ricavi',rivalAttivi,'salvataggio',JSON.stringify(s).length,'byte');
}
console.log('Finanza, mercati, commesse, migrazione e quadrature verificati.');
