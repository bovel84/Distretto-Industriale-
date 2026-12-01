'use strict';

(() => {
    const {prodotti,citta,sum,round,saldo,bilancio} = DI;
    const vuoto = () => ({q:0,ricavi:0,costoVenduto:0,materiali:0,lavorazione:0,logistica:0,qualità:0,riferimento:0,stipendi:0,fissi:0,ammortamenti:0});
    const centroCosti = x => (x.ultimo.centro ||= {stipendi:0,fissi:0,ammortamenti:0,tasseLocali:0});
    const costiPeriodo = x => sum(Object.values(x.ultimo.centro || {}));

    function registraAnalitica(c,p,q,ricavi,dati,riferimento = 0) {
        const a = c.analitica[p] ||= vuoto();
        a.q += q;
        a.ricavi += ricavi;
        a.costoVenduto += dati.costo;
        a.materiali += dati.componenti.materie;
        a.lavorazione += dati.componenti.lavorazione;
        a.logistica += dati.componenti.nolo;
        a.qualità += dati.qualita*q;
        a.riferimento += riferimento*q;
    }

    function statoSede(x) {
        const r = x.tipo==='negozio' ? DI.risultatiNegozio(x) : x.ultimo;
        const centro = r.centro || {};
        const fissi = costiPeriodo(x);
        const risultati = {
            id:x.id,p:x.p,luogo:x.luogo,tipo:x.tipo,prodotte:r.prodotte || 0,vendute:r.vendute || 0,ricavi:r.ricavi || 0,
            costoVenduto:r.costoVenduto || 0,costoMaterie:r.materie || 0,costoLavorazione:r.lavorazione || 0,
            logistica:r.logistica || 0,noloInput:r.noloInput || 0,utilizzo:r.cap ? (r.prodotte || r.vendute || 0)/r.cap : 0,
            qualita:r.quantitaQualita ? (r.qualitaPonderata || 0)/r.quantitaQualita : 0,
            costoPieno:0,margine:(r.ricavi || 0)-(r.costoVenduto || 0),centro,
            domanda:r.domanda || 0,prezzoRelativo:r.riferimento ? (r.ricavi || 0)/r.riferimento : 0,
            referenze:DI.articoliNegozio(x,true).map(v=>({p:v.p,cap:v.ultimo.cap || 0})),
            ostacoli:r.motivi || {},quotaVendite:null,cause:[]
        };
        risultati.costoPieno = risultati.prodotte ? (risultati.costoMaterie+risultati.costoLavorazione+risultati.noloInput+fissi)/risultati.prodotte
            : risultati.vendute ? (risultati.costoVenduto+fissi)/risultati.vendute : 0;
        return risultati;
    }

    function diagnosiSede(s,c,v,prima) {
        const cause = [];
        const q = v.vendute || v.prodotte;
        const up = Math.round(v.utilizzo*100);
        if (v.tipo === 'negozio' && v.referenze.length<=1) {
            const mercato = s.mercati[v.luogo+':'+v.p];
            const vendite = Object.entries(mercato?.societa || {});
            const volume = sum(vendite.map(([,a]) => a.q))+(mercato?.esterno || 0);
            v.quotaVendite = volume && mercato?.mese === s.mese ? (mercato.societa[c.id]?.q || 0)/volume : null;
            const leader = vendite.filter(([id]) => id !== c.id)
                .sort(([,a],[,b]) => b.q-a.q)[0];
            const riferimento = leader?.[1];
            const differenzaQualità = riferimento?.q && Number.isFinite(riferimento.qualita) ? v.qualita-riferimento.qualita/riferimento.q : Infinity;
            const differenzaPrezzo = riferimento?.q && v.vendute ? (v.ricavi/v.vendute)/(riferimento.totale/riferimento.q)-1 : 0;
            if (differenzaPrezzo >= .12 && Math.abs(differenzaQualità) <= 12) {
                const nome = s.societa[leader[0]]?.nome || s.archivioSocieta[leader[0]] || leader[0];
                cause.push(`Prezzo del ${round(differenzaPrezzo*100)}% sopra ${nome}, il rivale locale con più vendite, a qualità simile.`);
            } else if (v.domanda && v.prezzoRelativo > 1.12) {
                cause.push(`Prezzo medio superiore del ${round((v.prezzoRelativo-1)*100)}% al riferimento locale.`);
            }
            if (v.qualita && v.qualita < 58) cause.push(`Qualità media di ${round(v.qualita)} su 100. Il prodotto fatica nelle fasce attente alla qualità.`);
            if (Number.isFinite(prima?.quotaVendite) && v.quotaVendite !== null && v.quotaVendite < prima.quotaVendite-.015) {
                const delta = round((prima.quotaVendite-v.quotaVendite)*100);
                const inizio = `Quota locale in calo di ${delta} punti percentuali.`;
                if (cause.length) cause[0] = inizio+' '+cause[0];
                else cause.push(inizio);
            }
            if (v.ricavi && prima?.ricavi) {
                const marginePrima = prima.margine/prima.ricavi;
                const delta = (marginePrima-v.margine/v.ricavi)*100;
                if (delta > 1) {
                    const costoPrima = prima.costoVenduto/prima.vendute, costoOra = v.costoVenduto/v.vendute;
                    const prezzoPrima = prima.ricavi/prima.vendute, prezzoOra = v.ricavi/v.vendute;
                    const effetti = [
                        costoOra > costoPrima ? (costoPrima > 0 ? 'costo del venduto per unità +'+round((costoOra/costoPrima-1)*100)+'%' : 'aumento del costo del venduto per unità') : '',
                        prezzoOra < prezzoPrima ? 'prezzo medio −'+round((1-prezzoOra/prezzoPrima)*100)+'%' : ''
                    ].filter(Boolean);
                    if (effetti.length) cause.push('Margine lordo in calo di '+round(delta)+' punti percentuali. '+effetti.join(' · ')+'.');
                }
            }
        } else if (v.tipo === 'impianto' && prima?.prodotte && v.prodotte && prima.costoMaterie) {
            const oggiUnità = v.costoMaterie/v.prodotte;
            const primaUnità = prima.costoMaterie/prima.prodotte;
            if (oggiUnità/primaUnità > 1.055) cause.push(`Materiali per unità più cari del ${round((oggiUnità/primaUnità-1)*100)}% rispetto al mese precedente.`);
        }
        if (up < 72 && v.tipo !== 'deposito') cause.push(`Capacità utilizzata al ${up}%${q ? '. Le spese fisse si ripartiscono su meno unità.' : '.'}`);
        const maggiori = Object.entries(v.ostacoli).sort((a,b) => b[1]-a[1]).slice(0,2);
        for (const [testo,giorni] of maggiori) cause.push(testo+' · '+giorni+' '+(giorni === 1 ? 'giorno' : 'giorni'));
        return cause;
    }

    function variazioneContribuzione(prima,ora) {
        const a=prima.ricavi-prima.costoVenduto,b=ora.ricavi-ora.costoVenduto;
        if(!prima.q||!ora.q)return {delta:b-a,volume:b-a,prezzo:0,costo:0};
        const volume=(ora.q-prima.q)*a/prima.q;
        const prezzo=ora.ricavi-ora.q*prima.ricavi/prima.q;
        return {delta:b-a,volume:round(volume),prezzo:round(volume+prezzo)-round(volume),costo:b-a-round(volume+prezzo)};
    }

    function chiudiAnalitica(s,c) {
        const sedi = [...c.sedi,...c.sediCedute].map(x => {
            const r = statoSede(x);
            const prima = c.storico.at(-1)?.centri?.sedi.find(y => y.id === x.id);
            r.cause = diagnosiSede(s,c,r,prima);
            return r;
        });
        for(const piano of c.previsioniFiliera||[]){
            if(s.mese<=piano.mese||s.mese>piano.mese+3||piano.consuntivi.some(v=>v.mese===s.mese))continue;
            const x=sedi.find(v=>v.id===piano.sede);
            const costo=x?x.costoMaterie+x.costoLavorazione+x.noloInput+sum(Object.values(x.centro)):0;
            piano.consuntivi.push({mese:s.mese,volume:x?.prodotte||0,costo,presente:!!x});
        }
        const linee = Object.fromEntries(Object.entries(c.analitica).map(([p,r]) => [p,{...r}]));
        for (const r of sedi) {
            if (r.tipo === 'deposito') continue;
            const voci=r.referenze.length ? r.referenze : [{p:r.p,cap:0}];
            const totale=sum(voci.map(v=>v.cap));
            let pesoPrima=0;
            for (const v of voci) {
                const a=linee[v.p] ||= vuoto();
                const peso=totale?v.cap/totale:1/voci.length;
                const riparto=val=>round((val || 0)*(pesoPrima+peso))-round((val || 0)*pesoPrima);
                a.stipendi+=riparto(r.centro.stipendi);
                a.fissi+=riparto((r.centro.fissi || 0)+(r.centro.tasseLocali || 0));
                a.ammortamenti+=riparto(r.centro.ammortamenti);
                pesoPrima+=peso;
            }
        }
        for (const a of Object.values(linee)) {
            a.margine = a.ricavi-a.costoVenduto;
            a.risultato = a.margine-a.stipendi-a.fissi-a.ammortamenti;
        }
        c.analitica = {};
        c.sediCedute = [];
        return {sedi,linee};
    }

    function traSocieta(s,da,a,ricavi,realizzato) {
        const k = da+':'+a;
        const movimento = s.intragruppo[k] ||= {da,a,ricavi:0,costo:0};
        movimento.ricavi += ricavi;
        movimento.costo += realizzato;
    }

    function registraAnno(s) {
        const anno = Math.floor((s.mese-1)/12)+1;
        const entita = DI.controllate(s);
        const parent = s.societa[DI.CAPOGRUPPO];
        const id = new Set(entita.map(c => c.id));
        const dossier = entita.map(c => {
            const b = bilancio(c);
            const mesi = c.storico.filter(r => r.mese > s.mese-12 && r.controllata);
            return {id:c.id,nome:c.nome,quota:DI.quota(s,c.id),...b,ricavi:sum(mesi.map(r => r.ricavi)),
                utile:sum(mesi.map(r => r.utile)),mesi:mesi.length,valore:round(DI.valoreTeorico(c))};
        });
        const ultimoId = parent.id;
        const elisioni = sum(Object.values(s.intragruppo).filter(x => id.has(x.da) && id.has(x.a)).map(x => x.ricavi));
        const partecipazioni = sum(entita.filter(c => c.id !== ultimoId).map(c => s.private[c.id] || DI.posizioni(s,c.id).costo));
        const quoteTerzi = sum(dossier.filter(c => c.id !== ultimoId).map(c => round(c.patrimonio*(1-c.quota))));
        const dividendiInterni = sum(Object.entries(s.dividendiGruppo).filter(([i]) => id.has(i)).map(([,q]) => q));
        const rettificaScorte = sum(entita.map(c => sum([...Object.values(c.magazzini).flat(),...c.transito.flatMap(t => t.lotti)].map(l => l.rettifica || 0))));
        const rettificaApertura = s.annuali.at(-1)?.rettificaScorte || 0;
        const attivo = sum(dossier.map(r => r.attivo))-partecipazioni-rettificaScorte;
        const passivo = sum(dossier.map(r => r.passivo));
        const r = {anno,mese:s.mese,attivo,passivo,patrimonio:attivo-passivo,cassa:sum(dossier.map(q => q.cassa)),
            ricavi:sum(dossier.map(q => q.ricavi))-elisioni-dividendiInterni,
            utile:sum(dossier.map(q => q.utile))-dividendiInterni-rettificaScorte+rettificaApertura,elisioni,quoteTerzi,partecipazioni,dividendiInterni,rettificaScorte,dossier,
            inflazione:s.macro.inflazione,reale:sum(s.territori.map((_,i) => DI.profilo(s,i).reale))/citta.length};
        s.annuali.push(r);
        s.annuali = s.annuali.slice(-16);
        s.intragruppo = {};
        s.dividendiGruppo = {};
        return r;
    }

    Object.assign(DI,{variazioneContribuzione,centroCosti,costiPeriodo,registraAnalitica,statoSede,chiudiAnalitica,traSocieta,registraAnno});
})();
