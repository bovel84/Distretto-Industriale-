'use strict';

const assert = require('node:assert/strict');
const D = require('./carica-motore.cjs')();

{
    const config = {...D.impostazioniIniziali,profilo:'senza-azienda',seme:'FONDAZIONE-82'};
    let partita = D.nuovaPartita(config);
    const id = D.CAPOGRUPPO;
    const capitale = D.cassa(partita.societa[id]);
    const pane = D.indice.pane;
    const comando = (codice,dati) => D.eseguiComando(partita,id,codice,dati);
    assert.equal(capitale,500000);
    assert.equal(partita.fondazioneInAttesa,true);
    assert.deepEqual(D.controllate(partita),[]);
    assert.ok(D.classifica(partita).every(x => x.id !== id));
    assert.ok(comando('apriSede',{tipo:'negozio',p:pane,luogo:0,ritmo:100}).errore);
    assert.ok(comando('nuovaSocieta',{nome:'Nuova impresa',settore:'agro',hq:0,importo:50000}).errore);
    assert.throws(() => D.validaSalvataggio({...D.copia(partita),fondazioneInAttesa:false}));

    for (let mese=0;mese<12;mese++) assert.equal(comando('avanza',{mese:true}).errore,undefined);
    assert.ok(Object.values(partita.mercati).some(m => m.mese===12));
    partita = D.validaSalvataggio(JSON.parse(JSON.stringify(partita)));
    assert.equal(partita.mese,13);
    assert.equal(partita.annuali.length,0);
    assert.equal(partita.societa[id].storico.length,0);
    assert.equal(D.cassa(partita.societa[id]),capitale);
    assert.equal(partita.traguardi.capitale,undefined);

    const dati = {nome:'  Forni   Aurora ',settore:'agro',hq:2};
    assert.ok(comando('fondaPrimaSocieta',{...dati,nome:D.societaAttive(partita)[0].nome}).errore);
    assert.ok(comando('fondaPrimaSocieta',{...dati,hq:'2'}).errore);
    assert.ok(comando('fondaPrimaSocieta',{...dati,settore:'constructor'}).errore);
    assert.equal(comando('fondaPrimaSocieta',dati).esito.id,id);
    assert.ok(comando('fondaPrimaSocieta',dati).errore);
    partita = D.validaSalvataggio(JSON.parse(JSON.stringify(partita)));
    const [azienda] = D.controllate(partita);
    assert.equal(azienda.nome,'Forni Aurora');
    assert.equal(azienda.hq,dati.hq);
    assert.equal(azienda.settore,dati.settore);
    assert.equal(D.cassa(azienda),capitale);
    assert.deepEqual(azienda.sedi,[]);
    assert.deepEqual(azienda.magazzini,{});
    assert.ok(comando('apriSede',{tipo:'negozio',p:pane,luogo:dati.hq,ritmo:100}).esito.id);
    assert.ok(D.cassa(azienda)<capitale);
    assert.equal(comando('avanza',{mese:true}).esito.report.mese,13);
}

const config = {...D.impostazioniIniziali,profilo:'conglomerato',seme:'OLIVASTRO-5',rivali:8,
    obiettivo:'patrimonio',inflazione:.05,volatilita:1.55};
const s = D.nuovaPartita(config);
const replica = D.nuovaPartita(config);
assert.deepEqual(replica,s);
assert.notDeepEqual(D.nuovaPartita({...config,seme:'OLIVASTRO-6'}).mondo,s.mondo);
assert.equal(s.mondo.comuni.length,22);
assert.equal(s.scenario.rivali.length,8);
assert.equal(new Set(s.scenario.rivali.map(x => D.archetipo(x.id,s).nome)).size,4);
assert.equal(D.cassa(s.societa.GRP),10000000);

