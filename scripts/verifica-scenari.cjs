'use strict';

const assert = require('node:assert/strict');
const D = require('./carica-motore.cjs')();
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
