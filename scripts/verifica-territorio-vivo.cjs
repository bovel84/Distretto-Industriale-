'use strict';

const assert = require('node:assert/strict');
const D = require('./carica-motore.cjs')();
const {farina,pane} = D.indice;
const root = s=>s.societa[D.CAPOGRUPPO];

const scarso = D.nuovaPartita('standard',154);
const servito = D.copia(scarso);
const luogo = 0;
const abitanti = scarso.pop[luogo];
for (const p of D.panieri.flatMap(v=>v.beni)) {
    const quotazione = D.quotazione(servito,luogo,p);
    servito.mercati[luogo+':'+p] = {domanda:100,esterno:20,mese:servito.mese,quotato:quotazione.prezzo,
        societa:{GRP:{q:75,totale:75*quotazione.prezzo}},indice:1,spot:1};
}
D.demografiaComune(scarso,luogo,scarso.territori[luogo].occupazione,0,0);
D.demografiaComune(servito,luogo,servito.territori[luogo].occupazione,0,0);
assert.ok(scarso.pop[luogo]<abitanti);
assert.ok(servito.pop[luogo]>abitanti);
assert.ok(servito.vitaComuni[luogo].media>scarso.vitaComuni[luogo].media);
assert.ok(D.quotazione(servito,luogo,pane).domanda>D.quotazione(scarso,luogo,pane).domanda);

const s = D.nuovaPartita({...D.impostazioniIniziali,seme:'PANNELLI-613'});
const parent = root(s);
delete s.vitaComuni;
delete s.cronacaEconomica;
delete s.offerteRami;
D.validaSalvataggio(s);
assert.deepEqual(s.offerteRami,[]);
for (let i=0;i<8;i++) {
    D.chiudiMese(s);
    D.validaSalvataggio(D.copia(s));
}
assert.ok(s.vitaComuni.every(v=>v.storico.length===8));
assert.ok(s.offerteRami.some(v=>v.acquirente===parent.id));
assert.ok(s.offerteRami.some(v=>v.venditore===parent.id));
const newCo = Object.values(s.societa).find(c=>c.ingressoMercato);
assert.ok(newCo?.sedi[0]?.personale);
assert.ok(s.cronacaEconomica.some(n=>n.id===newCo.id&&n.tipo==='ingresso'));
const dormiente = D.copia(s);
const negoziFermi = dormiente.societa[newCo.id];
for (const x of negoziFermi.sedi) x.aperta = false;
const esporsi = D.cassa(negoziFermi)-1;
D.registra(negoziFermi,'Esaurimento della liquidità',[['gestione',esporsi],['cassa',-esporsi]]);
for (let i=0;i<4;i++) D.chiudiMese(dormiente);
assert.ok(!dormiente.societa[newCo.id]);
assert.ok(dormiente.cronacaEconomica.some(v=>v.tipo==='uscita'&&v.id===newCo.id));

const t = D.nuovaPartita('sandbox',129);
const acquirente = root(t),venditore = t.societa.TSP;
D.registra(venditore,'Capitale aggiuntivo',[['cassa',65000],['capitale',-65000]],'finanziario');
const presso = 0;
const x = D.apriSede(t,venditore,'impianto',farina,presso,70);
const y = D.apriSede(t,venditore,'negozio',pane,presso,85);
assert.ok(x?.id&&y?.id);
assert.equal(D.configuraInventario(venditore,x,true),'');
assert.equal(D.importa(t,venditore,presso,farina,15,'cassa','standard',x.id),'');
assert.equal(D.importa(t,venditore,1,farina,10),'');
assert.equal(D.trasferisci(t,venditore,farina,1,presso,4,undefined,x.id),'');
assert.equal(D.importa(t,venditore,presso,farina,3),'');
const offerta = {id:D.nuovaVoce(t,'ramo'),venditore:venditore.id,acquirente:acquirente.id,luogo:presso,
    sedi:[x.id,y.id],prezzo:23000,mese:t.mese,scadenza:t.mese+2};
t.offerteRami.push(offerta);
const valutazione = D.valutaRamo(t,offerta);
assert.ok(valutazione.scorte>0);
assert.equal(valutazione.unita,19);
const prima = D.cassa(acquirente)+D.cassa(venditore);
const ancora = D.cassa(acquirente);
const scorteComuni = D.scorta(venditore,presso,farina);
const fondi = D.copia(t);
D.registra(root(fondi),'Simula esborso',[['gestione',ancora-1],['cassa',1-ancora]]);
const senzaFondi = D.copia(fondi);
assert.ok(D.eseguiComando(fondi,acquirente.id,'trattaRamo',{id:offerta.id,accetta:true}).errore);
assert.deepEqual(fondi,senzaFondi);
assert.equal(D.eseguiComando(t,acquirente.id,'trattaRamo',{id:offerta.id,accetta:true}).errore,undefined);
assert.equal(D.cassa(acquirente)+D.cassa(venditore),prima);
assert.equal(D.cassa(acquirente),ancora-valutazione.costo);
assert.equal(D.scortaSede(acquirente,x,farina),15);
assert.equal(D.scorta(venditore,presso,farina),scorteComuni);
assert.equal(D.arriviSede(acquirente,x,farina),4);
assert.ok(acquirente.sedi.includes(y)&&!venditore.sedi.includes(y));
assert.ok(D.eseguiComando(t,acquirente.id,'trattaRamo',{id:offerta.id,accetta:true}).errore);
assert.ok(t.cronacaEconomica.some(n=>n.tipo==='cessione'));
D.validaSalvataggio(D.copia(t));