const c = s.societa.GRP;
const p = D.indice.pane;
const estrattivo = s.mondo.lotti[0].find(x => x.zona === 'estrattiva');
assert.ok(D.preventivoSede(s,c,'negozio',p,0,estrattivo.id).errore);
const preventivo = D.preventivoSede(s,c,'impianto',p,0);
assert.ok(preventivo.lotto && preventivo.terreno > 0 && !preventivo.errore);
const prima = D.cassa(c);
assert.ok(D.apriSede(s,c,'impianto',p,0,100,preventivo.lotto.id).id);
const linea = c.sedi.at(-1);
assert.equal(prima-D.cassa(c),preventivo.totale);
assert.ok(D.preventivoSede(s,c,'impianto',p,0,preventivo.lotto.id).errore);
const negozio = D.apriSede(s,c,'negozio',p,0,100);
assert.ok(negozio.id);
assert.equal(D.preventivoSede(s,c,'deposito',p,1).vicina,D.distanza(s,1,0));
assert.equal(D.eseguiComando(s,c.id,'impostaSede',{id:linea.id,ritmo:100,grado:'standard',consegna:'locale',approvv:'misto',
    obiettivo:28,riserva:0,exportAuto:0,turni:2}).errore,undefined);
negozio.approvv = 'misto';
assert.equal(D.contraiMutuo(s,c,'valle',12000,36,true),'');
assert.equal(D.importa(s,c,0,p,30,'credito','scelta'),'');
assert.equal(D.trasferisci(s,c,p,0,1,5),'');
assert.equal(D.ricerca(s,c,p),'');
assert.ok(D.stimaNegozio(s,c,negozio,52).domanda > D.stimaNegozio(s,c,negozio,90).domanda);
assert.ok(D.stimaImpianto(s,c,linea).perTurno > 0);

const check = D.copia(s);
D.passaGiorni(s,4);
for (let i=0;i<4;i++) D.passaGiorni(check,1);
assert.deepEqual(s,check);
assert.deepEqual(D.validaSalvataggio(D.copia(s)),D.copia(s));
const territorio = linea.terreno;
const fasi = new Set();
const insolventi = new Set();
for (let i=0;i<132;i++) {
    D.chiudiMese(s);
    fasi.add(D.fase(s).nome);
    for (const k of Object.values(s.societa)) {
        const b = D.bilancio(k);
        assert.equal(b.attivo,b.passivo+b.patrimonio,k.id+' mese '+s.mese);
        assert.equal(D.sum(Object.values(k.conti)),0);
        assert.ok(D.cassa(k) >= 0);
        const r = k.storico.at(-1);
        if (r) assert.equal(r.cassa,r.cassaInizio+D.sum(Object.values(r.flussi)));
        if (D.termina(k)) insolventi.add(k.id);
    }
    if ((i+1)%12===0) assert.deepEqual(D.validaSalvataggio(D.copia(s)),D.copia(s));
}
assert.equal(s.mese,133);
assert.equal(s.annuali.length,11);
assert.notEqual(linea.terreno,territorio);
assert.equal(D.sum(Object.values(c.conti)),0);
assert.equal(D.debiti(c),0);
assert.ok(Object.values(s.mercati).some(m => m.mese === 132));
assert.ok(fasi.size >= 4);
console.log(`11 anni, 11 bilanci annuali, ${fasi.size} fasi macro, ${insolventi.size} rivali insolventi, ${D.prodotti.length} prodotti. Salvataggi, lotti, cassa e contabilità verificati.`);

{
    const partita=D.nuovaPartita({...D.impostazioniIniziali,profilo:'pmi',seme:'PROGETTI-83'});
    const azienda=partita.societa.GRP, prima=structuredClone(partita), pane=D.indice.pane;
    const negozi=D.confrontaComuni(partita,azienda,'negozio',pane,75,'misto');
    assert.ok(negozi.length>=3);
    assert.ok(negozi.every((v,i)=>Number.isFinite(v.margine)&&(!i||v.margine<=negozi[i-1].margine)));
    const a=negozi[0];
    assert.equal(D.valutaAvvio(partita,azienda,'negozio',pane,a.luogo,75,'interno').volume,0);
    assert.ok(a.volume>0);
    const depositi=D.confrontaComuni(partita,azienda,'deposito',pane,75,'interno');
    assert.ok(depositi.every((v,i)=>v.spazio>0&&(!i||v.investimento>=depositi[i-1].investimento)));
    const grano=D.indice.grano, campi=D.confrontaComuni(partita,azienda,'impianto',grano,75,'ingrosso');
    const campo=campi.find(v=>v.ritiro>0);
    assert.ok(campo);
    assert.equal(D.valutaAvvio(partita,azienda,'impianto',grano,campo.luogo,75,'ingrosso',undefined,5000).ritiro,0);
    assert.deepEqual(partita,prima);
    const d={tipo:'impianto',p:grano,luogo:campo.luogo,ritmo:75,piano:'ingrosso',riserva:5};
    assert.ok(D.eseguiComando(partita,'GRP','apriSede',{...d,riserva:-1}).errore);
    assert.deepEqual(partita,prima);
    const x=D.eseguiComando(partita,'GRP','apriSede',d).esito;
    assert.equal(D.cassa(azienda),campo.cassa);
    assert.equal(x.approvv,'misto');
    assert.equal(x.exportAuto,100);
    D.chiudiMese(partita);
    assert.ok(D.scortaSede(azienda,x,grano)>=5);
    assert.ok(azienda.storico.at(-1).ricavi>0);
    assert.equal(D.validaSalvataggio(D.copia(partita)).societa.GRP.sedi[0].riservaScorta,5);
    console.log('Progetti di investimento, classifiche, cassa, scorta minima e vendite reali verificati.');
}

