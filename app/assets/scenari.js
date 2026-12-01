'use strict';

(() => {
    const D = DI;
    const capitali = {
        startup:{nome:'Startup commerciale',cassa:500000,obiettivo:2500000},
        'senza-azienda':{nome:'Senza azienda iniziale',cassa:500000,obiettivo:2500000},
        pmi:{nome:'PMI industriale',cassa:2000000,obiettivo:7000000},
        conglomerato:{nome:'Conglomerato / holding',cassa:10000000,obiettivo:22000000},
        agricolo:{nome:'Imprenditore agricolo',cassa:500000,obiettivo:2500000},
        industriale:{nome:'Industriale · panificio',cassa:2000000,obiettivo:7000000}
    };
    const strategie = {mista:'Bilanciate',costi:'Prezzo e volumi',premium:'Innovazione premium',verticale:'Integrazione verticale',opportunita:'Finanza e opportunità'};
    const obiettiviScenario = {
        libera:{nome:'Partita libera',nota:'Libertà di investimento senza scadenza.'},
        patrimonio:{nome:'Crescita patrimoniale',nota:'Raggiungi il patrimonio richiesto entro 15 anni.'},
        mercato:{nome:'Leadership di settore',nota:'Raggiungi il 60% delle vendite osservate di un settore, con almeno 500 unità in un mese.'},
        scalata:{nome:'Scalata industriale',nota:'Porta due società concorrenti quotate sotto il controllo del gruppo.'}
    };
    const valori = {
        aggressivita:[.45,.70,1,1.40,1.85],volatilita:[.60,1,1.55],inflazione:[0,.02,.05],salari:[.87,1,1.20],tecnologia:[0,1,2]
    };
    const livelliCompetizione={
        '.45':{nome:'Rilassata',riserva:5.0,ritorno:30,pressione:.25,marketing:.4,ingresso:6,sedi:8,nota:'Espansione lenta, forte tutela della liquidità e pochi nuovi entranti.'},
        '.7':{nome:'Prudente',riserva:4.2,ritorno:36,pressione:.55,marketing:.7,ingresso:4,sedi:10,nota:'Investimenti selettivi e reazioni moderate alla concorrenza.'},
        '1':{nome:'Standard',riserva:3.5,ritorno:42,pressione:1,marketing:1,ingresso:3,sedi:12,nota:'Equilibrio fra crescita, rischio e tutela della liquidità.'},
        '1.4':{nome:'Aggressiva',riserva:2.7,ritorno:48,pressione:1.5,marketing:1.5,ingresso:2,sedi:17,nota:'Più investimenti, risposta ai concorrenti e ricerca di nuovi mercati.'},
        '1.85':{nome:'Spietata',riserva:2.1,ritorno:54,pressione:2,marketing:2,ingresso:1,sedi:22,nota:'Rivali molto reattivi, espansione frequente e maggior rischio finanziario.'}
    };
    function competizione(s){
        const v=scenario(s)?.aggressivita||1;
        return livelliCompetizione[String(v).replace(/^0\./,'.')]||livelliCompetizione['1'];
    }
    // Parametri stabili per società, derivati dall'identità: nessun nuovo stato di salvataggio.
    function profiloIA(s,c){
        const k=competizione(s),h=hash((scenario(s)?.seme||'storico')+':'+c.id);
        const rischio=.85+(h%31)/100,reattivita=.85+((h>>>8)%31)/100;
        const strategia=c.strategia||D.classi[c.id]||'costi';
        return {...k,strategia,rischio,reattivita,
            riserva:k.riserva/rischio,ritorno:Math.round(k.ritorno*rischio),
            pressione:k.pressione*reattivita};
    }
    const impostazioniIniziali = {profilo:'startup',rivali:5,strategia:'mista',aggressivita:1,volatilita:1,inflazione:.02,salari:1,tecnologia:1,obiettivo:'libera'};

    function convalidaScenario(s) {
        if (!s || !Object.hasOwn(capitali,s.profilo) || !Object.hasOwn(strategie,s.strategia) ||
            !Object.hasOwn(obiettiviScenario,s.obiettivo) || !Number.isInteger(s.rivali) || s.rivali < 2 || s.rivali > 8 ||
            Object.entries(valori).some(([k,v]) => !v.includes(s[k])) || typeof s.seme !== 'string' ||
            !s.seme.trim() || s.seme.length > 40 || /[\x00-\x1f\x7f]/.test(s.seme)) {
            throw Error('Controlla capitale, parametri e seed. Il seed richiede da 1 a 40 caratteri.');
        }
        return {...Object.fromEntries(Object.keys(impostazioniIniziali).map(k => [k,s[k]])),seme:s.seme.trim()};
    }

    function hash(testo) {
        let n = 2166136261;
        for (const ch of testo) n = Math.imul(n ^ ch.codePointAt(0),16777619);
        return n >>> 0;
    }

    function generatore(seme) {
        let n = seme >>> 0;
        return () => {
            n = (n+0x6D2B79F5) >>> 0;
            let t = Math.imul(n ^ n >>> 15,n | 1);
            t ^= t + Math.imul(t ^ t >>> 7,t | 61);
            return ((t ^ t >>> 14) >>> 0)/4294967296;
        };
    }

    const zoneLotti = {
        industriale:{nome:'Zona industriale',terreno:12400,immobili:.89,costi:.90,capacita:1.12,tipo:'impianto'},
        urbana:{nome:'Centro commerciale',terreno:15900,immobili:1.05,costi:1.14,capacita:1.23,tipo:'negozio'},
        logistica:{nome:'Hub logistico',terreno:11600,immobili:.93,costi:.96,capacita:1.42,tipo:'deposito'},
        estrattiva:{nome:'Area estrattiva o agricola',terreno:8100,immobili:.88,costi:.88,capacita:1.09,tipo:'impianto'}
    };
    const porto = new Set([1,14,15,19]);
    const centesimi = x => D.round(x*100)/100 || 0;

    function distanzeStradali(comuni,strade) {
        const distanze = comuni.map((_,i) => comuni.map((__,j) => i === j ? 0 : Infinity));
        for (const [a,b,km] of strade) distanze[a][b] = distanze[b][a] = km;
        for (let k=0;k<comuni.length;k++) {
            for (let a=0;a<comuni.length;a++) {
                for (let b=0;b<comuni.length;b++) distanze[a][b] = Math.min(distanze[a][b],distanze[a][k]+distanze[k][b]);
            }
        }
        const rotte = distanze.map(riga => comuni.map((_,i) => i).sort((a,b) => riga[a]-riga[b] || a-b));
        return {distanze,rotte};
    }

    function generaMondo(seme) {
        const rnd = generatore(hash('territorio:'+seme));
        const tra = (a,b) => a+(b-a)*rnd();
        const comuni = D.citta.map((base,i) => {
            const scalo = porto.has(i);
            const peso = tra(.76,1.27);
            return {
                nome:base.nome,tipo:base.tipo,zona:base.zona,profilo:base.profilo,
                x:D.round(D.clamp(base.x+tra(-6,6),12,90)),y:D.round(D.clamp(base.y+tra(-7,7),13,86)),
                abitanti:D.round(base.abitanti*peso),domanda:centesimi(base.domanda*(.55+.45*peso)),
                costo:centesimi(base.costo*tra(.83,1.18)),paga:D.round(base.paga*tra(.88,1.15)),
                reddito:centesimi(tra(.83,1.17)),infrastruttura:centesimi(tra(.84,1.20)*(scalo ? 1.12 : 1)),
                tassa:centesimi(tra(.83,1.17)),occupazione:centesimi(tra(-.035,.035)),
                risorse:Object.fromEntries(Object.entries(base.risorse).map(([id,q]) => [id,D.round(q*tra(.67,1.40))])),
                qualita:Object.fromEntries(Object.keys(base.risorse).map(id => [id,D.round(tra(-13,14))])),
                scalo
            };
        });
        const strade = D.strade.map(([a,b,km]) => [a,b,D.round(km*tra(.72,1.31))]);
        for (let zona=0;zona<D.regioni.length;zona++) {
            const libere = [];
            D.citta.forEach((a,i) => D.citta.forEach((b,j) => {
                if (i>=j || a.zona!==zona || b.zona!==zona || strade.some(([c,d]) => i===c && j===d || i===d && j===c)) return;
                const l = comuni[i],r = comuni[j];
                const km = Math.hypot(l.x-r.x,l.y-r.y);
                libere.push([i,j,Math.max(10,D.round(km*tra(.65,.98)))]);
            }));
            libere.sort((a,b) => a[2]-b[2]);
            const scelta = libere[Math.floor(rnd()*Math.min(3,libere.length))];
            if (scelta) strade.push(scelta);
        }
        const lotti = comuni.map((comune,i) => {
            const urbano = D.citta[i].tipo === 'Città';
            const disponibili = [];
            function aggiungi(zona,prodotto) {
                const coeff = zoneLotti[zona];
                const indice = disponibili.length;
                disponibili.push({
                    id:i+'-'+(indice+1),luogo:i,zona,prodotto,
                    base:D.round(coeff.terreno*comune.costo*tra(.74,1.36)*(zona==='logistica' && comune.scalo ? 1.18 : 1)),
                    capacita:centesimi(coeff.capacita*tra(.92,1.10)),
                    quiete:zona==='industriale' && rnd()<.27
                });
            }
            for (const [z,n] of [['industriale',urbano?15:7],['urbana',urbano?13:5],['logistica',comune.scalo?6:3]])
                for (let j=0;j<n+Math.floor(rnd()*3);j++) aggiungi(z,null);
            for (const id of Object.keys(comune.risorse).map(Number)) {
                aggiungi('estrattiva',id);
                aggiungi('estrattiva',id);
            }
            return disponibili;
        });
        return {formato:1,comuni,strade,lotti,...distanzeStradali(comuni,strade)};
    }

    function attivaLottiStorici() {
        const {lotti} = generaMondo('Distretto Industriale · territori storici');
        const comuni = D.citta.map((c,i) => ({...c,scalo:porto.has(i)}));
        const strade = D.strade.map(x => [...x]);
        return {formato:0,comuni,strade,lotti,...distanzeStradali(comuni,strade)};
    }

    const comune = (s,i) => s?.mondo?.comuni[i] || D.citta[i];
    const distanza = (s,a,b) => s?.mondo?.distanze[a][b] ?? D.distanze[a][b];
    const connessi = (s,luogo) => s?.mondo?.rotte[luogo] || D.rotte[luogo];
    const reteStradale = s => s.mondo?.strade || D.strade;
    const portuale = (s,i) => s.mondo?.comuni[i].scalo ?? porto.has(i);

    function terreniOccupati(s) {
        return new Map(Object.values(s.societa).flatMap(c => c.sedi.filter(x => x.lotto).map(x => [x.lotto,{societa:c.id,sede:x.id,p:x.p,tipo:x.tipo,aperta:x.aperta}])));
    }

    const attivitàPesante = p => ['met','energia','chim'].includes(D.prodotti[p].settoreId);
    function lottoCompatibile(l,tipo,p) {
        if (l.zona === 'estrattiva') return tipo === 'impianto' && D.prodotti[p]?.risorsa && l.prodotto === p;
        if (zoneLotti[l.zona].tipo !== tipo || tipo === 'impianto' && D.prodotti[p]?.risorsa) return false;
        return !(l.quiete && tipo === 'impianto' && attivitàPesante(p));
    }

    function valoreTerreno(s,l) {
        const territorio = D.profilo(s,l.luogo);
        const pressione = l.zona === 'urbana' ? territorio.potere*.27 : territorio.infrastruttura*.16;
        return D.round(l.base*s.macro.prezzi*(.92+pressione));
    }

    function scegliLotto(s,luogo,tipo,p,id) {
        if (!s.mondo) return id ? {errore:'La mappa storica non suddivide le aree in lotti.'} : {lotto:null};
        const occupati = terreniOccupati(s);
        const lotti = s.mondo.lotti[luogo];
        if (id) {
            const lotto = lotti.find(x => x.id === id);
            if (!lotto || occupati.has(id)) return {errore:'Questo lotto è occupato o non disponibile.'};
            if (!lottoCompatibile(lotto,tipo,p)) return {errore:'La zona non consente questa attività o il prodotto scelto.'};
            return {lotto};
        }
        const liberi = lotti.filter(l => lottoCompatibile(l,tipo,p) && !occupati.has(l.id)).sort((a,b) => a.base-b.base);
        return liberi.length ? {lotto:liberi[0]} : {errore:'Nessun lotto libero adatto in questo comune.'};
    }

    function preparaRivali(s,config) {
        const rng = generatore(hash('concorrenza:'+config.seme));
        const pool = D.imprese.map(d => ({d,key:rng()})).sort((a,b) => a.key-b.key).map(x => x.d);
        const classi = ['costi','premium','verticale','opportunita'];
        const turno = Math.floor(rng()*classi.length);
        return pool.slice(0,config.rivali).map((d,i) => ({
            id:d.id,strategia:config.strategia==='mista' ? classi[(i+turno)%classi.length] : i%4!==3 ? config.strategia : classi[(i+turno)%4],
            sede:d.hq,aggressivita:config.aggressivita
        }));
    }

    function scenario(s) {
        return s.scenario?.config || null;
    }

    function aggiornaObiettivoScenario(s) {
        const config = scenario(s);
        if (!config || config.obiettivo === 'libera' || s.scenario.esito) return;
        const gruppo = s.societa[D.CAPOGRUPPO];
        const c = D.bilancio(gruppo);
        const target = capitali[config.profilo].obiettivo;
        const controllate = new Set(Object.keys(s.societa).filter(id => D.controllo(s,id)));
        if (config.obiettivo === 'mercato') {
            const perSettore = {};
            for (const [key,m] of Object.entries(s.mercati)) {
                if (m.mese !== s.mese) continue;
                const p = Number(key.split(':')[1]);
                const v = perSettore[D.prodotti[p].settoreId] ||= {totale:0,nostre:0};
                v.totale += m.esterno || 0;
                for (const [id,z] of Object.entries(m.societa || {})) {
                    v.totale += z.q;
                    if (controllate.has(id)) v.nostre += z.q;
                }
            }
            const migliore = Object.entries(perSettore).filter(([,v]) => v.totale >= 500).sort((a,b) =>
                b[1].nostre/b[1].totale-a[1].nostre/a[1].totale)[0];
            s.scenario.progressi = migliore ? {settore:migliore[0],quota:migliore[1].nostre/migliore[1].totale,volume:migliore[1].totale} : {quota:0,volume:0};
        }
        const acquisite = s.scenario.rivali.filter(a => controllate.has(a.id)).length;
        const vinta = config.obiettivo === 'patrimonio' ? c.patrimonio >= target :
            config.obiettivo === 'scalata' ? acquisite >= 2 : s.scenario.progressi.quota >= .60;
        if (vinta || config.obiettivo==='patrimonio' && s.mese >= 180) {
            s.scenario.esito = {vinta,mese:s.mese};
            D.notizia(s,vinta ? 'Obiettivo di scenario raggiunto.' : 'Il termine di 15 anni dell’obiettivo patrimoniale è concluso.',gruppo.id);
        }
    }

    function rivalutaTerreni(s) {
        if (!s.mondo) return;
        for (const c of Object.values(s.societa)) {
            let differenza = 0;
            for (const x of c.sedi) {
                if (!x.lotto) continue;
                const lotto = s.mondo.lotti[x.luogo].find(l => l.id === x.lotto);
                if (!lotto) continue;
                const delta = valoreTerreno(s,lotto)-x.terreno;
                x.valore += delta;
                x.terreno += delta;
                differenza += delta;
            }
            D.registra(c,'Rivalutazione annuale terreni',[['impianti',differenza],['riservaRivalutazione',-differenza]]);
        }
    }

    Object.assign(D,{competizione,profiloIA,capitali,strategie,obiettiviScenario,valoriScenario:valori,impostazioniIniziali,convalidaScenario,hash,
        generaMondo,attivaLottiStorici,zoneLotti,comune,distanza,connessi,reteStradale,portuale,terreniOccupati,lottoCompatibile,valoreTerreno,scegliLotto,
        preparaRivali,scenario,aggiornaObiettivoScenario,rivalutaTerreni});
})();
