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

const sMar=D.nuovaPartita({...D.impostazioniIniziali,profilo:'pmi',seme:'MARCHIO-59'}),cMar=sMar.societa[D.CAPOGRUPPO];
const ownMar=D.apriSede(sMar,cMar,'negozio',pane,0,100);
assert.ok(ownMar.id);
const partnerMar=Object.values(sMar.societa).find(x=>x!==cMar);
const negoMar=partnerMar.sedi.find(x=>x.tipo==='negozio'&&x.p===pane)||D.apriSede(sMar,partnerMar,'negozio',pane,0,100);
assert.ok(negoMar.id);
cMar.marchio[pane]=.7;partnerMar.marchio[pane]=.03;
const cmdMar=(azione,d)=>D.eseguiComando(sMar,cMar.id,azione,d);
assert.equal(cmdMar('registraMarchio',{p:pane,nome:'Il Pane del Distretto'}).errore,undefined);
assert.ok(D.licenzePossibili(sMar,cMar,pane,5).some(x=>x.sede===negoMar.id));
assert.equal(cmdMar('licenzaMarchio',{p:pane,partner:partnerMar.id,sede:negoMar.id,aliquota:5}).errore,undefined);
assert.equal(D.licenzaSede(sMar,partnerMar,negoMar,pane),null);
sMar.mese++;
const accordoMar=D.licenzaSede(sMar,partnerMar,negoMar,pane);
assert.ok(accordoMar);
const cassaMar=D.cassa(cMar),cassaPartner=D.cassa(partnerMar);
D.pagaRoyalty(partnerMar,accordoMar,101);
assert.equal(D.cassa(cMar),cassaMar+5);
assert.equal(D.cassa(partnerMar),cassaPartner-5);
assert.equal(D.saldo(cMar,'royalties'),-5);
D.validaSalvataggio(D.copia(sMar));
assert.equal(cmdMar('licenzaMarchio',{azione:'revoca',id:accordoMar.licenza.id}).errore,undefined);
console.log('Marchi, franchising e royalties a partita doppia: OK');

const sFlusso=D.nuovaPartita({...D.impostazioniIniziali,profilo:'pmi',seme:'FLUSSO-59'}),cFlusso=sFlusso.societa[D.CAPOGRUPPO];
const fFlusso=D.apriSede(sFlusso,cFlusso,'impianto',farina,0,100),nFlusso=D.apriSede(sFlusso,cFlusso,'negozio',farina,0,100);
assert.ok(fFlusso.id&&nFlusso.id);
D.configuraInventario(cFlusso,fFlusso,true);D.configuraInventario(cFlusso,nFlusso,true);
assert.equal(D.importa(sFlusso,cFlusso,0,grano,40,'cassa','standard'),'');
assert.equal(D.assegnaInventario(sFlusso,cFlusso,fFlusso,grano,30,true),'');
assert.equal(D.configuraRotta(cFlusso,fFlusso.id,nFlusso.id,20),'');
D.passaGiorni(sFlusso,15);
assert.ok(fFlusso.ultimo.prodotte>0);
assert.ok(nFlusso.ultimo.vendute>0);
assert.equal(D.scorta(cFlusso,0,grano),10);
assert.equal(D.scorta(cFlusso,0,farina),0);
D.validaSalvataggio(D.copia(sFlusso));
D.configuraInventario(cFlusso,fFlusso,false);D.configuraInventario(cFlusso,nFlusso,false);
assert.equal(cFlusso.rotteFiliera.length,0);
D.validaSalvataggio(D.copia(sFlusso));
console.log('Flusso industriale e vendite con inventari isolati: OK');

const sScala=D.nuovaPartita({...D.impostazioniIniziali,profilo:'pmi',seme:'SCALA-60'}),cScala=sScala.societa[D.CAPOGRUPPO];
const xScala=D.apriSede(sScala,cScala,'impianto',farina,0,100);
assert.ok(xScala.id);
const baseScala=D.costoLavorazione(sScala,cScala,xScala);
const grandeScala={...xScala,livello:5,personale:10,turni:3};
assert.ok(D.economiaScala(cScala,grandeScala).risparmio>0);
assert.ok(D.costoLavorazione(sScala,cScala,grandeScala)<baseScala);
assert.ok(D.economiaScala(cScala,{...grandeScala,ritmo:0}).risparmio===0);
assert.equal(D.stimaImpianto(sScala,cScala,grandeScala).variabile,D.costoLavorazione(sScala,cScala,grandeScala));
sScala.macro.fase=3;sScala.macro.tasso=.07;
assert.ok(D.congiunturaSettore(sScala,'edif').domanda<D.congiunturaSettore(sScala,'agro').domanda);
assert.ok(D.riservaRivale(sScala,cScala)>=18000);
D.validaSalvataggio(D.copia(sScala));
console.log('Economie di scala, costo effettivo e sensibilità settoriale: OK');

