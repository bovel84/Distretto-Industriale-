'use strict';
const assert=require('node:assert/strict');
const D=require('./carica-motore.cjs')();
const s=D.nuovaPartita('standard',731), c=s.societa[D.CAPOGRUPPO];
const x={id:'test-a',tipo:'impianto',p:D.indice.pane,luogo:0,aperta:true,personale:4,livello:1,stato:100,morale:78,formazione:0,ritmo:100,turni:1,approvv:'interno',consegna:'locale',qualitaAcquisti:'standard',ultimo:{},valore:1000,terreno:0,salario:100};
const y={...x,id:'test-b',ultimo:{}};
c.sedi.push(x,y);
const invalid=D.eseguiComando(s,c.id,'pianoLinea',{id:x.id,priorita:4,giorniScorta:6,obiettivo:30,ritmo:100,turni:1,approvv:'interno'});
assert.ok(invalid.errore);
const valid=D.eseguiComando(s,c.id,'pianoLinea',{id:x.id,priorita:3,giorniScorta:15,obiettivo:30,ritmo:100,turni:1,approvv:'interno'});
assert.ok(!valid.errore);assert.equal(x.priorita,3);assert.equal(x.giorniScorta,15);
const plan=D.pianoProduzione(s,c);
const m=plan.fabbisogni.find(m=>m.p===D.indice.farina&&m.luogo===0);
assert.ok(m.sedi>=2);assert.equal(m.scoperto,Math.max(0,m.richiesto-m.scorte-m.arrivi));
assert.equal(new Set(plan.fabbisogni.map(m=>m.luogo+':'+m.p)).size,plan.fabbisogni.length);
console.log('Pianificazione industriale: OK');

// Il fabbisogno di una linea interna resta visibile senza diventare un ordine esterno.
const test=D.nuovaPartita('sandbox',17), azienda=test.societa[D.CAPOGRUPPO];
const luogo=13, pane=D.indice.pane, farina=D.indice.farina;
const esterna=D.apriSede(test,azienda,'impianto',pane,luogo,100);
const interna=D.apriSede(test,azienda,'impianto',pane,luogo,100);
assert.ok(esterna.id && interna.id);
Object.assign(esterna,{approvv:'misto',consegna:'locale',obiettivo:30,giorniScorta:1});
Object.assign(interna,{approvv:'interno',consegna:'locale',obiettivo:90,giorniScorta:15});
const dose=D.prodotti[pane].input.find(([p])=>p===farina)[1];
const maxAcquisto=D.fabbisognoLinea(test,azienda,esterna).orizzonte*dose;
assert.ok(D.pianoProduzione(test,azienda).fabbisogni.find(m=>m.p===farina && m.luogo===luogo).richiesto>maxAcquisto);
D.passaGiorni(test,1);
const consumata=dose*((esterna.ultimo.prodotte || 0)+(interna.ultimo.prodotte || 0));
assert.equal(D.scorta(azienda,luogo,farina)+consumata,maxAcquisto);
D.validaSalvataggio(D.copia(test));
console.log('Limite acquisti condivisi e salvataggio: OK');

// Una fabbrica appena costruita mostra le forniture prima di suggerire di avanzare.
const guidata=D.nuovaPartita({...D.impostazioniIniziali,seme:'GUIDA-53'});
const gruppo=guidata.societa[D.CAPOGRUPPO];
assert.equal(D.prossimoPasso(guidata,gruppo).tipo,'giorno');
D.passaGiorni(guidata,1);
assert.ok(D.risultato(gruppo).ricavi>0);
D.chiudiMese(guidata);
const forno=D.apriSede(guidata,gruppo,'impianto',pane,0,75);
assert.ok(forno.id);
const bisogno=D.prossimoPasso(guidata,gruppo);
assert.equal(bisogno.tipo,'compra');
assert.equal(bisogno.p,farina);
assert.equal(D.importa(guidata,gruppo,0,farina,bisogno.richiesto,'cassa','standard'),'');
assert.equal(D.prossimoPasso(guidata,gruppo).tipo,'produci');
D.passaGiorni(guidata,1);
assert.ok(forno.ultimo.prodotte>0);
console.log('Guida iniziale, scorte della nuova fabbrica e prima produzione: OK');

