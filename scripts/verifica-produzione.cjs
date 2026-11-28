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

// Capacità condivisa, listini distinti e magazzino come destinazione di più merci.
const sbocchi=D.nuovaPartita({...D.impostazioniIniziali,profilo:'pmi',seme:'ARRIVO-57'});
const gruppoSbocchi=sbocchi.societa[D.CAPOGRUPPO], iNegozio=0, iDeposito=13;
const punto=D.apriSede(sbocchi,gruppoSbocchi,'negozio',pane,iNegozio,100);
const deposito=D.apriSede(sbocchi,gruppoSbocchi,'deposito',0,iDeposito,75);
const prodPane=D.apriSede(sbocchi,gruppoSbocchi,'impianto',pane,1,100);
const prodFarina=D.apriSede(sbocchi,gruppoSbocchi,'impianto',farina,1,100);
assert.ok([punto,deposito,prodPane,prodFarina].every(x=>x.id));
punto.consegna=prodPane.consegna=prodFarina.consegna="locale";
const cmdSbocchi=(azione,dati)=>D.eseguiComando(sbocchi,gruppoSbocchi.id,azione,dati);
const modifica=(p,prezzo)=>cmdSbocchi('referenza',{id:punto.id,p,prezzo});
assert.ok(modifica(farina,25).errore);
assert.equal(cmdSbocchi('amplia',{id:punto.id}).errore,undefined);
assert.equal(modifica(farina,25).errore,undefined);
assert.equal(modifica(pane,50).errore,undefined);
assert.equal(modifica(grano,10).errore,undefined);
assert.equal(D.postiNegozio(2),3);
assert.ok(modifica(D.indice.uva,10).errore);
assert.equal(modifica(grano,0).errore,undefined);
assert.ok(modifica(pane,0).errore);
assert.equal(D.articoliNegozio(punto).length,2);
for(const p of [pane,farina]) assert.equal(D.importa(sbocchi,gruppoSbocchi,iNegozio,p,30,'cassa','standard'),'');
assert.equal(D.importa(sbocchi,gruppoSbocchi,1,pane,20,'cassa','standard'),'');
assert.equal(D.importa(sbocchi,gruppoSbocchi,1,farina,25,'cassa','standard'),'');
assert.ok(D.sediRotta(gruppoSbocchi,prodFarina.id,punto.id));
assert.equal(cmdSbocchi('spedisciRotta',{da:prodPane.id,a:deposito.id,q:5}).errore,undefined);
assert.equal(cmdSbocchi('rottaFiliera',{da:prodFarina.id,a:deposito.id,q:8}).errore,undefined);
D.eseguiRotteFiliera(sbocchi,gruppoSbocchi);
assert.equal(D.inArrivo(gruppoSbocchi,iDeposito,pane),5);
assert.equal(D.inArrivo(gruppoSbocchi,iDeposito,farina),8);
D.passaGiorni(sbocchi,8);
const righeVendita=D.articoliNegozio(punto);
assert.ok(righeVendita.every(v=>v.ultimo.vendute>0 && v.ultimo.ricavi===v.ultimo.vendute*v.prezzo));
assert.equal(D.risultatiNegozio(punto).cap,D.quotaGiorno(D.capacita(gruppoSbocchi,punto),8)+Math.floor(D.capacita(gruppoSbocchi,punto)*7/30));
assert.equal(D.scorta(gruppoSbocchi,iDeposito,pane),5);
assert.equal(D.scorta(gruppoSbocchi,iDeposito,farina),8);
assert.equal(modifica(farina,0).errore,undefined);
assert.equal(D.sediRotta(gruppoSbocchi,prodFarina.id,punto.id),null);
const chiusuraSbocchi=D.chiudiMese(sbocchi);
const centroNegozio=chiusuraSbocchi.centri.sedi.find(r=>r.id===punto.id);
assert.equal(chiusuraSbocchi.volumi[farina].vendute,righeVendita.find(v=>v.p===farina).ultimo.vendute);
assert.equal(centroNegozio.ricavi,chiusuraSbocchi.volumi[pane].ricavi+chiusuraSbocchi.volumi[farina].ricavi);
D.validaSalvataggio(D.copia(sbocchi));
console.log('Magazzino multimerce, prezzi per referenza, capacità condivisa e consuntivo del negozio: OK');