const sAcq=D.nuovaPartita({...D.impostazioniIniziali,profilo:'conglomerato',seme:'ACQUISIZIONE-60'}),rAcq=Object.values(sAcq.societa).filter(c=>!D.controllo(sAcq,c.id));
const compratore=rAcq.find(c=>c.settore==='agro'),venditore=rAcq.find(c=>c!==compratore);
assert.ok(compratore&&venditore);
const comuneAcq=D.connessi(sAcq,venditore.hq).find(i=>!D.preventivoSede(sAcq,venditore,'impianto',farina,i).errore&&!compratore.sedi.some(z=>z.aperta&&z.p===farina&&z.luogo===i));
assert.ok(comuneAcq!==undefined);
const sedeAcq=D.apriSede(sAcq,venditore,'impianto',farina,comuneAcq,85);
assert.ok(sedeAcq.id);sedeAcq.aperta=false;
const prezzoAcq=D.ricavoCessione(sedeAcq);
D.addebitoObbligatorio(venditore,'gestione',D.cassa(venditore)+1,'Scenario di stress');
const cassaVend=D.cassa(venditore),cassaComp=D.cassa(compratore),nSedi=compratore.sedi.length;
// Isola la decisione finanziaria: scenario sintetico con rendimento positivo, non previsione reale.
const stimaAcqOriginale=D.stimaImpianto;
try{
    D.stimaImpianto=()=>({margine:0,possibile:0,costo:100000});
    assert.equal(D.acquisisciSedeRivale(sAcq,compratore,18000),false);
    D.stimaImpianto=()=>({margine:Math.ceil(prezzoAcq/12),possibile:100,costo:1});
    assert.equal(D.acquisisciSedeRivale(sAcq,compratore,cassaComp),false);
    assert.equal(D.acquisisciSedeRivale(sAcq,compratore,18000),true);
}finally{D.stimaImpianto=stimaAcqOriginale;}
assert.equal(compratore.sedi.length,nSedi+1);
assert.ok(!venditore.sedi.some(x=>x.id===sedeAcq.id));
assert.equal(D.cassa(compratore),cassaComp-prezzoAcq);
assert.equal(D.cassa(venditore),cassaVend+prezzoAcq);
assert.equal(D.sum(Object.values(compratore.conti)),0);
assert.equal(D.sum(Object.values(venditore.conti)),0);
D.validaSalvataggio(D.copia(sAcq));
console.log('Acquisizioni: filtro rendimento, riserva di cassa, trasferimento e quadrature: OK');

const sIA=D.nuovaPartita({...D.impostazioniIniziali,seme:'COMPETIZIONE-63'}),cIA=Object.values(sIA.societa).find(c=>!D.controllo(sIA,c.id));
const xIA=cIA.sedi.find(x=>x.tipo==='negozio');
const kIA=xIA.luogo+':'+xIA.p,altIA=Object.values(sIA.societa).find(c=>c!==cIA).id;
const qIA=D.quotazione(sIA,xIA.luogo,xIA.p);
sIA.mercati[kIA]={...qIA.ultimo,mese:sIA.mese,domanda:100,esterno:0,societa:{[cIA.id]:{q:10,totale:10*qIA.prezzo},[altIA]:{q:80,totale:80*qIA.prezzo}}};
const prudenteIA=D.copia(sIA),forteIA=D.copia(sIA);
prudenteIA.scenario.config.aggressivita=.45;forteIA.scenario.config.aggressivita=1.85;
const politicaIA={grado:'standard',prezzo:1};
assert.ok(D.riservaRivale(prudenteIA,cIA)>=D.riservaRivale(forteIA,cIA));
assert.ok(D.profiloIA(forteIA,cIA).pressione>D.profiloIA(prudenteIA,cIA).pressione);
assert.ok(D.prezzoRivale(forteIA,cIA,xIA,politicaIA)<=D.prezzoRivale(prudenteIA,cIA,xIA,politicaIA));
assert.ok(D.pressioneMercato(sIA,cIA,xIA).pressione>0);
assert.ok(D.prezzoRivale(forteIA,cIA,{...xIA,ultimo:{vendute:1,costoVenduto:1000}},politicaIA)>=1040);
const nomiIA=['Rilassata','Prudente','Standard','Aggressiva','Spietata'];
for(const [i,aggressivita] of D.valoriScenario.aggressivita.entries()){
    const v=D.nuovaPartita({...D.impostazioniIniziali,aggressivita,seme:'COMPETIZIONE-63'});
    assert.equal(D.competizione(v).nome,nomiIA[i]);
    D.validaSalvataggio(D.copia(v));
}
console.log('Cinque livelli di competizione, pressione prezzi, riserva di cassa e compatibilità: OK');

