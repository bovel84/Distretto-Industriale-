'use strict';

(() => {
    const U = UI;
    const D = DI;
    const F = U.filters;
    const {money:M,num:N,pct:P,escape:E,stat,card,table,pill,btn,heading,no,label,option,selectName} = U;
    const euro = v => U.decimi.format(v)+' €';
    const titola = r => (r.tipo === 'deposito' ? 'Magazzino' : D.prodotti[r.p].nome)+' · '+D.citta[r.luogo].nome;

    function riparto(r) {
        const dati = r.centro;
        const line = r.tipo === 'impianto';
        const diretti = line ? [
            ['Materie e componenti',r.costoMaterie,'materie'],['Lavorazione',r.costoLavorazione,'lavorazione'],['Nolo input',r.noloInput,'logistica']
        ] : [
            ['Merce venduta',r.costoVenduto-r.logistica,'materie'],['Logistica sul venduto',r.logistica,'logistica']
        ];
        const voci = [...diretti,['Personale',dati.stipendi || 0,'personale'],
            ['Ammortamento',dati.ammortamenti || 0,'cespiti'],['Fissi e oneri locali',(dati.fissi || 0)+(dati.tasseLocali || 0),'fissi']];
        const tot = D.sum(voci.map(([,v]) => v));
        const bar = tot ? `<div class="cost-bar" aria-hidden="true">${voci.filter(([,v]) => v > 0).map(([,v,css]) =>
            `<span class="${css}" style="flex:${v/tot}"></span>`).join('')}</div>` : '';
        return bar+table(['Componente','Importo','Incidenza'],voci.filter(([,v]) => v > 0).map(([k,v]) =>
            [E(k),M(v),P(v/tot)]));
    }

    U.vistaAnalitica = r => {
        if (!r?.centri) return card('',no('L’analisi è disponibile dopo una chiusura mensile calcolata con questo motore.'));
        const sedi = r.centri.sedi;
        const linee = Object.entries(r.centri.linee).sort((a,b) => b[1].ricavi-a[1].ricavi);
        const selezionata = sedi.find(x => x.id === F.centro) || sedi[0];
        const aSede = selezionata && card('Analisi · '+titola(selezionata),
            `<div class="row">${pill('Utilizzo '+P(selezionata.utilizzo))}${pill('Qualità '+(selezionata.qualita ? N(selezionata.qualita)+'/100' : '—'),'blue')}
            ${selezionata.costoPieno ? pill('Costo pieno '+euro(selezionata.costoPieno)+'/u.') : ''}</div>
            ${riparto(selezionata)}
            ${selezionata.cause.length ? `<div class="line"><h4>Cause rilevate</h4><ul>${selezionata.cause.map(v => `<li>${E(v)}</li>`).join('')}</ul></div>` : ''}
            <small>${selezionata.tipo === 'impianto' ? 'Il costo unitario include materiali, lavorazione, noli e costi del centro.' :
                'Il margine di contribuzione sottrae dai ricavi il costo delle unità vendute.'}</small>`);
        return `<div class="grid">
            ${card('Centri di costo · '+U.date(r.mese),sedi.length ? `
                <div class="row controls">${label('Sede',`<select data-change="centro-report">${sedi.map(x =>
                    option(x.id,titola(x),selezionata.id)).join('')}</select>`)}</div>
                ${table(['Sede','Utilizzo','Contributo','Costi periodo'],sedi.map(x =>
                    [btn(titola(x),'centro-report',x.id,'text-button'),P(x.utilizzo),x.tipo==='negozio'?U.valore(x.margine):'—',
                    M(D.sum(Object.values(x.centro)))]))}` : no('Nessuna sede nel periodo.'))}
            ${aSede || ''}
        </div>
        ${card('Margini per prodotto',linee.length ? table(['Prodotto','Ricavi','Costo del venduto','Contribuzione','Costi sede','Risultato di linea'],
            linee.map(([p,x]) => [btn(D.prodotti[p].nome,'filiera',p,'text-button'),M(x.ricavi),M(x.costoVenduto),U.valore(x.margine),
                M(x.stipendi+x.fissi+x.ammortamenti),U.valore(x.risultato)]))+
            '<small>Il risultato di linea include i costi delle sedi associate. Gli impianti interni possono sostenere costi anche quando consegnano a un’altra linea anziché vendere.</small>' :
            no('Nessun movimento registrato.'))}`;
    };

    U.vistaAnnuale = () => {
        const s = U.s;
        const r = s.annuali.find(x => x.anno === F.anno) || s.annuali.at(-1);
        if (!r) return card('Bilancio annuale di gruppo',no('Si forma dopo la chiusura di dicembre.'));
        return `${card('',`<div class="row controls">${label('Esercizio',`<select data-change="anno-report">${s.annuali.slice().reverse().map(x =>
            option(x.anno,'Anno '+x.anno,r.anno)).join('')}</select>`)}</div>`)}
        <div class="stats">${stat('Ricavi consolidati',M(r.ricavi))}${stat('Risultato consolidato',M(r.utile))}
            ${stat('Patrimonio di gruppo',M(r.patrimonio))}${stat('Cassa del gruppo',M(r.cassa))}</div>
        <div class="grid">
            ${card('Elisioni e patrimonio',table(['Voce','Importo'],[
                ['Attivo consolidato',M(r.attivo)],['Passività',M(r.passivo)],['Quote di terzi',M(r.quoteTerzi)],
                ['Partecipazioni eliminate',M(r.partecipazioni)],['Ricavi infragruppo eliminati',M(r.elisioni)],
                ['Dividendi interni eliminati',M(r.dividendiInterni)],['Rettifica rimanenze',M(r.rettificaScorte)]
            ])+'<small>Perimetro delle controllate di fine esercizio. Nel risultato entrano i mesi di controllo registrati dal nuovo motore.</small>')}
            ${card('Economia e valutazioni',`<p>Inflazione annua ${P(r.inflazione)} · reddito reale medio nelle località ${M(r.reale)}.</p>`+
                U.spark(s.annuali.map(x => x.patrimonio),'Patrimonio di gruppo',M))}
        </div>
        ${card('Società consolidate',table(['Società','Quota','Mesi','Ricavi','Utile','Patrimonio','Valutazione'],r.dossier.map(c =>
            [E(c.nome),P(c.quota,2),N(c.mesi),M(c.ricavi),U.valore(c.utile),M(c.patrimonio),M(c.valore)])))}`;
    };

    U.actions['centro-report'] = i => { F.centro = i; U.render(); };
    U.changes['centro-report'] = U.actions['centro-report'];
    U.changes['anno-report'] = i => { F.anno = Number(i); U.render(); };
})();
