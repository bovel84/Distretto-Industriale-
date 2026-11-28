'use strict';

(() => {
    const D=DI;
    const {round,clamp,sum,cassa,bilancio,prodotti}=D;
    const profili = {costi:'efficienza',premium:'innovazione',verticale:'filiera',opportunita:'holding'};
    const ragioniTrattativa = {
        liquidita:'Diamo priorità alla liquidità e agli investimenti già programmati.',
        filiera:'Queste sedi hanno valore perché completano una filiera già operativa.',
        reddito:'Abbiamo valutato i margini attesi e il tempo necessario per recuperare l’investimento.',
        rischio:'La domanda e le prestazioni recenti ci impongono maggiore prudenza.'
    };

    function prospettivaIA(s,c) {
        const ultimi=c.storico.slice(-3);
        const solidita=bilancio(c);
        const riserva=D.riservaRivale(s,c);
        const difficolta=Boolean(c.insoluto||solidita.scaduti||c.pianoIA?.tipo==='risanamento'||
            cassa(c)<riserva*.58);
        const perdite=ultimi.filter(x=>x.utile<0).length;
        const strategia=c.pianoIA?.tipo||profili[D.profiloIA(s,c).strategia]||'efficienza';
        const ciclo=D.fase(s).consumi;
        const indirizzo=c.revisioniCda?.[0]?.esito;
        const prudenza=clamp(1-perdite*.09+Math.min(0,ciclo)*1.2+
            (indirizzo==='difesa'?-.18:indirizzo==='sviluppo'?.08:0),.52,1);
        const capitale=difficolta?0:Math.max(0,Math.floor((cassa(c)-riserva)*prudenza));
        const orizzonte=Math.max(12,round(D.profiloIA(s,c).ritorno*prudenza*(strategia==='filiera'?1.12:1)*
            (indirizzo==='sviluppo'?1.10:1)));
        return {strategia,riserva,difficolta,perdite,capitale,orizzonte};
    }

    function legameIA(s,giocatore,partner) {
        return s.relazioniIA.find(x=>x.giocatore===giocatore&&x.partner===partner) ||
            {giocatore,partner,fiducia:0,accordi:0,rotture:0};
    }

    function registraLegame(s,giocatore,partner,esito) {
        let r=s.relazioniIA.find(x=>x.giocatore===giocatore&&x.partner===partner);
        if (!r) {
            r={...legameIA(s,giocatore,partner)};
            s.relazioniIA.push(r);
            if(s.relazioniIA.length>80)s.relazioniIA.shift();
        }
        if (esito==='accordo') r.accordi=Math.min(1000000,r.accordi+1);
        if (esito==='rottura') r.rotture=Math.min(1000000,r.rotture+1);
        r.fiducia=clamp(r.fiducia+(esito==='accordo'?2:-1),-5,5);
    }

    function sinergiaRamo(c,sedi) {
        const incluse=new Set(sedi.map(x=>x.id));
        return sedi.some(x=>x.tipo!=='deposito'&&c.sedi.some(z=>z.aperta&&z.luogo===x.luogo&&!incluse.has(z.id)&&
            (z.tipo==='impianto'&&prodotti[z.p].input.some(([p])=>p===x.p)||
            z.tipo==='negozio'&&D.articoliNegozio(z).some(a=>a.p===x.p))));
    }

    function periziaIA(s,rivale,v,compra) {
        const quadro=prospettivaIA(s,rivale);
        const sinergia=sinergiaRamo(rivale,v.sedi);
        const realizzo=sum(v.sedi.map(D.ricavoCessione));
        const netto=sum(v.sedi.map(x=>x.valore-x.fondo));
        const kg=sum(v.sedi.filter(x=>x.aperta&&x.personale&&x.tipo!=='deposito').map(x=>{
            const prova={...x,approvv:'misto'};
            const stima=x.tipo==='negozio'?D.stimaNegozio(s,rivale,prova):D.stimaImpianto(s,rivale,prova);
            return clamp(stima.margine,-x.valore*.045,x.valore*.075);
        }));
        const valore=Math.max(1,realizzo*.60+netto*.40);
        const reddito=clamp(kg*quadro.orizzonte*.18,-valore*.20,valore*.48);
        const premio=sinergia?valore*(quadro.strategia==='filiera'?.16:.09):0;
        const prezzo=valore+reddito+premio;
        const ragione=quadro.difficolta?'liquidita':sinergia?'filiera':kg>0?'reddito':'rischio';
        if (compra) return {limite:Math.max(0,Math.min(quadro.capitale-v.scorte,round(prezzo))),ragione};
        const sconto=quadro.difficolta?.87:1;
        return {limite:Math.max(1,round(Math.max(realizzo*.90,(prezzo*.85)*sconto))),ragione};
    }

    function terminiRamo(s,o,v) {
        const compra=D.controllo(s,o.venditore);
        const rivale=compra?v.acquirente:v.venditore;
        const giocatore=compra?v.venditore:v.acquirente;
        const perizia=periziaIA(s,rivale,v,compra);
        return {...perizia,compra,rivale,giocatore,relazione:legameIA(s,giocatore.id,rivale.id)};
    }

    function prezzoAperturaRamo(s,o,v) {
        const t=terminiRamo(s,o,v);
        const fiducia=t.relazione.fiducia*.010;
        if(t.compra)return Math.floor(t.limite*clamp(.87+fiducia,.80,.94));
        return Math.min(1e12,Math.ceil(t.limite*(1.14-fiducia)));
    }

    function negoziaRamo(s,c,id,prezzo) {
        if(!Number.isSafeInteger(prezzo)||prezzo<1||prezzo>1e12)return 'Inserisci un prezzo intero valido.';
        const o=s.offerteRami.find(x=>x.id===id);
        if(!o||![o.venditore,o.acquirente].includes(c.id)||!D.controllo(s,c.id))return 'Trattativa non disponibile.';
        const v=D.valutaRamo(s,o);
        if(!v)return 'Offerta scaduta o ramo già ceduto.';
        const scambi=o.dialogo||[];
        if(scambi.length>=4)return 'Hai esaurito le controproposte per questa offerta.';
        if(scambi.some(x=>x.proposta===prezzo))return 'Hai già proposto questo prezzo.';
        const t=terminiRamo(s,o,v);
        if(!t.compra&&prezzo+v.scorte>cassa(c))return 'Cassa insufficiente per la tua proposta, incluse le scorte.';
        if(t.compra?prezzo<=o.prezzo:prezzo>=o.prezzo)return 'Per accettare il prezzo corrente usa il pulsante di conferma dell’offerta.';
        const dentro=t.compra?prezzo<=t.limite:prezzo>=t.limite;
        const vicino=t.compra?prezzo<=t.limite*1.34:prezzo>=t.limite*.70;
        const passo=clamp(.35+t.relazione.fiducia*.025+scambi.length*.08,.20,.75);
        let risposta='rifiutata',quotazione=o.prezzo;
        let ragione=t.ragione;
        if(t.compra&&t.limite<=0)ragione='liquidita';
        if(dentro && (!t.compra||prezzo+v.scorte<=cassa(t.rivale))) {
            risposta='accettata';
            quotazione=prezzo;
        } else if(vicino) {
            const punto=t.compra?Math.min(t.limite,round(o.prezzo+(t.limite-o.prezzo)*passo)):
                Math.max(t.limite,round(o.prezzo+(t.limite-o.prezzo)*passo));
            if((t.compra&&punto>o.prezzo)||(!t.compra&&punto<o.prezzo)){
                risposta='controproposta';
                quotazione=punto;
            }
        }
        o.prezzo=quotazione;
        o.motivata=true;
        o.dialogo=[...scambi,{mese:s.mese,proposta:prezzo,risposta,prezzo:quotazione,ragione}];
        return '';
    }

    function ramiDaDiscutere(s,partner) {
        const gruppi=new Map();
        for(const x of D.sediVendibili(s,partner)) {
            const settore=x.tipo==='deposito'?partner.settore:prodotti[x.p].settoreId;
            const chiave=x.luogo+':'+settore;
            if(!gruppi.has(chiave))gruppi.set(chiave,[]);
            const gruppo=gruppi.get(chiave);
            if(gruppo.length<3)gruppo.push(x);
        }
        return [...gruppi.values()].sort((a,b)=>b.filter(x=>!x.aperta).length-a.filter(x=>!x.aperta).length);
    }

    function chiediRamo(s,c,partner,id) {
        const rivale=s.societa[partner];
        if(!rivale||D.controllo(s,partner)||!D.controllo(s,c.id))return 'La controparte non è disponibile.';
        const sedi=ramiDaDiscutere(s,rivale).find(v=>v[0].id===id);
        if(!sedi)return 'Il ramo non è più disponibile.';
        const ids=sedi.map(x=>x.id);
        const presente=s.offerteRami.find(o=>o.venditore===partner&&o.acquirente===c.id&&
            o.sedi.some(x=>ids.includes(x))&&D.valutaRamo(s,o));
        if(presente)return {id:presente.id};
        if(s.offerteRami.length>=32||s.offerteRami.filter(o=>o.acquirente===c.id&&o.venditore===partner).length>=3)
            return 'Ci sono già troppe trattative aperte.';
        const o={venditore:partner,acquirente:c.id,luogo:sedi[0].luogo,sedi:ids,prezzo:1,mese:s.mese,scadenza:s.mese+2};
        const v=D.valutaRamo(s,o);
        if(!v)return 'Il ramo non è più disponibile.';
        const t=terminiRamo(s,o,v);
        if(t.rivale.pianoIA?.tipo==='filiera'&&sinergiaRamo(rivale,sedi)&&!prospettivaIA(s,rivale).difficolta)
            return 'La direzione tiene questo ramo perché alimenta la sua filiera.';
        o.prezzo=prezzoAperturaRamo(s,o,v);
        o.id=D.nuovaVoce(s,'ramo');
        s.offerteRami.push(o);
        return {id:o.id};
    }

    function motivazioneIA(s,c,argomento) {
        const q=prospettivaIA(s,c);
        const obiettivi={
            risanamento:'Riduciamo gli impegni e proteggiamo la liquidità.',
            efficienza:'Privilegiamo sedi efficienti e mercati in cui possiamo mantenere prezzi competitivi.',
            innovazione:'Puntiamo su qualità, ricerca e prodotti per cui i clienti sono disposti a pagare di più.',
            filiera:'Cerchiamo capacità produttiva e forniture vicine ai nostri impianti.',
            holding:'Valutiamo partecipazioni e rami con un ritorno adeguato al rischio.'
        };
        if(argomento==='decisioni') {
            const ultima=s.novita.find(x=>x.id===c.id);
            return [ultima?ultima.testo:'Non abbiamo annunciato decisioni recenti.',
                q.difficolta?'La liquidità limita le prossime iniziative.':q.perdite?'I risultati recenti rendono più selettivi i prossimi investimenti.':
                    'Prima di investire confrontiamo margine atteso, domanda e tempo di rientro.'];
        }
        const p=prodotti[c.pianoIA?.p??c.ingressoMercato?.p];
        return [obiettivi[q.difficolta?'risanamento':q.strategia]||obiettivi.efficienza,
            p?'Il prodotto al centro del piano è '+p.nome+'.':'Stiamo ancora scegliendo il prodotto su cui concentrare gli investimenti.'];
    }

    Object.assign(D,{prospettivaIA,legameIA,registraLegame,terminiRamo,prezzoAperturaRamo,negoziaRamo,
        ramiDaDiscutere,chiediRamo,motivazioneIA,ragioniTrattativa});
})();
