'use strict';

const path = require('node:path');
const moduli = ['dati','contabilita','finanza','territorio','scenari','logistica','qualita','analitica','strategia','economia','territorio-vivo','negoziazione','sviluppo','comandi','salvataggi','selettori'];

module.exports = function carica(risorse = path.join(__dirname,'../app/assets')) {
    for (const file of moduli) require(path.resolve(risorse,file+'.js'));
    return globalThis.DI;
};
