'use strict';
// Smoke test delle azioni della nuova interfaccia; non sostituisce un test in WebView.
const assert=require('node:assert/strict');
const D=require('./carica-motore.cjs')();
const s=D.nuovaPartita({...D.impostazioniIniziali,profilo:'conglomerato',seme:'UI-80-RC2'}),c=s.societa[D.CAPOGRUPPO];
const pane=D.indice.pane,farina=D.indice.farina;
const x=D.apriSede(s,c,'impianto',farina,0,80),n=D.apriSede(s,c,'negozio',pane,0,80);
assert.ok(x.id&&n.id);
const port=D.citta.findIndex((v,i)=>D.portuale(s,i));
assert.ok(port>=0);
let schermata='',titolo='',conferma;
const tag=(...args)=>args.join(' ');
globalThis.UI={s,own:()=>c,actions:{},forms:{},filters:{prodotto:pane,luogo:port},money:String,num:String,pct:String,
escape:String,card:tag,btn:tag,table:tag,label:tag,option:tag,inputNum:tag,send:tag,no:String,
apri:(t,h)=>{titolo=t;schermata=h;},conferma:(t,d,f)=>{conferma=f;},toast:msg=>{throw Error(msg)},
comando:(codice,d,esito,finito)=>{const r=D.eseguiComando(s,c.id,codice,d);assert.ok(!r.errore,r.errore);finito?.(r.esito);return r;}};
require('../app/assets/sviluppo-ui.js');
UI.actions['reparti-80'](x.id);assert.match(schermata,/Preparazione materiali/);
UI.actions['reparto-80'](x.id+':materie');conferma();assert.equal(x.reparti.materie,2);
UI.actions['formati-80']();assert.match(schermata,/Bottega/);
UI.actions['dirigenti-80']();assert.match(schermata,/Riserva comune/);
UI.forms['dirigente-80'](new Map([['attivo','true'],['budget','5000'],['riserva','0']]),{dataset:{id:'logistica'}});
assert.equal(c.dirigenti.logistica.riserva,0);
D.fattura(c,'commesse',10000,s.mese+2,'Cliente test UI');
UI.actions['factoring-80']();assert.match(schermata,/Cliente test UI/);
const indice=c.fatture.findIndex(v=>v.nome==='Cliente test UI');
UI.actions['factoring-80-cedi'](String(indice));conferma();
assert.ok(!c.fatture.some(v=>v.nome==='Cliente test UI'));
UI.actions['estero-80']();assert.match(titolo,/Commercio estero/);
UI.actions['estero-80-form']('importa:'+port+':'+pane);assert.match(schermata,/prezzo/);
const q=D.listinoEstero(s,c,port,pane);
UI.forms['estero-80'](new Map([['q','1'],['prezzo',String(q.acquisto)]]),{dataset:{id:'importa:'+port+':'+pane}});
assert.equal(s.estero[port+':'+pane].importate,1);
D.validaSalvataggio(D.copia(s));
console.log('Smoke test UI: apertura schede, mandati, conferme, factoring e commercio estero OK');

const atlante=require.resolve('../app/assets/atlante-ui.js');
require(atlante);
const altro=D.nuovaPartita({...D.impostazioniIniziali,seme:'ALTRO-ATLANTE-80'});
const terreno=UI.atlante.terreno(s,0);
const griglia=UI.atlante.grigliaDistretto(s,0,s.mondo.lotti[0]);
assert.notEqual(UI.atlante.terreno(altro,0).svg,terreno.svg);
delete require.cache[atlante];
require(atlante);
assert.deepEqual(UI.atlante.terreno(D.validaSalvataggio(D.copia(s)),0),terreno);
assert.deepEqual(UI.atlante.grigliaDistretto(s,0,s.mondo.lotti[0]),griglia);
assert.deepEqual(griglia.flatMap(z=>z.punti.map(p=>p.lotto.id)).sort(),s.mondo.lotti[0].map(l=>l.id).sort());
console.log('Atlante: rilievi riproducibili dal seed, variazioni tra seed e rappresentazione dei lotti reali OK');

const rete=UI.atlante.rete(s);
const partenza=0,arrivo=D.citta.length-1;
const viaggio=UI.atlante.percorso(s,rete,partenza,arrivo);
assert.equal(viaggio[0].a,partenza);
assert.equal(viaggio.at(-1).b,arrivo);
assert.equal(D.sum(viaggio.map(v=>v.km)),D.distanza(s,partenza,arrivo));
const varia=viaggio.find(v=>D.citta[v.a].zona!==D.citta[v.b].zona);
assert.ok(varia);
const za=D.citta[varia.a].zona,zb=D.citta[varia.b].zona;
assert.ok(UI.atlante.proietta(s,za,UI.atlante.posizione(s,[varia],.25)));
assert.equal(UI.atlante.proietta(s,zb,UI.atlante.posizione(s,[varia],.25)),null);
assert.ok(UI.atlante.proietta(s,zb,UI.atlante.posizione(s,[varia],.75)));
assert.equal(UI.atlante.progresso(s,{parte:2,arriva:6},4),.5);
console.log('Traffico sulla mappa: percorso minimo, transito interregionale e avanzamento coerenti.');