const sale = {...offerta,id:D.nuovaVoce(t,'ramo'),venditore:acquirente.id,acquirente:venditore.id,sedi:[y.id],prezzo:7200};
t.offerteRami.push(sale);
assert.equal(D.eseguiComando(t,acquirente.id,'trattaRamo',{id:sale.id,accetta:false}).errore,undefined);
assert.ok(acquirente.sedi.includes(y));
const vendita = {...sale,id:D.nuovaVoce(t,'ramo')};
t.offerteRami.push(vendita);
assert.equal(D.eseguiComando(t,acquirente.id,'trattaRamo',{id:vendita.id,accetta:true}).errore,undefined);
assert.ok(venditore.sedi.includes(y));
D.validaSalvataggio(D.copia(t));

const investitore = root(t);
assert.equal(D.scambia(t,venditore.id,'compra',15).q,15);
assert.ok(t.portafoglio[venditore.id].costo>0);
D.addebitoObbligatorio(venditore,'gestione',50000000,'Evento di insolvenza');
venditore.chiusureInDifficolta = 3;
D.aggiornaSocietaVive(t);
assert.ok(!t.societa[venditore.id]&&!t.borsa[venditore.id]&&!t.portafoglio[venditore.id]);
assert.equal(D.saldo(investitore,'titoli'),0);
assert.equal(t.archivioSocieta[venditore.id],venditore.nome);
assert.ok(t.cronacaEconomica.some(v=>v.tipo==='uscita'&&v.id===venditore.id));
D.validaSalvataggio(D.copia(t));
console.log('Territorio vivo: bisogni soddisfatti e popolazione, entranti, insolvenza e delisting, proposte, acquisto/cessione, scorte e cassa verificati.');

const n = D.nuovaPartita({...D.impostazioniIniziali,profilo:'conglomerato',seme:'TRATTATIVA-66'});
const nostro = root(n), interlocutore=Object.values(n.societa).find(c=>!D.controllo(n,c.id)&&c.sedi.length);
const ramo=D.ramiDaDiscutere(n,interlocutore)[0];
const richiesta=D.eseguiComando(n,nostro.id,'chiediRamo',{partner:interlocutore.id,idSede:ramo[0].id});
assert.ok(richiesta.esito?.id,richiesta.errore);
const o=n.offerteRami.find(v=>v.id===richiesta.esito.id);
assert.equal(D.eseguiComando(n,nostro.id,'chiediRamo',{partner:interlocutore.id,idSede:ramo[0].id}).esito.id,o.id);
const offertaIniziale=o.prezzo;
const saldoPre=D.cassa(nostro);
const soglia=D.terminiRamo(n,o,D.valutaRamo(n,o)).limite;
const proponi=prezzo=>D.eseguiComando(n,nostro.id,'negoziaRamo',{id:o.id,prezzo});
assert.equal(proponi(1).errore,undefined);
assert.equal(o.dialogo.at(-1).risposta,'rifiutata');
assert.equal(o.prezzo,offertaIniziale);
assert.ok(proponi(1).errore);
assert.equal(proponi(Math.round(soglia*.88)).errore,undefined);
assert.equal(o.dialogo.at(-1).risposta,'controproposta');
assert.ok(o.prezzo<offertaIniziale&&o.prezzo>=soglia);
assert.equal(proponi(soglia).errore,undefined);
assert.equal(o.dialogo.at(-1).risposta,'accettata');
assert.equal(D.cassa(nostro),saldoPre);
assert.ok(ramo.every(x=>interlocutore.sedi.includes(x)));
D.validaSalvataggio(D.copia(n));
const totale=D.valutaRamo(n,o).costo;
assert.equal(D.eseguiComando(n,nostro.id,'trattaRamo',{id:o.id,accetta:true}).errore,undefined);
assert.equal(D.cassa(nostro),saldoPre-totale);
assert.equal(D.legameIA(n,nostro.id,interlocutore.id).fiducia,2);
assert.equal(D.legameIA(n,nostro.id,interlocutore.id).accordi,1);
assert.ok(ramo.every(x=>nostro.sedi.includes(x)));
D.validaSalvataggio(D.copia(n));
console.log('Trattativa: richiesta diretta, rifiuto, controproposta, conferma separata, fiducia e salvataggio verificati.');

D.registra(interlocutore,'Capitale aggiuntivo per acquisizioni', [['cassa',300000],['capitale',-300000]],'finanziario');
const ramoInVendita={id:D.nuovaVoce(n,'ramo'),venditore:nostro.id,acquirente:interlocutore.id,luogo:ramo[0].luogo,
    sedi:ramo.map(x=>x.id),prezzo:1,motivata:true,mese:n.mese,scadenza:n.mese+2};
const vAcq=D.valutaRamo(n,ramoInVendita);
const sogliaAcq=D.terminiRamo(n,ramoInVendita,vAcq).limite;
assert.ok(sogliaAcq>1);
ramoInVendita.prezzo=D.prezzoAperturaRamo(n,ramoInVendita,vAcq);
n.offerteRami.push(ramoInVendita);
assert.equal(D.eseguiComando(n,nostro.id,'negoziaRamo',{id:ramoInVendita.id,prezzo:sogliaAcq}).errore,undefined);
assert.equal(ramoInVendita.dialogo.at(-1).risposta,'accettata');
interlocutore.insoluto=1;
const primaBlocco=D.copia(n);
assert.ok(D.eseguiComando(n,nostro.id,'trattaRamo',{id:ramoInVendita.id,accetta:true}).errore);
assert.deepEqual(n,primaBlocco);
console.log('Offerta in entrata: nuova proposta e nuova verifica della liquidità prima della cessione.');