const sCda=D.nuovaPartita({...D.impostazioniIniziali,profilo:'conglomerato',aggressivita:1.85,seme:'CDA-64'});
const rivCda=Object.values(sCda.societa).filter(c=>!D.controllo(sCda,c.id));
const acqCda=rivCda[0],tarCda=rivCda[1],titCda=sCda.borsa[tarCda.id];
const planCda=D.pianoCda(sCda,acqCda);
assert.equal(planCda.fine-planCda.inizio,23);
assert.equal(D.pianoCda(sCda,acqCda),planCda);
planCda.tipo='holding';
D.registra(acqCda,'Capitale test scalata',[['cassa',3000000],['capitale',-3000000]],'finanziario');
assert.ok(D.puoScalare(sCda,acqCda,tarCda.id));
const primaCda=D.cassa(acqCda);
for(let i=0;i<12&&!D.azionistaControllante(sCda,tarCda.id);i++){titCda.volume=0;assert.ok(D.investiRivale(sCda,acqCda,tarCda.id,true,true)>0);}
assert.equal(D.azionistaControllante(sCda,tarCda.id),acqCda.id);
assert.ok(D.controllateIA(sCda,acqCda.id).includes(tarCda.id));
assert.ok(!D.controllo(sCda,tarCda.id));
assert.ok(D.cassa(acqCda)<primaCda);
assert.equal(D.investiRivale(sCda,acqCda,tarCda.id,false),0);
assert.equal(D.puoScalare(sCda,tarCda,acqCda.id),false);
assert.equal(D.sum(Object.values(acqCda.conti)),0);
acqCda.alleanzaIA={p:pane,partner:tarCda.id,inizio:sCda.mese,fine:sCda.mese+11,quantita:0,valore:0};
assert.ok(D.alleanzaAttiva(sCda,acqCda,pane,tarCda.id));
D.registraAlleanza(sCda,acqCda,pane,tarCda.id,5,200);
assert.equal(acqCda.alleanzaIA.quantita,5);
assert.equal(acqCda.alleanzaIA.valore,200);
D.validaSalvataggio(D.copia(sCda));
console.log('CDA pluriennale, scalata con azioni reali, controllo, protezione gruppi e accordi: OK');

const sCap=D.nuovaPartita({...D.impostazioniIniziali,profilo:'conglomerato',aggressivita:1.85,seme:'CAPITALE-65'});
const rivCap=Object.values(sCap.societa).filter(c=>!D.controllo(sCap,c.id)),aCap=rivCap[0],bCap=rivCap[1],tCap=sCap.borsa[bCap.id],gCap=sCap.societa[D.CAPOGRUPPO];
D.registra(aCap,'Capitale test',[['cassa',3000000],['capitale',-3000000]],'finanziario');
for(let i=0;i<12&&D.quota(sCap,bCap.id)<=.5;i++){tCap.volume=0;assert.ok(D.scambia(sCap,bCap.id,'compra',1500).q>0);}
assert.ok(D.controllo(sCap,bCap.id));
const oCap=D.propostaOPA(sCap,aCap,bCap.id);assert.ok(oCap);
oCap.id=D.nuovaVoce(sCap,'opa');sCap.opaIA.push(oCap);
const primaCap=D.cassa(gCap);
assert.equal(D.rispondiOPA(sCap,oCap.id,true),'');
assert.equal(D.cassa(gCap),primaCap+oCap.q*oCap.prezzo);
assert.equal(D.azionistaControllante(sCap,bCap.id),aCap.id);
assert.ok(!D.controllo(sCap,bCap.id));
assert.ok(D.finanziaIA(sCap,aCap,bCap,12000));
assert.equal(D.saldo(aCap,'creditiGruppoIA'),12000);
assert.equal(D.saldo(bCap,'debitiGruppoIA'),-12000);
sCap.mese++;D.servizioPrestitiIA(sCap);
assert.equal(D.saldo(aCap,'creditiGruppoIA'),11000);
assert.equal(D.saldo(bCap,'debitiGruppoIA'),-11000);
assert.ok(D.ricapitalizzaIA(sCap,aCap,bCap,10000));
D.validaSalvataggio(D.copia(sCap));
const terzoCap=rivCap[2];sCap.mercati['0:'+pane]={societa:{[aCap.id]:{q:40},[terzoCap.id]:{q:40}},esterno:20};
assert.ok(D.concentrazioneIA(sCap,aCap,terzoCap.id).bloccata);
D.chiudiPrestitiIA(sCap,bCap.id);
assert.equal(D.saldo(aCap,'creditiGruppoIA'),0);
console.log('OPA, finanziamenti, ricapitalizzazione e filtro antitrust: OK');

