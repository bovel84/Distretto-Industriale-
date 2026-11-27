'use strict';

const D = require('./carica-motore.cjs')();
const anni = Number(process.argv[2] || 3);
const seme = Number(process.argv[3] || 731);
if (!Number.isSafeInteger(anni) || anni < 1 || !Number.isSafeInteger(seme) || seme < 0) {
    console.error('Uso: node scripts/simula.cjs [anni interi positivi] [seme intero non negativo]');
    process.exitCode = 1;
    return;
}

const scenari = [
    {nome:'Economica · Sabbioro',luogo:17,grado:'economica',prezzo:.88},
    {nome:'Selezionata · Sabbioro',luogo:17,grado:'scelta',prezzo:1.28},
    {nome:'Economica · Tecnovalle',luogo:13,grado:'economica',prezzo:.88},
    {nome:'Selezionata · Tecnovalle',luogo:13,grado:'scelta',prezzo:1.28}
];

const misure = scenari.map(config => {
    const stato = D.nuovaPartita('standard',seme);
    const c = stato.societa[D.CAPOGRUPPO];
    const p = D.indice.pane;
    const negozio = D.apriSede(stato,c,'negozio',p,config.luogo,92);
    if (typeof negozio === 'string') throw Error(negozio);
    negozio.approvv = 'misto';
    negozio.qualitaAcquisti = config.grado;
    const fasi = new Set();
    const fasiStress = new Set();
    let unita = 0;
    let margine = 0;
    let insoluti = 0;
    for (let i=0;i<anni*12;i++) {
        fasi.add(D.fase(stato).nome);
        negozio.prezzo = Math.max(1,D.round(D.quotazione(stato,negozio.luogo,p).prezzo*config.prezzo));
        const rapporto = D.chiudiMese(stato);
        unita += rapporto.volumi[p]?.vendute || 0;
        margine += rapporto.centri.linee[p]?.risultato || 0;
        if (c.insoluto || D.bilancio(c).scaduti) insoluti++;
        for (const azienda of Object.values(stato.societa)) {
            if (D.sum(Object.values(azienda.conti))) throw Error(azienda.nome+' · scritture squilibrate');
            if (D.termina(azienda)) fasiStress.add(azienda.id);
        }
    }
    return {
        scenario:config.nome,unita,risultatoLinea:margine,liquidita:D.cassa(c),patrimonio:D.bilancio(c).patrimonio,
        mesiConInsoluti:insoluti,aziendeInsolventi:fasiStress.size,fasi:fasi.size,inflazioneMediaUltimoAnno:
            D.round(D.sum(stato.macro.storia.slice(-12).map(x => x.inflazione))/12*10000)/100
    };
});
console.table(misure);
