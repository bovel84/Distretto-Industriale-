'use strict';

(() => {
    const {prodotti,citta,eventi,clamp,round,sum} = DI;
    const parametri = [
        [2240,.91,.009,1.05],[2910,.94,.016,1.32],[2130,.89,.008,.92],[1590,.84,.004,.73],[1710,.86,.005,.67],
        [1920,.90,.007,.80],[1670,.85,.006,.70],[1620,.85,.004,.76],[1820,.89,.005,.81],[2580,.94,.012,1.19],
        [2130,.91,.007,.85],[1930,.89,.005,.84],[1780,.87,.006,.82],[3260,.96,.018,1.38],[2470,.92,.013,1.25],
        [2870,.94,.017,1.35],[1740,.86,.006,.82],[1530,.82,.004,.65],[2350,.92,.011,1.10],[2600,.93,.013,1.21],
        [1630,.84,.005,.78],[1570,.85,.004,.74]
    ];
    const fasi = [
        {nome:'Espansione',consumi:.037,tassi:.001,energia:.02,posti:.015,min:6,max:10},
        {nome:'Picco',consumi:.059,tassi:.011,energia:.10,posti:.021,min:3,max:6},
        {nome:'Rallentamento',consumi:-.023,tassi:.005,energia:.00,posti:-.008,min:4,max:7},
        {nome:'Recessione',consumi:-.097,tassi:-.013,energia:-.058,posti:-.035,min:4,max:8},
        {nome:'Ripresa',consumi:.015,tassi:-.006,energia:-.02,posti:.007,min:4,max:8}
    ];
    const dimensioneMese = 30;
    const oggi = s => (s.mese-1)*dimensioneMese+(s.giorno || 1);
    const quotaGiorno = (totale,g) => Math.floor(totale*g/dimensioneMese)-Math.floor(totale*(g-1)/dimensioneMese);
    const meseDi = giorno => Math.floor((giorno-1)/dimensioneMese)+1;
    const fase = s => fasi[s.macro.fase || 0];

    function baseTerritorio(s) {
        s.territori ??= parametri.map(([reddito,occupazione],i) => {
            const c = DI.comune(s,i);
            return {reddito:round(reddito*(c.reddito || 1)),occupazione:clamp(occupazione+(c.occupazione || 0),.65,.99)};
        });
        s.macro.fase ??= 0;
        s.macro.durata ??= 7;
        s.macro.spesa ??= 1;
        s.macro.salario ??= 1;
    }

    function profilo(s,i) {
        const [reddito,occupazione,tassa,infrastruttura] = parametri[i];
        const v = s.territori?.[i] || {reddito,occupazione};
        const reale = v.reddito/Math.max(.55,s.macro.prezzi);
        const potere = clamp(reale/2240,.50,1.75);
        const quotaAlta = clamp(.13+(potere-1)*.23,.045,.36);
        const quotaBassa = clamp(.39-(potere-1)*.47,.10,.72);
        const c = DI.comune(s,i);
        return {reddito:round(v.reddito),reale,occupazione:v.occupazione,tassa:tassa*(c.tassa || 1),
            infrastruttura:infrastruttura*(c.infrastruttura || 1),potere,
            elasticita:clamp(2.55-(potere-1)*2.45,1.25,4.05),fasce:[quotaBassa,1-quotaAlta-quotaBassa,quotaAlta]};
    }

    function essenzialita(bene) {
        if (bene.settoreId === 'agro') return ['vino','olio','pasti','carne'].includes(bene.id) ? .62 : .88;
        if (bene.settoreId === 'salute') return bene.livello > 4 ? .52 : .84;
        if (bene.risorsa) return .60;
        if (bene.famiglia === 'Bene capitale') return .19;
        return bene.settoreId === 'edif' ? .43 : .31;
    }

    // Sensibilità settoriali diverse a credito, consumi, energia e ciclo degli investimenti.
    const sensibilitaSettori={agro:[.15,.25],salute:[.10,.15],edif:[1.35,1.10],mac:[1.10,1.10],met:[.85,.9],legno:[.80,.65],elet:[.85,.65],tess:[.65,.35],energia:[.25,.40],chim:[.55,.70],imball:[.45,.45]};
    function congiunturaSettore(s,id){
        const [ciclo,credito]=sensibilitaSettori[id]||[.5,.5],f=fase(s),m=s.macro;
        const domanda=clamp(1+f.consumi*ciclo*1.1-(m.tasso-.03)*credito*2.8,.76,1.22);
        const costi=clamp(1+(m.energia-1)*({met:.25,chim:.22,energia:.18,edif:.16,mac:.13}[id]||.06),.90,1.15);
        return {domanda,costi};
    }
    function domandaAutonoma(s,i,p) {
        const bene = prodotti[p];
        const luogo = DI.comune(s,i);
        const local = profilo(s,i);
        const ess = essenzialita(bene);
        const evento = eventi[s.macro.evento];
        const impulso = evento.settore === bene.settoreId ? 1.15 : 1;
        const stagione = 1+Math.sin((s.mese+p*2)*Math.PI/6)*(bene.risorsa ? .16 : .12);
        const scalaPrezzo = Math.min(1,(230/bene.prezzo)**.31);
        const reddito = local.potere**(.27+(1-ess)*.64);
        const mercatoLavoro = clamp(local.occupazione/.91,.68,1.13)**(.5+(1-ess)*.55);
        const ciclo = (s.macro.spesa || 1)**(.35+(1-ess)*2.4);
        const sentimento = evento.domanda**(.45+(1-ess)*1.3);
        const localeSettore=s.settoriLocali?.[i+':'+bene.settoreId]?.indice??100;
        return Math.max(2,round((1+(localeSettore-100)/250)*bene.base*luogo.domanda*(s.pop[i]/luogo.abitanti)*scalaPrezzo*
            stagione*reddito*mercatoLavoro*ciclo*sentimento*impulso*congiunturaSettore(s,bene.settoreId).domanda));
    }

    // Pane e pasta condividono una parte delle occasioni alimentari. Il trasferimento è a somma zero.
    function spostamentoAlimentare(s,i) {
        const {pane,pasta}=DI.indice;
        const indici=[pane,pasta].map(p=>{
            const v=s.mercati[i+':'+p];
            if(!v||v.mese!==s.mese-1||!v.domanda||!v.quotato)return null;
            const venditori=Object.values(v.societa),locali=sum(venditori.map(z=>z.q));
            const totale=locali+(v.esterno||0);
            const costo=totale?(sum(venditori.map(z=>z.totale))+(v.esterno||0)*v.quotato)/(totale*v.quotato):1;
            return clamp(totale/v.domanda,0,1)-clamp(costo-1,-.5,.8);
        });
        if(indici.every(v=>v===null))return 0;
        const differenza=(indici[0]??.3)-(indici[1]??.3);
        const base=Math.max(0,Math.min(domandaAutonoma(s,i,pane),domandaAutonoma(s,i,pasta))-2);
        return round(base*clamp(differenza*.2,-.18,.18));
    }

    function domandaBase(s,i,p) {
        const q=domandaAutonoma(s,i,p);
        if(p===DI.indice.pane)return q+spostamentoAlimentare(s,i);
        if(p===DI.indice.pasta)return q-spostamentoAlimentare(s,i);
        return q;
    }

    function budgetConsumo(s,i,listino) {
        return round(listino.domanda*listino.prezzo*clamp(.9*Math.sqrt(profilo(s,i).potere),.65,1.2));
    }

    function attrattivaFasce(s,x,prezzoDiLista,qualita,marchio) {
        const f = profilo(s,x.luogo);
        const elasticita = f.elasticita*(.80+(1-essenzialita(prodotti[x.p] || prodotti[0]))*.35);
        const prezzo = x.prezzo/Math.max(1,prezzoDiLista);
        const q = (qualita-62)/38;
        const attenzione = clamp(.55+(f.potere-.72)*1.45,.42,1.65);
        const scorers = [
            clamp(prezzo**-(elasticita+.65)*Math.exp(.16*q+.17*marchio),.02,4),
            clamp(prezzo**-elasticita*Math.exp(.72*attenzione*q+.38*marchio),.02,4),
            clamp(prezzo**-Math.max(.9,elasticita-.97)*Math.exp(1.28*attenzione*q+.65*marchio),.02,4)
        ];
        return scorers.map(v=>clamp(v*(x.visibilita || 1),.02,4));
    }

    function attrattiva(s,x,prezzo,qualita,marchio) {
        const fasce=profilo(s,x.luogo).fasce;
        return sum(attrattivaFasce(s,x,prezzo,qualita,marchio).map((v,i)=>v*fasce[i]));
    }

    // Il termine esterno permette a ogni fascia di rimandare l’acquisto.
    function sceltaClientela(fasce,offerte) {
        const totali=fasce.map((_,i)=>sum(offerte.map(v=>v[i])));
        return offerte.map(pesi=>{
            const segmenti=pesi.map((v,i)=>fasce[i]*v/(.28+totali[i]));
            return {segmenti,quota:sum(segmenti)};
        });
    }

    function giorniRotta(s,a,b,c) {
        if (a === b) return 0;
        const infrastruttura = Math.min(profilo(s,a).infrastruttura,profilo(s,b).infrastruttura);
        return Math.max(1,Math.ceil(DI.distanza(s,a,b)/(64*infrastruttura*(DI.efficienzaHub?.(c,a,b) || 1))));
    }

    function costoLocale(s,i) {
        const v = profilo(s,i);
        return clamp(.92 + v.occupazione*.11 + (v.potere-1)*.07,.78,1.16)*(s.macro.salario || 1);
    }

    function variazioneSpot(s,i,p,indice) {
        const onda = Math.sin(oggi(s)*1.618+i*2.91+p*1.23);
        return clamp((indice || 1)*(1+onda*.018),.65,1.65);
    }

    function prossimoScenario(s) {
        const m = s.macro;
        if (--m.durata <= 0) {
            m.fase = (m.fase+1)%fasi.length;
            const f = fase(s);
            m.durata = f.min+Math.floor(DI.casuale(s)*(f.max-f.min+1));
            DI.notizia(s,'Il ciclo economico entra in fase di '+f.nome.toLowerCase()+'.');
        }
        const f = fase(s);
        const cfg = DI.scenario(s);
        const volatilita = cfg?.volatilita || 1;
        const inflazioneBase = cfg ? cfg.inflazione : .020;
        const consumi = f.consumi*volatilita;
        m.evento = Math.floor(DI.casuale(s)*eventi.length);
        const ev = eventi[m.evento];
        m.tasso = clamp(m.tasso*.74+(.019+inflazioneBase*.60+(f.tassi+ev.tasso+(DI.casuale(s)-.5)*.005)*volatilita)*.26,.008,.105);
        m.energia = clamp(m.energia*.35+(1+(ev.energia+f.energia-1)*volatilita)*.65,.78,1.48);
        m.fiducia = clamp(m.fiducia*.63+(1+consumi+(ev.domanda-1)*.49*volatilita)*.37,.77,1.16);
        m.spesa = clamp(m.spesa*.63+(1+consumi+(ev.domanda-1)*.28*volatilita)*.37,.78,1.16);
        m.inflazione = clamp(inflazioneBase+(m.energia-1)*.085+(m.spesa-1)*.15+(DI.casuale(s)-.5)*.010,-.024,.119);
        m.prezzi = Math.max(.69,m.prezzi*(1+m.inflazione/12));
        m.salario *= 1+(m.inflazione*.55+f.posti*.28)/12;
        m.storia.push({mese:s.mese+1,energia:m.energia,tasso:m.tasso,fiducia:m.fiducia,inflazione:m.inflazione,fase:m.fase});
        m.storia = m.storia.slice(-48);
        const popolazioneIniziale=s.pop.slice();
        for (const [i] of citta.entries()) {
            const loc = DI.comune(s,i);
            const v = s.territori[i];
            let addetti = 0;
            for (const c of Object.values(s.societa)) {
                for (const x of c.sedi) if (x.aperta && x.luogo === i) addetti += x.personale;
            }
            const base = parametri[i][1]+(loc.occupazione || 0);
            const pressione = Math.min(.028,addetti/Math.max(900,s.pop[i])*.60);
            const target = clamp(base+f.posti+pressione+(m.spesa-1)*.11,.65,.99);
            v.occupazione = clamp(v.occupazione*.79+target*.21,.65,.99);
            v.reddito *= 1+(m.inflazione*.72+f.posti*.67+pressione*.33)/12;
            DI.demografiaComune(s,i,base,addetti,(DI.casuale(s)-.5)*2.2);
        }
        DI.bilanciaMigrazioni(s,popolazioneIniziale);
    }

    Object.assign(DI,{congiunturaSettore,fasi,oggi,quotaGiorno,meseDi,fase,baseTerritorio,profilo,domandaBase,spostamentoAlimentare,budgetConsumo,attrattiva,attrattivaFasce,sceltaClientela,giorniRotta,costoLocale,variazioneSpot,prossimoScenario});
})();