const sFus=D.nuovaPartita({...D.impostazioniIniziali,profilo:'conglomerato',aggressivita:1.85,seme:'FUSIONE-65'});
const rrFus=Object.values(sFus.societa).filter(c=>!D.controllo(sFus,c.id)),hFus=rrFus[0],dFus=rrFus[1],tFus=sFus.borsa[dFus.id];
D.registra(hFus,'Capitale test',[['cassa',3000000],['capitale',-3000000]],'finanziario');
const qFus=D.azioniVotanti(tFus),costoFus=qFus*tFus.prezzo;
D.registra(hFus,'Acquisto integrale test',[['titoli',costoFus],['cassa',-costoFus]],'investimento');hFus.investimenti[dFus.id]={q:qFus,costo:costoFus};
const sediFus=hFus.sedi.length+dFus.sedi.length,cassaFus=D.cassa(hFus)+D.cassa(dFus),scorteFus=D.saldo(hFus,'scorte')+D.saldo(dFus,'scorte');
assert.ok(D.finanziaIA(sFus,hFus,dFus,1000));
assert.equal(D.incorporaIA(sFus,hFus,dFus.id),false);
for(let i=0;i<12;i++){sFus.mese++;D.servizioPrestitiIA(sFus);}
assert.equal(sFus.prestitiIA.length,0);
assert.ok(D.incorporaIA(sFus,hFus,dFus.id));
assert.equal(hFus.sedi.length,sediFus);
assert.equal(D.cassa(hFus),cassaFus);
assert.equal(D.saldo(hFus,'scorte'),scorteFus);
assert.ok(!sFus.societa[dFus.id]&&!sFus.borsa[dFus.id]);
assert.equal(D.sum(Object.values(hFus.conti)),0);
D.validaSalvataggio(D.copia(sFus));
console.log('Fusione IA: blocco rapporti pendenti, cassa, scorte, immobili e delisting: OK');

