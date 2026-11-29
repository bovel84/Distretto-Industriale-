'use strict';
(()=>{
const D=DI,{round,clamp,sum,cassa,saldo,registra}=D;
const reparti={materie:{nome:'Preparazione materiali',cap:.12,costo:.015},lavorazione:{nome:'Macchinari di lavorazione',cap:.20,costo:.035},controllo:{nome:'Controllo e confezionamento',cap:.10,costo:.02}};
const formati={bottega:{nome:'Bottega',cap:1,fissi:1,livello:1},supermercato:{nome:'Supermercato',cap:1.28,fissi:1.45,livello:3},ipermercato:{nome:'Ipermercato',cap:1.55,fissi:1.95,livello:5}};
const ruoli={industriale:'Direttore industriale',commerciale:'Direttore commerciale',finanziario:'Direttore finanziario',logistica:'Direttore logistico'};
function repartiSede(x){return Object.entries(reparti).map(([id,v])=>({id,...v,livello:x.reparti?.[id]||1}));}
function fattoreReparti(x){if(x.tipo!=='impianto'||!x.reparti)return 1;return Math.min(...repartiSede(x).map(v=>1+(v.livello-1)*v.cap));}
function risparmioReparti(x){return x.tipo==='impianto'?1-sum(repartiSede(x).map(v=>(v.livello-1)*v.costo)):1;}
function prezzoReparto(x,id){const v=Object.hasOwn(reparti,id)?reparti[id]:null,n=x.reparti?.[id]||1;return v&&x.tipo==='impianto'&&n<3?Math.max(1000,round(Math.max(1,x.costoEdificio||x.valore-x.terreno||x.valore)*.10*n)):0;}
function potenziaReparto(c,x,id){const costo=prezzoReparto(x,id);if(!costo||cassa(c)<costo)return 'Reparto al massimo livello o liquidità insufficiente.';
registra(c,'Macchinari · '+reparti[id].nome,[['impianti',costo],['cassa',-costo]],'investimento');x.valore+=costo;(x.reparti??={})[id]=(x.reparti?.[id]||1)+1;return '';}
function formatoSede(x){return Object.hasOwn(formati,x.formatoNegozio)?formati[x.formatoNegozio]:formati.bottega;}
function prezzoFormato(x,id){return x.tipo==='negozio'&&Object.hasOwn(formati,id)&&id!==(x.formatoNegozio||'bottega')&&x.livello>=formati[id].livello?Math.max(500,round(Math.max(1,x.costoEdificio||x.valore-x.terreno||x.valore)*(formati[id].cap-1+.12))):0;}
function cambiaFormato(c,x,id){const costo=prezzoFormato(x,id);if(!costo||cassa(c)<costo)return 'Formato non disponibile o liquidità insufficiente.';
registra(c,'Allestimento · '+formati[id].nome,[['impianti',costo],['cassa',-costo]],'investimento');x.valore+=costo;x.formatoNegozio=id;return '';}
function impostaDirigente(c,d){if(!Object.hasOwn(ruoli,d.ruolo)||typeof d.attivo!=='boolean'||!Number.isSafeInteger(d.budget)||d.budget<1000||d.budget>50000||!Number.isSafeInteger(d.riserva)||d.riserva<0||d.riserva>1e12)return 'Mandato non valido.';
const v=(c.dirigenti??={})[d.ruolo]||{};c.dirigenti[d.ruolo]={attivo:d.attivo,budget:d.budget,riserva:d.riserva,ultimo:v.ultimo||0,speso:v.speso||0,esito:v.esito||''};return '';}
function riservaDirezione(c){return Math.max(0,c.mandatoCda?.riserva||0,c.direttore&&!c.direttore.inattivo?c.direttore.riserva||0:0,...Object.values(c.dirigenti||{}).filter(v=>v.attivo).map(v=>v.riserva));}
function eseguiDirigenti(s,c){
if(!D.controllo(s,c.id))return;
for(const [ruolo,v] of Object.entries(c.dirigenti||{})){
if(!v.attivo||v.ultimo===s.mese)continue;
v.ultimo=s.mese;v.speso=0;v.esito='Riserva di liquidità protetta';
const riserva=riservaDirezione(c);
const budget=()=>Math.max(0,Math.min(v.budget-v.speso,cassa(c)-riserva));
if(budget()<1000)continue;
registra(c,'Compenso · '+ruoli[ruolo],[['stipendi',1000],['cassa',-1000]],'operativo');v.speso=1000;v.esito='Mandato esaminato';
const sedi=c.sedi.filter(x=>x.aperta);
if(ruolo==='industriale'){
const x=sedi.filter(x=>x.tipo==='impianto').sort((a,b)=>a.stato-b.stato)[0];
if(x&&x.stato<80){const costo=D.prezzoRevisione(x);if(costo>0&&costo<=budget()&&!D.revisione(c,x)){v.speso+=costo;v.esito='Revisione macchinari';}}
}else if(ruolo==='commerciale'){
const x=sedi.find(x=>x.tipo==='negozio'&&(c.marchio[x.p]||0)<.65),q=Math.min(1500,Math.floor(budget()));
if(x&&q>=300&&!D.pubblicita(c,x.p,q)){v.speso+=q;v.esito='Campagna '+D.prodotti[x.p].nome;}
}else if(ruolo==='logistica'){
for(const x of sedi.filter(x=>x.tipo==='impianto'))x.giorniScorta=clamp(x.giorniScorta||6,6,10);
v.esito='Orizzonte di approvvigionamento controllato';
}else{
const m=c.mutui.slice().sort((a,b)=>b.tasso-a.tasso)[0],q=m?Math.min(m.residuo,Math.floor(budget()/1.008)):0;
if(q>=1000){const prima=cassa(c);if(!D.estingui(s,c,m.id,q)){v.speso+=prima-cassa(c);v.esito='Rimborso anticipato mutuo';}}
}
}
}
function preventivoFactoring(s,c,i){
const f=c.fatture[i];if(!Number.isSafeInteger(i)||!f||f.tipo!=='attiva'||f.mese<=s.mese)return {errore:'Credito non cedibile.'};
const commissione=Math.max(1,Math.ceil(f.importo*(.012+(f.mese-s.mese)*.008+s.macro.tasso/12)));
return {lordo:f.importo,commissione,netto:f.importo-commissione,errore:commissione>=f.importo?'Credito troppo piccolo.':''};
}
function factoring(s,c,i,atteso){const q=preventivoFactoring(s,c,i);if(q.errore)return q.errore;
if(atteso&&(atteso.nome!==c.fatture[i].nome||atteso.mese!==c.fatture[i].mese||atteso.importo!==q.lordo))return 'Il credito è cambiato. Riapri il preventivo.';
registra(c,'Cessione pro soluto · '+c.fatture[i].nome,[['cassa',q.netto],['commissioni',q.commissione],['crediti',-q.lordo]],'operativo');c.fatture.splice(i,1);return '';}
function listinoEstero(s,c,luogo,p){
if(!Number.isSafeInteger(luogo)||!Number.isSafeInteger(p)||!D.citta[luogo]||!D.prodotti[p]||!D.portuale(s,luogo))return {errore:'Seleziona un comune portuale.'};
const d=D.quotazione(s,luogo,p),k=luogo+':'+p,v=s.estero?.[k],usato=v?.mese===s.mese?v:{importate:0,esportate:0};
const tariffa=clamp(.06+(s.macro.energia-1)*.035,.04,.14);
return {acquisto:Math.max(1,Math.ceil(d.acquisto*(.94+tariffa))),vendita:Math.max(1,Math.floor(d.offerta*(1.12-tariffa))),
importabili:Math.max(0,Math.min(250-usato.importate,D.spazio(c,luogo))),esportabili:Math.max(0,Math.min(180-usato.esportate,D.scorta(c,luogo,p))),errore:''};
}
function scambioEstero(s,c,d){
const {luogo,p,q,lato}=d,v=listinoEstero(s,c,luogo,p);
if(v.errore||!['importa','esporta'].includes(lato)||!Number.isSafeInteger(q)||q<1||q>(lato==='importa'?v.importabili:v.esportabili))return v.errore||'Quantità non disponibile.';
const prezzo=lato==='importa'?v.acquisto:v.vendita;
if(d.prezzoAtteso!==undefined&&d.prezzoAtteso!==prezzo)return 'Il listino è cambiato. Riapri il preventivo.';
const costo=q*v.acquisto;if(lato==='importa'&&costo>cassa(c))return 'Liquidità insufficiente.';
const k=luogo+':'+p,arr=s.estero??={};if(arr[k]?.mese!==s.mese)arr[k]={mese:s.mese,importate:0,esportate:0};
if(lato==='importa'){registra(c,'Importazione estera · '+D.prodotti[p].nome,[['scorte',costo],['cassa',-costo]],'operativo');D.aggiungi(c,luogo,p,[D.creaLotto(s,c,luogo,p,q,costo,D.qualitàImportata(s,luogo,p,'standard'))]);arr[k].importate+=q;}
else{const dati=D.datiLotti(D.preleva(c,luogo,p,q)),ricavo=q*v.vendita;registra(c,'Esportazione estera · '+D.prodotti[p].nome,[['cassa',ricavo],['ingrosso',-ricavo],['merci',dati.costo],['scorte',-dati.costo]],'operativo');D.registraAnalitica(c,p,q,ricavo,dati);arr[k].esportate+=q;}
return '';
}
function sviluppoRivale(s,c){
if(D.controllo(s,c.id)||s.mese<6||s.mese%6||c.insoluto||D.bilancio(c).scaduti||c.pianoIA?.tipo==='risanamento')return;
const ultimi=c.storico.slice(-3);if(ultimi.length<3||sum(ultimi.map(v=>v.utile))<=0)return;
const budget=Math.floor(Math.max(0,cassa(c)-D.riservaRivale(s,c))*.15);if(budget<1000)return;
const negozio=c.sedi.find(x=>x.aperta&&x.tipo==='negozio'&&x.livello>=3&&D.risultatiNegozio(x).vendute>=D.capacita(c,x)*.8&&prezzoFormato(x,x.livello>=5?'ipermercato':'supermercato')>0);
if(negozio){const id=negozio.livello>=5?'ipermercato':'supermercato',q=prezzoFormato(negozio,id);if(q<=budget&&!cambiaFormato(c,negozio,id)){D.notizia(s,c.nome+' investe nel formato '+formati[id].nome+'.',c.id);return;}}
const linee=c.sedi.filter(x=>x.aperta&&x.tipo==='impianto'&&(x.ultimo.prodotte||0)>0).sort((a,b)=>(b.ultimo.prodotte||0)-(a.ultimo.prodotte||0));
for(const x of linee){const v=repartiSede(x).sort((a,b)=>a.livello-b.livello||b.costo-a.costo)[0],q=prezzoReparto(x,v.id);if(q&&q<=budget&&!potenziaReparto(c,x,v.id)){D.notizia(s,c.nome+' investe in '+v.nome.toLowerCase()+'.',c.id);return;}}
}
Object.assign(D,{riservaDirezione,sviluppoRivale,reparti,formati,ruoli,repartiSede,fattoreReparti,risparmioReparti,prezzoReparto,potenziaReparto,formatoSede,prezzoFormato,cambiaFormato,impostaDirigente,eseguiDirigenti,preventivoFactoring,factoring,listinoEstero,scambioEstero});
})();