// Magazzino distributivo: rotta per prodotto e compatibilità con le rotte precedenti.
assert.equal(modifica(farina,25).errore,undefined);
assert.ok(D.sediRotta(gruppoSbocchi,deposito.id,punto.id,pane));
assert.equal(cmdSbocchi('rottaFiliera',{da:deposito.id,a:punto.id,p:pane,q:50}).errore,undefined);
assert.equal(cmdSbocchi('rottaFiliera',{da:deposito.id,a:punto.id,p:farina,q:50}).errore,undefined);
assert.equal(gruppoSbocchi.rotteFiliera.filter(r=>r.da===deposito.id && r.a===punto.id).length,2);
assert.ok(cmdSbocchi('rottaFiliera',{da:deposito.id,a:punto.id,p:-1,q:50}).errore);
D.validaSalvataggio(D.copia(sbocchi));
assert.equal(cmdSbocchi('rottaFiliera',{da:deposito.id,a:punto.id,p:pane,q:0}).errore,undefined);
assert.equal(gruppoSbocchi.rotteFiliera.filter(r=>r.da===deposito.id && r.a===punto.id).length,1);
console.log('Distribuzione dal magazzino, rotte multiprodotto e salvataggi: OK');

const cfr=D.confrontoApprovvigionamento(sbocchi,gruppoSbocchi,pane,0,25);
assert.ok(cfr.totaleAcquisto>0 && cfr.produzione.totale>0 && cfr.produzione.investimento===0);
assert.equal(D.confrontoApprovvigionamento(sbocchi,gruppoSbocchi,pane,0,0),null);
for(const [profilo,p] of [['agricolo',grano],['industriale',pane]]){
    const s=D.nuovaPartita({...D.impostazioniIniziali,profilo,seme:'AVVIO-58'}),c=s.societa[D.CAPOGRUPPO];
    assert.ok(c.sedi.some(x=>x.tipo==='impianto' && x.p===p));
    D.validaSalvataggio(D.copia(s));
}
console.log('Confronto approvvigionamenti e nuovi profili di gioco: OK');

// Riordini programmati, cap di prezzo e riserva di cassa.
const ordiniTest=D.nuovaPartita({...D.impostazioniIniziali,profilo:'pmi',seme:'ORDINI-58'}),coOrdini=ordiniTest.societa[D.CAPOGRUPPO];
const ordine={p:pane,luogo:0,target:20,prezzoMax:1e7,riserva:10000,mesi:3,fornitore:''};
const cmdOrdini=d=>D.eseguiComando(ordiniTest,coOrdini.id,'ordineFornitura',d);
assert.equal(cmdOrdini(ordine).errore,undefined);
D.eseguiForniture(ordiniTest,coOrdini);
assert.equal(D.scorta(coOrdini,0,pane),20);
const saldoOrdini=D.cassa(coOrdini);
D.eseguiForniture(ordiniTest,coOrdini);
assert.equal(D.cassa(coOrdini),saldoOrdini);
assert.equal(cmdOrdini({...ordine,target:40,prezzoMax:1}).errore,undefined);
D.eseguiForniture(ordiniTest,coOrdini);
assert.equal(D.scorta(coOrdini,0,pane),20);
assert.equal(cmdOrdini({...ordine,target:40,riserva:saldoOrdini}).errore,undefined);
D.eseguiForniture(ordiniTest,coOrdini);
assert.equal(D.cassa(coOrdini),saldoOrdini);
D.validaSalvataggio(D.copia(ordiniTest));
assert.equal(cmdOrdini({...ordine,target:0}).errore,undefined);
assert.equal(coOrdini.ordiniFornitura.length,0);
console.log('Riordini programmati, soglia prezzo e riserva di cassa: OK');