const sOtto=D.nuovaPartita({...D.impostazioniIniziali,profilo:'conglomerato',seme:'ROADMAP-80'}),cOtto=sOtto.societa[D.CAPOGRUPPO];
const xOtto=D.apriSede(sOtto,cOtto,'impianto',farina,0,80);
assert.ok(xOtto.id);
const capOtto=D.capacita(cOtto,xOtto),primaOtto=D.cassa(cOtto);
for(const id of Object.keys(D.reparti))assert.equal(D.potenziaReparto(cOtto,xOtto,id),'');
assert.ok(D.capacita(cOtto,xOtto)>capOtto);
assert.ok(D.risparmioReparti(xOtto)<1);
assert.ok(D.cassa(cOtto)<primaOtto);
const nOtto=D.apriSede(sOtto,cOtto,'negozio',pane,0,80);assert.ok(nOtto.id);
assert.ok(D.cambiaFormato(cOtto,nOtto,'supermercato'));
assert.equal(D.amplia(cOtto,nOtto),'');assert.equal(D.amplia(cOtto,nOtto),'');
assert.equal(D.cambiaFormato(cOtto,nOtto,'supermercato'),'');
assert.equal(D.formatoSede(nOtto).nome,'Supermercato');
D.fattura(cOtto,'commesse',10000,sOtto.mese+2,'Cliente test');
const fOtto=cOtto.fatture.findIndex(v=>v.nome==='Cliente test'),qOtto=D.preventivoFactoring(sOtto,cOtto,fOtto);
assert.equal(D.factoring(sOtto,cOtto,fOtto),'');assert.ok(qOtto.netto<10000);
assert.ok(!cOtto.fatture.some(v=>v.nome==='Cliente test'));
const portoOtto=D.citta.findIndex((v,i)=>D.portuale(sOtto,i));
assert.ok(portoOtto>=0);
assert.equal(D.scambioEstero(sOtto,cOtto,{luogo:portoOtto,p:pane,q:5,lato:'importa'}),'');
assert.equal(D.scambioEstero(sOtto,cOtto,{luogo:portoOtto,p:pane,q:2,lato:'esporta'}),'');
assert.equal(D.listinoEstero(sOtto,cOtto,portoOtto,pane).importabili,245);
assert.equal(D.impostaDirigente(cOtto,{ruolo:'logistica',attivo:true,budget:5000,riserva:10000}),'');
D.eseguiDirigenti(sOtto,cOtto);assert.equal(cOtto.dirigenti.logistica.speso,1000);
const cashOtto=D.cassa(cOtto);D.eseguiDirigenti(sOtto,cOtto);assert.equal(D.cassa(cOtto),cashOtto);
D.validaSalvataggio(D.copia(sOtto));
console.log('Roadmap 8 RC: reparti, commercio, factoring, porti e mandati: OK');

D.fattura(cOtto,'commesse',5000,sOtto.mese+2,'Cliente secondo');
const idxOtto=cOtto.fatture.findIndex(v=>v.nome==='Cliente secondo');
const beforeOtto=D.cassa(cOtto);
assert.ok(D.factoring(sOtto,cOtto,idxOtto,{nome:'Altro',mese:sOtto.mese+2,importo:5000}));assert.equal(D.cassa(cOtto),beforeOtto);
assert.equal(D.factoring(sOtto,cOtto,idxOtto,{nome:'Cliente secondo',mese:sOtto.mese+2,importo:5000}),'');
D.validaSalvataggio(D.copia(sOtto));

const riservaOtto=D.cassa(cOtto);
assert.equal(D.impostaDirigente(cOtto,{ruolo:'industriale',attivo:true,budget:5000,riserva:riservaOtto}),'');
assert.equal(D.impostaDirigente(cOtto,{ruolo:'commerciale',attivo:true,budget:5000,riserva:0}),'');
assert.equal(D.riservaDirezione(cOtto),riservaOtto);
sOtto.mese++;D.eseguiDirigenti(sOtto,cOtto);
assert.equal(D.cassa(cOtto),riservaOtto);
assert.equal(D.prezzoReparto(xOtto,'constructor'),0);
assert.equal(D.prezzoFormato(nOtto,'__proto__'),0);
assert.ok(D.listinoEstero(sOtto,cOtto,String(portoOtto),pane).errore);
const preventivoOtto=D.listinoEstero(sOtto,cOtto,portoOtto,pane);
assert.ok(D.scambioEstero(sOtto,cOtto,{luogo:portoOtto,p:pane,q:1,lato:'importa',prezzoAtteso:preventivoOtto.acquisto+1}));
assert.equal(D.cassa(cOtto),riservaOtto);
assert.ok(D.eseguiComando(sOtto,cOtto.id,'factoring',{indice:0}).errore);
D.validaSalvataggio(D.copia(sOtto));
console.log('RC2: riserva comune, validazione comandi e preventivi non aggiornati: OK');

