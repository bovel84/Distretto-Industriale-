'use strict';

(() => {
    const {prodotti,round,clamp,sum,spesa,cassa,oggi} = DI;
    const limiteTecnologia = 5;
    const livelloRicerca = (c,p) => c.ricerca[p] || 0;
    const livelloTecnologia = (s,c,p) => clamp(55+livelloRicerca(c,p)*9-(s.frontiera[p] || 0)*.69,22,100);
    const costoRicerca = (c,p) => round(2400+livelloRicerca(c,p)*1270+prodotti[p].cantiere*.07);
    const ritardoRicerca = (c,p) => 2+Math.floor(livelloRicerca(c,p)/2)+Number(prodotti[p].livello >= 5);

    function ricerca(s,c,p) {
        if (!prodotti[p] || c.progetti[p] || livelloRicerca(c,p) >= limiteTecnologia) return 'Progetto già in corso o ricerca completata.';
        const costo = costoRicerca(c,p);
        if (cassa(c) < costo) return 'Budget insufficiente per il progetto.';
        const arriva = s.mese+ritardoRicerca(c,p);
        spesa(c,'gestione',costo,'Sviluppo · ' + prodotti[p].nome);
        c.progetti[p] = {iniziato:s.mese,arriva,costo,obiettivo:livelloRicerca(c,p)+1};
        return '';
    }

    function progressoRicerca(s,c) {
        for (const [k,pr] of Object.entries(c.progetti)) {
            if (pr.arriva > s.mese) continue;
            c.ricerca[k] = pr.obiettivo;
            delete c.progetti[k];
            if (DI.controllo(s,c.id)) DI.notizia(s,'Tecnologia '+prodotti[k].nome+' completata. Livello '+pr.obiettivo+'.',c.id);
        }
    }

    function frontieraAnnua(s) {
        for (const [p,x] of prodotti.entries()) {
            const progresso = x.livello < 2 ? 1+DI.casuale(s)*1.7 : 3+DI.casuale(s)*4;
            s.frontiera[p] = Math.min(38,(s.frontiera[p] || 0)+round(progresso));
        }
    }

    function qualitàImportata(s,i,p,grade) {
        const bene = prodotti[p];
        const basis = (bene.risorsa ? 68 : 62) + (DI.profilo(s,i).potere-1)*9 + Math.sin(oggi(s)*.83+p*1.64+i)*4
            + (s.frontiera[p] || 0)*.16;
        if (grade === 'economica') return clamp(round(basis-18),25,66);
        if (grade === 'scelta') return clamp(round(basis+16),70,94);
        return clamp(round(basis),39,82);
    }

    function qualitàEstrazione(s,i,p,riserva,riservaMax) {
        const locale = DI.profilo(s,i);
        const residuo = riservaMax ? riserva/riservaMax : .50;
        const clima = s.macro.evento === 5 && prodotti[p].settoreId === 'agro' ? -8 : 0;
        return clamp(56+residuo*16+locale.infrastruttura*2+(DI.comune(s,i).qualita?.[p] || 0)+clima+Math.sin((i+1)*(p+3)) * 5,27,92);
    }

    function qualitàProduzione(s,c,x,input,qualitaRisorsa) {
        const unità = sum(input.map(r => r.q));
        const materia = unità ? sum(input.map(r => r.q*r.qualita))/unità : qualitaRisorsa;
        const tecnologia = livelloTecnologia(s,c,x.p);
        const impianto = clamp(x.stato*.57+35+7*x.formazione+Math.min(4,(x.personale/DI.organico(x)-1)*10),28,100);
        return clamp(round(.58*materia+.23*tecnologia+.19*impianto),0,100);
    }

    function aggiornaMarchio(c,p,dati) {
        const marchio = c.marchio[p] || .03;
        const campagna = Math.min(.033,(c.campagne[p] || 0)/145000);
        if (!dati.q) {
            c.marchio[p] = clamp(marchio*.983+campagna*.30,.02,.86);
            return {erosione:0,qualita:0};
        }
        const qualità = dati.qualità/dati.q;
        const prezzoRelativo = dati.riferimento ? dati.ricavi/dati.riferimento : 1;
        const erosione = clamp((60-qualità)*.005*Math.max(0,prezzoRelativo-.89)*3.1,0,.20);
        const premio = clamp((qualità-56)*.0012,-.014,.041)+Math.min(.018,dati.q*.00019);
        c.marchio[p] = clamp(marchio*.984+campagna+premio-erosione,.02,.86);
        return {erosione,qualita:qualità};
    }

    Object.assign(DI,{livelloRicerca,livelloTecnologia,costoRicerca,ritardoRicerca,ricerca,progressoRicerca,
        frontieraAnnua,qualitàImportata,qualitàEstrazione,qualitàProduzione,aggiornaMarchio});
})();
