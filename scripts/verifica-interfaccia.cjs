'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const D=require('./carica-motore.cjs')();
const load=n=>vm.runInThisContext(fs.readFileSync(path.join(__dirname,'../app/assets',n+'.js'),'utf8'),{filename:n+'.js'});
globalThis.document={querySelector:()=>({})};globalThis.window={};
load('interfaccia');
const base=UI,s=D.nuovaPartita('standard',731),c=s.societa[D.CAPOGRUPPO],p=D.indice.pane;
const i=D.citta.findIndex((_,i)=>!D.preventivoSede(s,c,'impianto',p,i).errore);
const x=D.apriSede(s,c,'impianto',p,i,100);A.ok(x.id);
globalThis.UI={...base,s,own:()=>c,parent:()=>c,views:{},actions:{...base.actions},forms:{},changes:{},filters:{...base.filters,luogo:i,prodotto:p,uxFactory:x.id},dopoRender:()=>{},apri:()=>{},render:()=>{},go:()=>{}};
for(const n of ['territorio-ui','operazioni-ui','finanza-ui','analitica-ui','impresa-ui','gestionale-ui','visuale-ui'])load(n);
let count=0;
function check(v){
    const html=UI.views[v]();A.ok(html.length>100,v);A.ok(!/NaN|undefined/.test(html),v);
    for(const m of html.matchAll(/data-action="([^"]+)"/g))A.equal(typeof UI.actions[m[1]],'function',v+': '+m[1]);
    for(const m of html.matchAll(/data-change="([^"]+)"/g))A.equal(typeof UI.changes[m[1]],'function',v+': '+m[1]);
    for(const m of html.matchAll(/data-form="([^"]+)"/g))A.equal(typeof UI.forms[m[1]],'function',v+': '+m[1]);
    count++;
}
check('impresa');check('stabilimenti');check('organizzazione');check('rete-industriale');
for(const tab of ['linee','materiali','filiera']){UI.filters.uxTab=tab;check('produzione');}
for(const tab of ['panoramica','reparto-mappa','andamento','materiali','reparti','costi','personale']){UI.filters.uxFactoryTab=tab;check('fabbrica-desk');}
UI.filters.uxFactory='assente';check('fabbrica-desk');
console.log(count+' viste e relativi comandi verificati');