// Controlli trasversali del ciclo acquista/produci, dalla decisione al consuntivo.
{
    const s=D.nuovaPartita({...D.impostazioniIniziali,profilo:'conglomerato',seme:'CONTI-86'});
    const c=s.societa[D.CAPOGRUPPO],farina=D.indice.farina,pane=D.indice.pane;
    const comando=(nome,d)=>D.eseguiComando(s,c.id,nome,d);
    const delta=D.variazioneContribuzione({q:100,ricavi:400,costoVenduto:200},{q:80,ricavi:360,costoVenduto:176});
    assert.deepEqual(delta,{delta:-16,volume:-40,prezzo:40,costo:-16});
    assert.deepEqual(D.variazioneContribuzione({q:0,ricavi:0,costoVenduto:0},{q:2,ricavi:8,costoVenduto:3}),
        {delta:5,volume:5,prezzo:0,costo:0});
    const fasce=D.sceltaClientela([.50,.35,.15],[[3,1,.5],[.5,1,3]]);
    assert.ok(fasce[0].segmenti[0]>fasce[1].segmenti[0] && fasce[0].segmenti[2]<fasce[1].segmenti[2]);
    assert.ok(D.sum(fasce.map(v=>v.quota))<1);
    const v=D.confrontoApprovvigionamento(s,c,farina,0,25),z=v.produzione;
    const margine=v.acquisto-z.variabile-(z.luogo===0?0:D.noloUnitario(s,z.luogo,0,c));
    if(margine>0){
        assert.equal(z.pareggioCassa,Math.ceil(z.monetari/margine));
        assert.equal(z.pareggioEconomico,Math.ceil(z.fissi/margine));
    }else assert.equal(z.pareggioCassa,null);
    assert.equal(comando('annotaPiano',{p:farina,luogo:0,q:25}).errore,undefined);
    assert.ok(comando('annotaPiano',{p:farina,luogo:0,q:40}).errore);
    const luogo=z.luogo;
    const frozen=D.snapshot(s);
    assert.ok(!D.valutaAvvio(frozen,frozen.societa[c.id],'impianto',farina,luogo,75,'misto').errore);
    assert.equal(c.previsioniFiliera[0].sede,null);
    const mulino=D.apriSede(s,c,'impianto',farina,luogo,75,undefined,'misto');
    const forno=D.apriSede(s,c,'impianto',pane,luogo,75);
    assert.equal(mulino.id,c.previsioniFiliera[0].sede);
    assert.equal(D.importa(s,c,luogo,farina,20),'');
    const richiesta={da:mulino.id,a:forno.id,p:farina,q:12},valore=D.bilancio(c).scorte,cassa=D.cassa(c);
    assert.ok(comando('riservaLocale',{...richiesta,q:5001}).errore);assert.ok(!forno.inventarioDedicato);
    assert.ok(!comando('riservaLocale',richiesta).errore);
    assert.equal(D.scortaSede(c,forno,farina),12);assert.equal(D.scorta(c,luogo,farina),8);
    assert.equal(D.bilancio(c).scorte,valore);assert.equal(D.cassa(c),cassa);assert.ok(comando('riservaLocale',richiesta).errore);
    const venditore=D.apriSede(s,c,'negozio',pane,luogo,95,undefined,'misto');
    assert.ok(venditore.id);
    for(let m=0;m<4;m++){
        D.chiudiMese(s);D.validaSalvataggio(D.copia(s));
        const mercato=s.mercati[luogo+':'+pane];
        assert.ok(mercato.speso>=0&&mercato.speso<=mercato.budget);
        assert.equal(D.sum(s.vitaComuni.map(v=>v.migrazione-v.migrazioneEsterna)),0);
    }
    const r=c.previsioniFiliera[0];
    assert.deepEqual(r.consuntivi.map(v=>v.mese),[2,3,4]);
    for(const v of r.consuntivi){
        const sito=c.storico.find(m=>m.mese===v.mese).centri.sedi.find(x=>x.id===mulino.id);
        assert.equal(v.volume,sito.prodotte);
        assert.equal(v.costo,sito.costoMaterie+sito.costoLavorazione+sito.noloInput+D.sum(Object.values(sito.centro)));
    }
    const alterato=D.copia(s);alterato.societa[c.id].previsioniFiliera[0].consuntivi[1].mese=2;
    assert.throws(()=>D.validaSalvataggio(alterato));
    const prima=D.copia(s),dopo=D.copia(s),pasta=D.indice.pasta;
    for(const [p,vol] of [[pane,95],[pasta,10]]){
        dopo.mercati[luogo+':'+p]={mese:dopo.mese-1,domanda:100,quotato:50,esterno:0,societa:{GRP:{q:vol,totale:vol*50}}};
        delete prima.mercati[luogo+':'+p];
    }
    const domanda=(st,p)=>D.domandaBase(st,luogo,p);
    assert.ok(domanda(dopo,pane)>domanda(prima,pane));
    assert.equal(domanda(dopo,pane)+domanda(dopo,pasta),domanda(prima,pane)+domanda(prima,pasta));
}
console.log('Decisioni industriali 8.6: previsione trimestrale, scorte riservate, budget, sostituzione, migrazione e ponte dei margini OK.');