const sDir=D.nuovaPartita({...D.impostazioniIniziali,profilo:'pmi',seme:'DIREZIONE-59'}),cDir=sDir.societa[D.CAPOGRUPPO];
const cmdDir=(azione,d)=>D.eseguiComando(sDir,cDir.id,azione,d);
const vContr=D.preventivoContrattoAcquisto(sDir,pane,0,30,3);
assert.equal(cmdDir('contrattoAcquisto',{p:pane,luogo:0,q:30,mesi:3,prezzo:vContr.prezzo+1}).errore!==undefined,true);
assert.equal(cmdDir('contrattoAcquisto',{p:pane,luogo:0,q:30,mesi:3,prezzo:vContr.prezzo}).errore,undefined);
D.eseguiContrattiAcquisto(sDir,cDir);assert.equal(D.scorta(cDir,0,pane),0);
D.chiudiMese(sDir);
const cassaContr=D.cassa(cDir);
D.passaGiorni(sDir,5);
assert.equal(cDir.contrattiAcquisto[0].consegnate,5);
assert.equal(D.scorta(cDir,0,pane),5);
assert.ok(D.cassa(cDir)<=cassaContr);
assert.equal(cmdDir('direttore',{attivo:true,ruolo:'manutenzione',budget:2000,riserva:0}).errore,undefined);
D.eseguiDirettore(sDir,cDir);assert.equal(cDir.direttore.speso,900);
const saldoDir=D.cassa(cDir);
D.eseguiDirettore(sDir,cDir);assert.equal(D.cassa(cDir),saldoDir);
D.validaSalvataggio(D.copia(sDir));
assert.equal(cmdDir('direttore',{attivo:false}).errore,undefined);
assert.equal(cmdDir('contrattoAcquisto',{azione:'recedi',id:cDir.contrattiAcquisto[0].id}).errore,undefined);
assert.equal(cDir.contrattiAcquisto.length,0);
console.log('Contratti a prezzo fisso, direzione e salvataggio: OK');

const sInv=D.nuovaPartita({...D.impostazioniIniziali,profilo:'pmi',seme:'INVENTARIO-59'}),cInv=sInv.societa[D.CAPOGRUPPO];
const aInv=D.apriSede(sInv,cInv,'impianto',farina,0,100),bInv=D.apriSede(sInv,cInv,'negozio',farina,0,100),dInv=D.apriSede(sInv,cInv,'deposito',0,13,100);
assert.ok(aInv.id&&bInv.id&&dInv.id);
const cmdInv=(azione,d)=>D.eseguiComando(sInv,cInv.id,azione,d);
for(const x of [aInv,bInv,dInv])assert.equal(cmdInv('inventarioSede',{id:x.id,attivo:true}).errore,undefined);
assert.equal(D.importa(sInv,cInv,0,farina,30,'cassa','standard'),'');
assert.equal(cmdInv('assegnaInventario',{id:aInv.id,p:farina,q:20,verso:true}).errore,undefined);
assert.equal(D.scortaSede(cInv,aInv,farina),20);
assert.equal(D.scortaSede(cInv,bInv,farina),0);
assert.equal(D.scorta(cInv,0,farina),10);
assert.equal(cmdInv('spedisciRotta',{da:aInv.id,a:bInv.id,p:farina,q:5}).errore,undefined);
assert.equal(D.scortaSede(cInv,bInv,farina),5);
assert.equal(D.scortaSede(cInv,aInv,farina),15);
assert.equal(cmdInv('spedisciRotta',{da:aInv.id,a:dInv.id,p:farina,q:5}).errore,undefined);
assert.equal(D.arriviSede(cInv,dInv,farina),5);
D.validaSalvataggio(D.copia(sInv));
D.passaGiorni(sInv,8);
assert.equal(D.scortaSede(cInv,dInv,farina),5);
assert.equal(cmdInv('inventarioSede',{id:dInv.id,attivo:false}).errore,undefined);
assert.equal(D.scorta(cInv,13,farina),5);
D.validaSalvataggio(D.copia(sInv));
console.log('Inventari indipendenti, assegnazione, rotte locali e consegne: OK');