{
    const s=D.nuovaPartita({...D.impostazioniIniziali,profilo:'pmi',seme:'RETE-84'});
    const c=s.societa.GRP,{pane,farina,grano}=D.indice;
    const apri=(tipo,p,i)=>{const x=D.apriSede(s,c,tipo,p,i,100);assert.ok(x.id,String(x));return x;};
    const campo=apri('impianto',grano,0),mulino=apri('impianto',farina,0);
    const forno=apri('impianto',pane,2),negozio=apri('negozio',pane,1);
    const v={p:pane,luogo:1,q:25,arrivo:'negozio'};
    const rete=()=>D.reteFiliera(s,c,pane,1,25,'negozio');
    assert.deepEqual(rete().map(x=>x.stato),['locale','proposta','proposta']);
    assert.deepEqual(rete().map(x=>x.target),[50,25,25]);
    assert.equal(rete()[0].dest.id,mulino.id);
    D.configuraInventario(c,mulino,true);
    assert.equal(rete()[0].stato,'proposta');
    assert.equal(D.configuraRotta(c,forno.id,negozio.id,12,pane,{servizio:'espresso',priorita:3}),'');
    const prima=structuredClone(c.rotteFiliera);
    assert.equal(D.eseguiComando(s,c.id,'collegaFiliera',v).esito.collegate,2);
    assert.deepEqual(c.rotteFiliera[0],prima[0]);
    assert.ok(rete().every(x=>x.stato==='automatica'));
    assert.ok(D.eseguiComando(s,c.id,'collegaFiliera',v).errore);
    const caricato=D.validaSalvataggio(D.copia(s));
    assert.deepEqual(caricato.societa.GRP.rotteFiliera,c.rotteFiliera);
    assert.equal(D.reteFiliera(s,c,pane,1,25,'deposito').at(-1).stato,'destinazione');
    const mag=apri('deposito',pane,2);
    assert.equal(D.reteFiliera(s,c,pane,2,25,'deposito').at(-1).dest.id,mag.id);
    D.passaGiorni(s,5);
    assert.ok(D.scortaSede(c,mulino,grano)>0 || mulino.ultimo.prodotte>0);
    console.log('Filiera campo, mulino, forno e negozio: scorte locali e dedicate, sbocco magazzino, attivazione, trasporto e ripristino verificati.');
}

{
    const s=D.nuovaPartita({...D.impostazioniIniziali,profilo:'pmi',seme:'RAMI-84'}),c=s.societa.GRP;
    // Senza impianti il progetto deve comunque rappresentare tutti gli input della distinta.
    for (const [p,bene] of D.prodotti.entries()) {
        const distinta=D.pianoFiliera(s,c,p,0,25,true);
        const rete=D.reteFiliera(s,c,p,0,25,'deposito');
        assert.equal(rete.length,1+distinta.reduce((n,v)=>n+D.prodotti[v.p].input.length,0),bene.nome);
        for (const nodo of distinta) for (const [i,dose] of D.prodotti[nodo.p].input) {
            assert.equal(rete.find(r=>r.p===i && r.prodottoDest===nodo.p)?.quantita,nodo.completa*dose,bene.nome);
        }
    }
    console.log('Collegamenti e quantità della distinta verificati per tutto il catalogo.');
}