// La farina disponibile interrompe solo la parte della richiesta di grano già coperta.
const filiera=D.nuovaPartita({...D.impostazioniIniziali,seme:'PANE-55'});
const societa=filiera.societa[D.CAPOGRUPPO], grano=D.indice.grano;
const nodo=(pianificati,prodotto)=>pianificati.find(n=>n.p===prodotto);
const acquisto=D.pianoFiliera(filiera,societa,pane,0,25);
assert.equal(nodo(acquisto,pane).manca,0);
assert.equal(nodo(acquisto,farina).richiesta,0);
const produzione=()=>D.pianoFiliera(filiera,societa,pane,0,25,true);
assert.equal(nodo(produzione(),grano).richiesta,50);
assert.equal(D.importa(filiera,societa,0,farina,10,'cassa','standard'),'');
assert.equal(nodo(produzione(),farina).manca,15);
assert.equal(nodo(produzione(),grano).richiesta,30);
const qCampo=D.comuneFiliera(filiera,societa,grano,13);
assert.ok(qCampo && filiera.riserve[qCampo.luogo][grano]>0);
for(const p of D.prodotti.keys()){
    const piano=D.pianoFiliera(filiera,societa,p,0,25,true);
    assert.equal(new Set(piano.map(n=>n.p)).size,piano.length);
    assert.equal(nodo(piano,p).completa,25);
    assert.ok(piano.every(n=>Number.isSafeInteger(n.completa) && n.completa>=n.richiesta && n.richiesta>=n.manca));
}
assert.ok(D.pianoFiliera(filiera,societa,D.indice['data-room'],0,25,true).length>=49);
console.log('Filiera pane, acquisti alternativi, campo e ricette di tutti i prodotti: OK');

// Dalla produzione alle consegne di sede, senza doppio invio della merce in viaggio.
const consegne=D.nuovaPartita({...D.impostazioniIniziali,profilo:'pmi',seme:'ROTTA-56'});
const aziendaRotte=consegne.societa[D.CAPOGRUPPO];
const campo=D.apriSede(consegne,aziendaRotte,'impianto',grano,0,100);
const mulino=D.apriSede(consegne,aziendaRotte,'impianto',farina,13,100);
const panificio=D.apriSede(consegne,aziendaRotte,'impianto',pane,1,100);
const puntoVendita=D.apriSede(consegne,aziendaRotte,'negozio',pane,2,100);
assert.ok([campo,mulino,panificio,puntoVendita].every(x=>x.id));
mulino.consegna=panificio.consegna=puntoVendita.consegna='locale';
const comanda=(azione,dati)=>D.eseguiComando(consegne,aziendaRotte.id,azione,dati);
assert.ok(comanda('rottaFiliera',{da:campo.id,a:panificio.id,q:10}).errore);
assert.ok(comanda('spedisciRotta',{da:campo.id,a:mulino.id,q:1}).errore);
assert.equal(D.importa(consegne,aziendaRotte,0,grano,30,'cassa','standard'),'');
assert.equal(comanda('spedisciRotta',{da:campo.id,a:mulino.id,q:3}).errore,undefined);
assert.equal(D.inArrivo(aziendaRotte,13,grano),3);
for(const [da,a] of [[campo,mulino],[mulino,panificio],[panificio,puntoVendita]]){
    assert.equal(comanda('rottaFiliera',{da:da.id,a:a.id,q:18}).errore,undefined);
}
D.eseguiRotteFiliera(consegne,aziendaRotte);
assert.equal(D.inArrivo(aziendaRotte,13,grano),18);
D.eseguiRotteFiliera(consegne,aziendaRotte);
assert.equal(D.inArrivo(aziendaRotte,13,grano),18);
assert.deepEqual(D.validaSalvataggio(D.copia(consegne)).societa[aziendaRotte.id].rotteFiliera,aziendaRotte.rotteFiliera);
D.passaGiorni(consegne,29);
assert.ok(mulino.ultimo.prodotte>0 && panificio.ultimo.prodotte>0);
assert.ok(puntoVendita.ultimo.vendute>0);
assert.equal(comanda('rottaFiliera',{da:campo.id,a:mulino.id,q:0}).errore,undefined);
assert.equal(aziendaRotte.rotteFiliera.length,2);
D.validaSalvataggio(D.copia(consegne));
console.log('Spedizioni fra sedi, rifornimenti automatici, filiera completa e partite compatibili: OK');
