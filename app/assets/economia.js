'use strict';

(() => {
    const {
        prodotti,indice,citta,rinnovabili,imprese,eventi,round,clamp,sum,copia,creaSocieta,registra,
        cassa,saldo,bilancio,spesa,addebitoObbligatorio,scadenze,fattura,passiva,chiusuraContabile,avviaCassa,nuovaVoce
    } = DI;
    const VERSIONE = 5;
    const TIPI = {impianto:'Linea',negozio:'Punto vendita',deposito:'Magazzino'};
    const key = (luogo,p) => luogo + ':' + p;
    const termina = c => c.chiusureInDifficolta >= 3 && bilancio(c).patrimonio < 0;

    function casuale(s) {
        s.seme = (Math.imul(s.seme,1664525) + 1013904223) >>> 0;
        return s.seme / 4294967296;
    }

    function notizia(s,testo,id = '') {
        s.novita.unshift({mese:s.mese,testo,id});
        s.novita = s.novita.slice(0,60);
    }

    function struttura(s,tipo,p,luogo) {
        const x = {
            id:nuovaVoce(s,'sede'),tipo,p,luogo,livello:1,aperta:true,prezzo:prodotti[p]?.prezzo || 0,
            personale:0,salario:100,morale:78,formazione:0,ritmo:75,approvv:'interno',consegna:'rete',
            riservaScorta:0,exportAuto:0,obiettivo:0,qualitaAcquisti:'standard',turni:1,terreno:0,
            valore:0,fondo:0,eta:0,stato:100,ultimo:{}
        };
        x.personale = organico(x);
        return x;
    }

    function costoSede(tipo,p,luogo,s,lotto) {
        const posto = DI.comune(s,luogo);
        const bene = prodotti[p];
        const base = tipo === 'impianto' ? bene.cantiere : tipo === 'deposito' ? 13200 : 5100 + Math.min(bene.prezzo*.19,29000);
        const fattore = lotto ? DI.zoneLotti[lotto.zona].immobili : 1;
        return round(base*posto.costo*fattore);
    }

    function organico(x) {
        if (x.tipo === 'deposito') return x.livello;
        const p = prodotti[x.p];
        const base = x.tipo === 'negozio' || p.risorsa ? 1 : 2 + Number(p.livello >= 5);
        return Math.ceil(base*(1+(x.turni-1 || 0)*.77))+(x.livello-1);
    }

    function stipendio(x,s) {
        const paga = DI.comune(s,x.luogo).paga;
        const turni = x.turni || 1;
        return round(paga*x.salario/100*(1+(turni-1)*.08));
    }
    const squadra = x => Math.min(1.22,x.personale/organico(x));
    const {
        livelloRicerca,costoRicerca,ricerca,scorta,valoreScorta,scortaTotale,pesoStoccato,spazioTotale,spazio,nolo,
        noloUnitario,trasferisci,preleva,aggiungi,creaLotto,deperimento,oggi,quotaGiorno,datiLotti
    } = DI;

    function capacita(c,x) {
        if (x.capacitaReferenza!==undefined) return x.capacitaReferenza;
        if (!x.aperta || !x.personale || x.tipo === 'deposito') return 0;
        const p = prodotti[x.p];
        const base = x.tipo === 'negozio' ? clamp(208-p.prezzo*.060,31,206) : p.cap;
        const stato = x.stato/100;
        const turni = (x.turni || 1)-1;
        const qualità = .62 + x.morale*.0048 + x.formazione*.055;
        return round(base*(1+.58*(x.livello-1))*squadra(x)*qualità*(1+livelloRicerca(c,x.p)*.062)*x.ritmo/100*(.55+.45*stato)*(1+turni*.72)*(x.fattoreLotto || 1)*(x.tipo==='impianto'?DI.fattoreReparti(x):DI.formatoSede(x).cap));
    }

    const postiNegozio = livello => [1,3,5,8,12][livello-1] || 1;
    function articoliNegozio(x,storico=false) {
        if (x.tipo!=='negozio') return [];
        return [{p:x.p,prezzo:x.prezzo,ultimo:x.ultimo},...(x.assortimento || []).filter(v=>storico || !v.rimossa)];
    }

    function vistaReferenza(c,x,p) {
        const articoli=articoliNegozio(x),indice=articoli.findIndex(v=>v.p===p);
        if (indice<0) return null;
        const totale=capacita(c,x),quota=Math.floor(totale/articoli.length)+(indice<totale%articoli.length?1:0);
        return {...x,...articoli[indice],capacitaReferenza:quota};
    }

    function risultatiNegozio(x) {
        if (!x.assortimento?.length) return x.ultimo;
        const voci=articoliNegozio(x,true);
        const risultato={...x.ultimo};
        for (const k of ['cap','vendute','ricavi','costoVenduto','logistica','qualitaPonderata','quantitaQualita','riferimento','domanda']) {
            risultato[k]=sum(voci.map(v=>v.ultimo[k] || 0));
        }
        risultato.margine=risultato.ricavi-risultato.costoVenduto;
        return risultato;
    }

    function posti(s,luogo) {
        const assunti = Object.values(s.societa).reduce((n,c) => n+sum(c.sedi.filter(x => x.luogo === luogo).map(x => x.personale)),0);
        return Math.max(0,Math.floor(s.pop[luogo]/170)-assunti);
    }

    function costiMensiliSede(s,x) {
        const comune = DI.comune(s,x.luogo);
        const coefficiente = x.aperta ? 1 : .22;
        const base = x.tipo === 'negozio' ? 78 : x.tipo === 'deposito' ? 90 : 65+prodotti[x.p].cantiere/280;
        return {
            fissi:base*comune.costo*(.63+x.livello*.37)*coefficiente*s.macro.prezzi*(x.costiLotto || 1)*(x.tipo==='negozio'?DI.formatoSede(x).fissi:1),
            stipendi:stipendio(x,s)*x.personale*coefficiente*DI.costoLocale(s,x.luogo),
            tasseLocali:x.valore*DI.profilo(s,x.luogo).tassa/12,
            ammortamenti:Math.max(0,x.valore-(x.terreno || 0))/(x.tipo === 'impianto' ? 84 : 120)
        };
    }

    function preventivoSede(s,c,tipo,p,luogo,id) {
        if (!Object.hasOwn(TIPI,tipo) || !citta[luogo] || !prodotti[p]) return {errore:'Selezione non valida.'};
        const selezione = DI.scegliLotto(s,luogo,tipo,p,id);
        if (selezione.errore) return selezione;
        const lotto = selezione.lotto;
        const costruzione = costoSede(tipo,p,luogo,s,lotto);
        const terreno = lotto ? DI.valoreTerreno(s,lotto) : 0;
        const totale = costruzione+terreno;
        const personale = organico({tipo,p,livello:1,turni:1});
        const demo = {tipo,p,luogo,livello:1,turni:1,salario:100,aperta:true,terreno,valore:totale,personale,
            costiLotto:lotto ? DI.zoneLotti[lotto.zona].costi : 1};
        const voci = costiMensiliSede(s,demo);
        const vicina = c.sedi.filter(x => x.aperta && x.tipo !== 'negozio').reduce((min,x) =>
            Math.min(min,DI.distanza(s,luogo,x.luogo)),Infinity);
        const errore = tipo === 'impianto' && prodotti[p].risorsa && !s.riserve[luogo][p] ? 'Risorsa assente o esaurita in questa località.' :
            c.sedi.length >= 100 ? 'Numero massimo di sedi della società raggiunto.' :
            posti(s,luogo) < personale ? 'Candidati locali insufficienti.' :
            totale > cassa(c) ? 'Cassa insufficiente per l’investimento.' : '';
        return {lotto,costruzione,terreno,totale,personale,costi:round(voci.fissi+voci.stipendi+voci.tasseLocali),
            vicina:Number.isFinite(vicina) ? vicina : null,errore};
    }

    function puoAprire(s,c,tipo,p,luogo,lotto) {
        return preventivoSede(s,c,tipo,p,luogo,lotto).errore || '';
    }

    function apriSede(s,c,tipo,p,luogo,ritmo = 75,lotto,piano = 'interno',riserva = 0) {
        if (!['interno','misto','ingrosso'].includes(piano) || (tipo === 'deposito' && piano !== 'interno') ||
            (piano === 'ingrosso' && tipo !== 'impianto')) return 'Piano di avvio non compatibile.';
        if (!Number.isSafeInteger(riserva) || riserva < 0 || riserva > 5000 || (riserva && piano !== 'ingrosso')) return 'Scorta minima non valida.';
        const q = preventivoSede(s,c,tipo,p,luogo,lotto);
        if (q.errore) return q.errore;
        const x = struttura(s,tipo,p,luogo);
        x.ritmo = ritmo;
        x.approvv = piano === 'interno' ? 'interno' : 'misto';
        x.exportAuto = piano === 'ingrosso' ? 100 : 0;
        x.riservaScorta = riserva;
        x.valore = q.totale;
        x.terreno = q.terreno;
        x.costoEdificio = q.costruzione;
        if (q.lotto) {
            const l = q.lotto;
            Object.assign(x,{lotto:l.id,zonaLotto:l.zona,fattoreLotto:l.capacita,costiLotto:DI.zoneLotti[l.zona].costi,
                visibilita:l.zona === 'urbana' ? 1.12 : 1});
        }
        registra(c,'Apertura sede · '+citta[luogo].nome,[['impianti',x.valore],['cassa',-x.valore]],'investimento');
        c.sedi.push(x);
        if(tipo==='impianto' && c.previsioniFiliera){
            c.previsioniFiliera=c.previsioniFiliera.map(v=>!v.sede && v.p===p && v.origine===luogo && s.mese<=v.mese+3 ?
                {...v,sede:x.id}:v);
        }
        return x;
    }

    function prezzoUpgrade(x) {
        return round((x.costoEdificio || costoSede(x.tipo,x.p,x.luogo))*(.51+x.livello*.12));
    }

    function amplia(c,x) {
        const costo = prezzoUpgrade(x);
        if (x.livello >= 5 || costo > cassa(c)) return 'Livello massimo o liquidità insufficiente.';
        registra(c,'Ampliamento sede',[['impianti',costo],['cassa',-costo]],'investimento');
        x.valore += costo;
        x.livello++;
        return '';
    }

    function prezzoRevisione(x) {
        return round(Math.max(0,100-x.stato)*(x.valore-(x.terreno || 0))*.0014);
    }

    function revisione(c,x) {
        const costo = prezzoRevisione(x);
        if (!costo || costo > cassa(c)) return 'Revisione non necessaria o non finanziabile.';
        spesa(c,'gestione',costo,'Revisione impianto');
        x.stato = 100;
        return '';
    }

    function ricavoCessione(x) {
        const terra = x.terreno || 0;
        return round(terra*.96+(x.valore-terra)*(.41+x.stato*.0018));
    }

    function cedi(c,x) {
        DI.liberaInventario(c,x);
        if (rilevaCosti(c,x)) c.sediCedute.push(x);
        const ricavo = ricavoCessione(x);
        const valore = x.valore-x.fondo;
        const delta = ricavo-valore;
        registra(c,'Cessione immobilizzazione',[['cassa',ricavo],['impianti',-x.valore],['fondo',x.fondo],
            [delta >= 0 ? 'plus' : 'commissioni',-delta]],'investimento');
        c.sedi = c.sedi.filter(z => z.id !== x.id);
        return '';
    }

    function costoFormazione(x) {
        return 240+x.personale*105+x.formazione*145;
    }

    function forma(c,x) {
        const costo = costoFormazione(x);
        if (!x.personale || x.formazione >= 5 || cassa(c) < costo) return 'Formazione non disponibile.';
        spesa(c,'stipendi',costo,'Formazione del personale');
        x.formazione++;
        x.morale = Math.min(100,x.morale+5);
        return '';
    }

    function cambiaPersonale(s,c,x,numero,salario) {
        if (!Number.isSafeInteger(numero) || numero < 0 || numero > organico(x)+3 || numero-x.personale > posti(s,x.luogo) ||
            ![75,85,95,100,105,115,130,145,160].includes(salario)) return 'Controlla organico, salario e candidati disponibili.';
        const costo = numero < x.personale ? (x.personale-numero)*stipendio(x,s)*2 : 0;
        if (costo > cassa(c)) return 'Cassa insufficiente per le liquidazioni.';
        spesa(c,'stipendi',costo,'Liquidazione del personale');
        x.personale = numero;
        x.salario = salario;
        return '';
    }



    function pubblicita(c,p,importo) {
        if (!Number.isSafeInteger(importo) || importo < 300 || importo > 25000 || importo > cassa(c)) return 'Controlla l’importo e la cassa.';
        spesa(c,'campagne',importo,'Campagna · ' + prodotti[p].nome);
        c.campagne[p] = (c.campagne[p] || 0)+importo;
        return '';
    }


    function centroMercato(s,luogo,p) {
        return s.mercati[key(luogo,p)] || {indice:1,spot:1,acquisti:0,ritiri:0,domanda:0,quotato:0,societa:{},prezzi:[]};
    }

    function scriviMercato(s,luogo,p) {
        return s.mercati[key(luogo,p)] ||= centroMercato(s,luogo,p);
    }

    function quotazione(s,luogo,p) {
        const bene = prodotti[p];
        const loc = DI.comune(s,luogo);
        const base = bene.prezzo;
        const domanda = DI.domandaBase(s,luogo,p);
        const m = centroMercato(s,luogo,p);
        const originale = DI.variazioneSpot(s,luogo,p,m.indice*(m.spot || 1))*s.macro.prezzi;
        const prezzo = Math.max(1,round(base*originale*(.98+loc.costo*.025)));
        const siccita = s.macro.evento === 5 && bene.settoreId === 'agro' ? 1.10 : 1;
        const prezzoIngrosso = bene.risorsa ? .57 : .625;
        const acquisto = Math.max(2,Math.ceil(base*prezzoIngrosso*originale*siccita*(1+(s.macro.energia-1)*.26)));
        const offerta = Math.max(1,Math.floor(acquisto*(bene.risorsa ? .77 : .71)));
        const giac = s.riserve[luogo][p] || 0;
        const stock = Math.round((bene.risorsa ? 128 : 98)*loc.domanda*(DI.portuale(s,luogo) ? 1.45 : 1) + (giac ? 72+giac/630 : 0));
        const esterno = Math.max(1,round(domanda*(bene.risorsa ? .24 : .32)));
        return {prezzo,acquisto,offerta,domanda,disponibili:Math.max(0,stock-m.acquisti),ritiro:Math.max(0,Math.ceil(domanda*.50)-m.ritiri),
            esterno,ultimo:m};
    }

    function prezzoGrado(q,grado) {
        return Math.max(1,round(q.acquisto*(grado === 'economica' ? .82 : grado === 'scelta' ? 1.26 : 1)));
    }

    function importoCredito(c) {
        return Math.max(0,Math.floor(bilancio(c).patrimonio*.23 - Math.abs(saldo(c,'fornitori'))));
    }


    function importa(s,c,luogo,p,q,pagamento = 'cassa',grado = 'standard',sede) {
        const listino = quotazione(s,luogo,p);
        const differita = pagamento === 'credito';
        const prezzo = prezzoGrado(listino,grado);
        const costo = q*prezzo+(differita ? Math.ceil(q*prezzo*.026) : 0);
        if (!Number.isSafeInteger(q) || q < 1 || q > Math.min(listino.disponibili,spazio(c,luogo))) return 'Quantità oltre le scorte del fornitore o la capacità del deposito.';
        if (differita && (importoCredito(c) < costo || bilancio(c).scaduti || c.insoluto)) return 'Fido commerciale insufficiente.';
        if (!differita && costo > cassa(c)) return 'Cassa insufficiente.';
        if (differita) passiva(c,'scorte',costo,s.mese+2,'Fornitura ' + prodotti[p].nome);
        else registra(c,'Acquisto spot · ' + prodotti[p].nome,[['scorte',costo],['cassa',-costo]],'operativo');
        aggiungi(c,luogo,p,[creaLotto(s,c,luogo,p,q,costo,DI.qualitàImportata(s,luogo,p,grado))],sede);
        const m = scriviMercato(s,luogo,p);
        m.acquisti += q;
        m.spot = clamp((m.spot || 1)+Math.min(.027,q*.00027),.93,1.13);
        return '';
    }

    function registraVendita(c,p,luogo,q,prezzo,conto,cliente,mese,riferimento = 0,sede) {
        const dati = datiLotti(preleva(c,luogo,p,q,sede));
        const ricavo = prezzo*q;
        if (mese) fattura(c,conto,ricavo,mese,cliente);
        else registra(c,cliente,[['cassa',ricavo],[conto,-ricavo]],'operativo');
        registra(c,'Costo · ' + prodotti[p].nome,[['merci',dati.costo],['scorte',-dati.costo]]);
        DI.registraAnalitica(c,p,q,ricavo,dati,riferimento);
        return {ricavo,...dati};
    }

    function esporta(s,c,luogo,p,q,sede) {
        const listino = quotazione(s,luogo,p);
        if (!Number.isSafeInteger(q) || q < 1 || q > Math.min(listino.ritiro,scorta(c,luogo,p,sede))) return 'Quantità oltre le scorte locali o il ritiro disponibile.';
        registraVendita(c,p,luogo,q,listino.offerta,'ingrosso','Vendita al grossista',0,0,sede);
        const m = scriviMercato(s,luogo,p);
        m.ritiri += q;
        m.spot = clamp((m.spot || 1)-Math.min(.025,q*.00024),.93,1.13);
        return '';
    }


    function offerteDomestiche(s,acquirente,luogo,p) {
        const d = quotazione(s,luogo,p);
        return Object.values(s.societa).filter(c => c !== acquirente).flatMap(c => {
            if (DI.controllo(s,c.id) && !c.offertaB2B) return [];
            const da = DI.connessi(s,luogo).find(i => scorta(c,i,p) >= 9 && DI.residuoCorriere(s,i,luogo) >= 5);
            if (da === undefined) return [];
            const riserva = c.sedi.some(x => x.aperta && x.tipo === 'negozio' && x.luogo === da && x.p === p) ? 15 : 4;
            const q = Math.min(95,scorta(c,da,p)-riserva,DI.residuoCorriere(s,da,luogo));
            if (q < 5) return [];
            const qualita = DI.qualitàLocale(c,da,p);
            const prezzo = Math.max(d.offerta+1,round(d.acquisto*(c.offertaB2B || .91)*clamp(1+(qualita-65)*.005,.84,1.15)));
            return [{id:c.id,da,prezzo,q,qualita,giorni:DI.giorniRotta(s,da,luogo,acquirente),stima:prezzo+noloUnitario(s,da,luogo,acquirente)}];
        }).sort((a,b) => a.stima-b.stima);
    }

    function compraDomestico(s,c,luogo,p,id,q) {
        const offerta = offerteDomestiche(s,c,luogo,p).find(o => o.id === id);
        if (!offerta || !Number.isSafeInteger(q) || q < 1 || q > Math.min(offerta.q,spazio(c,luogo))) return 'Offerta esaurita o quantità non valida.';
        const venditore = s.societa[id];
        const costoTrasporto = nolo(s,offerta.da,luogo,q,c);
        const prezzo = offerta.prezzo*q;
        const totale = prezzo+costoTrasporto;
        if (totale > cassa(c)) return 'Cassa insufficiente per merce e nolo.';
        const lotti = preleva(venditore,offerta.da,p,q);
        const dati = datiLotti(lotti);
        registra(venditore,'Fornitura a ' + c.nome,[['cassa',prezzo],['ingrosso',-prezzo],['merci',dati.costo],['scorte',-dati.costo]],'operativo');
        DI.registraAnalitica(venditore,p,q,prezzo,dati);
        registra(c,'Fornitura da ' + venditore.nome,[['scorte',totale],['cassa',-totale]],'operativo');
        const infragruppo = DI.controllo(s,id) && DI.controllo(s,c.id);
        const nuovaMerce = lotti.map(l => {
            const valore = offerta.prezzo*l.q;
            return {...l,costo:valore,componenti:{materie:valore,lavorazione:0,nolo:0},
                rettifica:infragruppo ? valore-l.costo+(l.rettifica || 0) : 0};
        });
        DI.spedizione(s,c,p,offerta.da,luogo,nuovaMerce,costoTrasporto);
        if (infragruppo) DI.traSocieta(s,venditore.id,c.id,prezzo,prezzo-dati.costo);
        DI.registraAlleanza(s,c,p,id,q,totale);
        return '';
    }

    // Licenze di marchio: solo negozi di società indipendenti e royalties sulle vendite reali.
    function registraMarchio(c,p,nome){
        if(!Number.isSafeInteger(p)||!prodotti[p]||typeof nome!=='string')return 'Prodotto o marchio non valido.';
        nome=nome.trim();
        if(nome.length<2||nome.length>48||/[\x00-\x1f\x7f]/.test(nome))return 'Il nome deve contenere da 2 a 48 caratteri.';
        const costo=c.marchiNomi?.[p]?250:500;
        if(c.marchiNomi?.[p]===nome)return '';
        if(cassa(c)<costo)return 'Liquidità insufficiente.';
        spesa(c,'campagne',costo,'Registrazione marchio · '+nome);
        (c.marchiNomi||={})[p]=nome;return '';
    }
    function licenzaSede(s,partner,x,p){
        for(const titolare of Object.values(s.societa)){
            if(titolare===partner||DI.controllo(s,titolare.id)===DI.controllo(s,partner.id)&&DI.controllo(s,partner.id))continue;
            const licenza=titolare.licenzeMarchio?.find(l=>l.partner===partner.id&&l.sede===x.id&&l.p===p&&s.mese>=l.inizio&&s.mese<=l.fine);
            if(licenza)return {titolare,licenza};
        }
        return null;
    }
    function licenzePossibili(s,c,p,aliquota=5){
        const notorieta=c.marchio[p]||.03;
        if(!c.marchiNomi?.[p]||notorieta<.25||!c.sedi.some(x=>x.aperta&&articoliNegozio(x).some(v=>v.p===p)))return [];
        return Object.values(s.societa).filter(v=>v!==c&&!DI.controllo(s,v.id)&&notorieta-(v.marchio[p]||.03)>=.15+aliquota/100)
            .flatMap(v=>v.sedi.filter(x=>x.aperta&&x.personale&&articoliNegozio(x).some(z=>z.p===p)&&
            !Object.values(s.societa).some(t=>t.licenzeMarchio?.some(l=>l.partner===v.id&&l.sede===x.id&&l.p===p&&l.fine>=s.mese)))
            .map(x=>({partner:v.id,sede:x.id,luogo:x.luogo})));
    }
    function configuraLicenza(s,c,d){
        const lista=c.licenzeMarchio||[];
        if(d.azione==='revoca'){
            if(!lista.some(l=>l.id===d.id))return 'Licenza assente.';
            c.licenzeMarchio=lista.filter(l=>l.id!==d.id);return '';
        }
        if(!Number.isSafeInteger(d.p)||!prodotti[d.p]||![3,5,7].includes(d.aliquota))return 'Parametri non validi.';
        if(lista.length>=30||!licenzePossibili(s,c,d.p,d.aliquota).some(v=>v.partner===d.partner&&v.sede===d.sede))return 'Nessun accordo: controlla notorietà, partner e royalty.';
        if(cassa(c)<2500)return 'Servono 2.500 € per attivare la licenza.';
        spesa(c,'campagne',2500,'Avvio franchising · '+c.marchiNomi[d.p]);
        c.licenzeMarchio=[...lista,{id:DI.nuovaVoce(s,'licenza'),p:d.p,partner:d.partner,sede:d.sede,aliquota:d.aliquota,inizio:s.mese+1,fine:s.mese+12,ricavi:0,royalties:0}];
        return '';
    }
    function pagaRoyalty(c,accordo,ricavo){
        if(!accordo)return;
        const {titolare,licenza}=accordo;
        licenza.ricavi+=ricavo;
        const dovuta=Math.floor(licenza.ricavi*licenza.aliquota/100)-licenza.royalties;
        if(dovuta>0){
            registra(c,'Royalty marchio · '+titolare.nome,[['royaltiesCosti',dovuta],['cassa',-dovuta]],'operativo');
            registra(titolare,'Royalty da '+c.nome,[['cassa',dovuta],['royalties',-dovuta]],'operativo');
            licenza.royalties+=dovuta;
        }
    }
    // Contratto esterno: prezzo bloccato, quantità mensile impegnativa, consegne frazionate.
    function preventivoContrattoAcquisto(s,p,luogo,q,mesi){
        if(!Number.isSafeInteger(p)||!prodotti[p]||!Number.isSafeInteger(luogo)||!citta[luogo]||
            !Number.isSafeInteger(q)||q<1||q>500||![3,6,12].includes(mesi))return null;
        const prezzo=Math.max(1,Math.ceil(prezzoGrado(quotazione(s,luogo,p),'standard')*(1+(mesi===12?.08:mesi===6?.05:.03))));
        return {prezzo,q,mesi,mensile:prezzo*q,totale:prezzo*q*mesi};
    }
    function contrattoAcquisto(s,c,d){
        const lista=c.contrattiAcquisto||[];
        if(d.azione==='recedi'){
            const x=lista.find(o=>o.id===d.id);
            if(!x)return 'Contratto assente.';
            const residuo=Math.max(0,x.fine-Math.max(s.mese+1,x.inizio)+1)*x.q+(s.mese>=x.inizio&&s.mese<=x.fine?Math.max(0,x.q-(x.mese===s.mese?x.consegnate:0)):0);
            const penale=Math.ceil(residuo*x.prezzo*.15);
            if(penale>cassa(c))return 'Liquidità insufficiente per il recesso.';
            spesa(c,'penali',penale,'Recesso fornitura · '+prodotti[x.p].nome);
            c.contrattiAcquisto=lista.filter(o=>o!==x);return '';
        }
        const v=preventivoContrattoAcquisto(s,d.p,d.luogo,d.q,d.mesi);
        if(!v||d.prezzo!==v.prezzo)return 'Preventivo cambiato o parametri non validi.';
        if(lista.length>=30||lista.some(o=>o.p===d.p&&o.luogo===d.luogo))return 'Contratto già presente o limite raggiunto.';
        if(cassa(c)<v.mensile)return 'Liquidità inferiore al primo impegno mensile.';
        // Avvio dal prossimo mese: nessun impegno retroattivo.
        c.contrattiAcquisto=[...lista,{id:DI.nuovaVoce(s,'forn'),p:d.p,luogo:d.luogo,q:v.q,prezzo:v.prezzo,
            inizio:s.mese+1,fine:s.mese+v.mesi,mese:0,consegnate:0}];
        return '';
    }
    function eseguiContrattiAcquisto(s,c){
        for(const x of c.contrattiAcquisto||[]){
            if(s.mese<x.inizio||s.mese>x.fine)continue;
            if(x.mese!==s.mese){x.mese=s.mese;x.consegnate=0;}
            const dovute=Math.floor(x.q*s.giorno/30)-x.consegnate;
            const q=Math.min(dovute,spazio(c,x.luogo),Math.floor(cassa(c)/x.prezzo));
            if(q<=0)continue;
            const costo=q*x.prezzo;
            registra(c,'Fornitura a prezzo fisso · '+prodotti[x.p].nome,[['scorte',costo],['cassa',-costo]],'operativo');
            aggiungi(c,x.luogo,x.p,[creaLotto(s,c,x.luogo,x.p,q,costo,DI.qualitàImportata(s,x.luogo,x.p,'standard'))]);
            x.consegnate+=q;
        }
    }
    function chiudiContrattiAcquisto(s,c){
        if(!c.contrattiAcquisto?.length)return;
        for(const x of c.contrattiAcquisto){
            if(s.mese<x.inizio||s.mese>x.fine)continue;
            const mancanti=x.q-(x.mese===s.mese?x.consegnate:0);
            addebitoObbligatorio(c,'penali',Math.ceil(mancanti*x.prezzo*.15),'Impegno fornitura non ritirato · '+prodotti[x.p].nome);
        }
        c.contrattiAcquisto=c.contrattiAcquisto.filter(x=>x.fine>s.mese);
    }

    // Direttore operativo: mandato mensile esplicito, costi e limite di liquidità.
    function configuraDirettore(c,d){
        if(d.attivo===false){if(c.direttore)c.direttore.inattivo=true;return '';}
        if(d.attivo!==true||!Number.isSafeInteger(d.riserva)||d.riserva<0||d.riserva>1e12||
            !Number.isSafeInteger(d.budget)||d.budget<1000||d.budget>100000||
            !['manutenzione','produzione','commerciale'].includes(d.ruolo))return 'Mandato del direttore non valido.';
        const vecchio=c.direttore;
        c.direttore={ruolo:d.ruolo,riserva:d.riserva,budget:d.budget,mese:vecchio?.mese||0,speso:vecchio?.speso||0,interventi:vecchio?.interventi||0};
        return '';
    }
    function eseguiDirettore(s,c){
        const d=c.direttore;
        if(!d||d.inattivo||d.mese===s.mese||!DI.controllo(s,c.id))return;
        d.mese=s.mese;d.speso=0;d.interventi=0;
        const stipendio=900;
        const riserva=DI.riservaDirezione(c);
        if(Math.min(d.budget,cassa(c)-riserva)<stipendio)return;
        spesa(c,'stipendi',stipendio,'Compenso direttore aziendale');d.speso=stipendio;
        const margine=()=>Math.max(0,Math.min(d.budget-d.speso,cassa(c)-riserva));
        for(const x of c.sedi.filter(x=>x.aperta)){
            if(d.ruolo==='manutenzione'&&x.stato<80){
                const costo=prezzoRevisione(x);
                if(costo>0&&costo<=margine()&&!revisione(c,x)){d.speso+=costo;d.interventi++;}
            }else if(d.ruolo==='produzione'&&x.tipo==='impianto'){
                // Non assume né cambia turni: evita impegni fissi non autorizzati.
                const obiettivo=capacita(c,x);
                if(!x.obiettivo||x.obiettivo>obiettivo){if(x.obiettivo!==obiettivo){x.obiettivo=obiettivo;d.interventi++;}}
                if(x.giorniScorta!==6){x.giorniScorta=6;d.interventi++;}
            }
        }
        if(d.ruolo==='commerciale'){
            const beni=[...new Set(c.sedi.filter(x=>x.aperta&&x.tipo==='negozio').flatMap(x=>articoliNegozio(x).map(v=>v.p)))];
            for(const p of beni){
                const budget=Math.min(1500,Math.floor(margine()));
                if(budget<300)break;
                if((c.marchio[p]||.03)<.65&&!pubblicita(c,p,budget)){d.speso+=budget;d.interventi++;}
            }
        }
    }

    // Mandato di acquisto: non è una consegna garantita, il prezzo è un tetto.
    function configuraFornitura(s,c,d) {
        const {p,luogo,target,prezzoMax,riserva,mesi,fornitore}=d;
        const int=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
        if(!int(p,0,prodotti.length-1)||!int(luogo,0,citta.length-1)||!int(target,0,5000))return 'Prodotto, comune o scorta obiettivo non validi.';
        const ordini=c.ordiniFornitura||[], attuale=ordini.find(x=>x.p===p&&x.luogo===luogo);
        if(!target){
            if(!attuale)return 'Mandato assente.';
            c.ordiniFornitura=ordini.filter(x=>x!==attuale);return '';
        }
        if(!int(prezzoMax,1,1e7)||!int(riserva,0,1e12)||!int(mesi,1,24)||
            typeof fornitore!=='string'||(fornitore!==''&&(!Object.hasOwn(s.societa,fornitore)||fornitore===c.id)))return 'Controlla prezzo massimo, durata, riserva e fornitore.';
        const ordine={p,luogo,target,prezzoMax,riserva,fornitore,scadenza:s.mese+mesi-1};
        if(attuale)Object.assign(attuale,ordine);
        else if(ordini.length>=100)return 'Numero massimo di mandati raggiunto.';
        else c.ordiniFornitura=[...ordini,ordine];
        return '';
    }

    function eseguiForniture(s,c) {
        if(!c.ordiniFornitura?.length)return;
        for(const o of c.ordiniFornitura){
            if(s.mese>o.scadenza)continue;
            const {p,luogo,target,prezzoMax,riserva,fornitore}=o;
            const mancano=Math.max(0,target-scorta(c,luogo,p)-DI.inArrivo(c,luogo,p));
            const budget=Math.max(0,cassa(c)-Math.max(riserva,c.mandatoCda?.riserva||0));
            if(!mancano||!budget)continue;
            let q=Math.min(mancano,spazio(c,luogo));
            if(!fornitore){
                const m=quotazione(s,luogo,p),prezzo=prezzoGrado(m,'standard');
                if(prezzo>prezzoMax)continue;
                q=Math.min(q,m.disponibili,Math.floor(budget/prezzo));
                if(q>0)importa(s,c,luogo,p,q,'cassa','standard');
            }else{
                const offerta=offerteDomestiche(s,c,luogo,p).find(x=>x.id===fornitore);
                if(!offerta||offerta.prezzo>prezzoMax)continue;
                q=Math.min(q,offerta.q,Math.floor(budget/offerta.prezzo));
                // Il nolo effettivo può essere arrotondato: controlla il totale reale.
                while(q>0){
                    const totale=q*offerta.prezzo+nolo(s,offerta.da,luogo,q,c);
                    if(totale<=budget&&totale<=q*prezzoMax)break;
                    q--;
                }
                if(q>0)compraDomestico(s,c,luogo,p,fornitore,q);
            }
        }
    }

    function rifornisci(s,c,x,p,target,limiti) {
        const luogo = x.luogo;
        const grado = x.qualitaAcquisti || 'standard';
        if(x.inventarioDedicato){
            // Inventario isolato: i trasferimenti interni sono espliciti, acquisto spot solo in modalità mista.
            if(x.approvv!=='misto')return;
            const d=quotazione(s,luogo,p),prezzo=prezzoGrado(d,grado),mancanti=Math.max(0,target-DI.scortaSede(c,x,p)-DI.arriviSede(c,x,p));
            const q=Math.min(mancanti,d.disponibili,spazio(c,luogo),Math.floor(Math.max(0,cassa(c)-Math.min(2000,cassa(c)*.15))/prezzo));
            if(q>0)importa(s,c,luogo,p,q,'cassa',grado,x.id);
            return;
        }
        const disponibili=scorta(c,luogo,p)+DI.inArrivo(c,luogo,p);
        let mancanti=Math.max(0,target-disponibili);
        if (mancanti && x.consegna==='rete') {
            const rete=Math.min(mancanti,limiti?.rete ?? mancanti);
            mancanti-=rete-DI.prelevaDaRete(s,c,p,luogo,disponibili+rete);
        }
        if (x.approvv!=='misto') return;
        mancanti=Math.min(mancanti,limiti?.mercato ?? mancanti);
        if (!mancanti) return;
        const d = quotazione(s,luogo,p);
        const prezzo = prezzoGrado(d,grado);
        const soglia = grado === 'scelta' ? 73 : 0;
        const budget = Math.max(0,cassa(c)-Math.min(2000,cassa(c)*.15));
        const offerte = offerteDomestiche(s,c,luogo,p).filter(o => o.stima < prezzo && o.qualita >= soglia && o.giorni <= 1)
            .sort((a,b)=>(a.stima*(DI.alleanzaAttiva(s,c,p,a.id)?.98:1))-(b.stima*(DI.alleanzaAttiva(s,c,p,b.id)?.98:1)));
        for (const o of offerte) {
            if (!mancanti) return;
            const n = Math.min(mancanti,o.q,spazio(c,luogo),Math.floor(Math.min(budget,cassa(c))/Math.ceil(o.stima)));
            if (n && !compraDomestico(s,c,luogo,p,o.id,n)) mancanti -= n;
        }
        const n = Math.min(mancanti,d.disponibili,spazio(c,luogo),Math.floor(Math.min(budget,cassa(c))/prezzo));
        if (n > 0) importa(s,c,luogo,p,n,'cassa',grado);
    }

    function maturaCostiStruttura(s,c) {
        for (const x of c.sedi) {
            const r = x.ultimo.maturati ||= {stipendi:0,fissi:0,ammortamenti:0,tasseLocali:0};
            const mensili = costiMensiliSede(s,x);
            for (const k of Object.keys(mensili)) r[k] += mensili[k]/30;
        }
    }

    function rilevaCosti(c,x) {
        const maturati = x.ultimo.maturati;
        if (!maturati) return false;
        const luogo = citta[x.luogo].nome;
        const stipendi = round(maturati.stipendi);
        const fissi = round(maturati.fissi);
        const tasseLocali = round(maturati.tasseLocali);
        const ammortamenti = Math.min(x.valore-(x.terreno || 0)-x.fondo,round(maturati.ammortamenti));
        addebitoObbligatorio(c,'stipendi',stipendi,'Personale · '+luogo);
        addebitoObbligatorio(c,'gestione',fissi,'Costi fissi · '+luogo);
        addebitoObbligatorio(c,'gestione',tasseLocali,'Imposte locali · '+luogo);
        registra(c,'Ammortamento sede',[['ammortamenti',ammortamenti],['fondo',-ammortamenti]]);
        x.fondo += ammortamenti;
        Object.assign(DI.centroCosti(x),{stipendi,fissi,ammortamenti,tasseLocali});
        delete x.ultimo.maturati;
        return true;
    }

    function costiStruttura(s,c) {
        for (const x of c.sedi) {
            rilevaCosti(c,x);
            x.eta++;
            if (x.aperta) {
                const delta = (x.salario-100)*.154 + (x.personale >= organico(x) ? 1.5 : -2.7) - (x.ritmo > 90 ? 1.4 : 0);
                x.morale = clamp(round(x.morale+delta),20,100);
                if (x.morale < 44 && x.personale && casuale(s) < .18) {
                    x.personale--;
                    if (DI.controllo(s,c.id)) notizia(s,'Dimissioni nella sede di ' + citta[x.luogo].nome + '.',c.id);
                }
            }
        }
    }

    function rinnovaRiserve(s) {
        citta.forEach((loc,i) => {
            for (const [p,q] of Object.entries(DI.comune(s,i).risorse)) {
                if (!rinnovabili[p]) continue;
                const clima = s.macro.evento === 5 && prodotti[p].settoreId === 'agro' ? .45 : 1;
                s.riserve[i][p] = Math.min(q,s.riserve[i][p]+round(rinnovabili[p]*clima));
            }
        });
    }


    function segnaOstacolo(x,causa) {
        if (!causa) return;
        x.ultimo.causa = causa;
        const motivi = x.ultimo.motivi ||= {};
        motivi[causa] = (motivi[causa] || 0)+1;
    }

    // Risparmio di lavorazione, non sulle materie prime: scala e utilizzo della capacità.
    function economiaScala(c,x){
        if(x.tipo!=='impianto')return {fattore:1,risparmio:0,utilizzo:0};
        const capacitaPiena=capacita(c,{...x,ritmo:100});
        const utilizzo=capacitaPiena?clamp(obiettivoProduzione(c,x)/capacitaPiena,0,1):0;
        const scala=Math.min(.16,.035*Math.max(0,x.livello-1)+.015*Math.max(0,(x.turni||1)-1));
        const risparmio=scala*utilizzo;
        return {fattore:1-risparmio,risparmio,utilizzo};
    }
    function costoLavorazione(s,c,x){
        return prodotti[x.p].costo*s.macro.energia*s.macro.prezzi*(1-livelloRicerca(c,x.p)*.045)*economiaScala(c,x).fattore*DI.congiunturaSettore(s,prodotti[x.p].settoreId).costi*DI.risparmioReparti(x);
    }
    function obiettivoProduzione(c,x) {
        const capienza = capacita(c,x);
        return x.obiettivo > 0 ? Math.min(capienza,x.obiettivo) : capienza;
    }

    function fabbisognoLinea(s,c,x) {
        const piano=obiettivoProduzione(c,x);
        const prodotte=s.aperto ? x.ultimo.prodotte || 0 : 0;
        const residuo=Math.max(0,piano-prodotte);
        const orizzonte=Math.min(residuo,Math.ceil(piano*(x.giorniScorta ?? 6)/30));
        return {piano,prodotte,residuo,orizzonte};
    }

    function pianificaMateriali(s,linee) {
        const richieste = new Map();
        for (const {c,x} of linee) {
            const {orizzonte}=fabbisognoLinea(s,c,x);
            if (orizzonte < 1) continue;
            for (const [p,dose] of prodotti[x.p].input) {
                const k = c.id+':'+x.luogo+':'+p+(x.inventarioDedicato?':'+x.id:'');
                const bisogno = richieste.get(k) || {c,x:{luogo:x.luogo,id:x.id,inventarioDedicato:x.inventarioDedicato,consegna:'locale',approvv:'interno',qualitaAcquisti:'economica'},p,q:0,limiti:{rete:0,mercato:0}};
                const unita=orizzonte*dose;
                bisogno.q += unita;
                if (x.consegna === 'rete') {
                    bisogno.x.consegna = 'rete';
                    bisogno.limiti.rete += unita;
                }
                if (x.approvv === 'misto') {
                    bisogno.x.approvv = 'misto';
                    bisogno.limiti.mercato += unita;
                    if (x.qualitaAcquisti === 'scelta') bisogno.x.qualitaAcquisti = 'scelta';
                    else if (x.qualitaAcquisti === 'standard' && bisogno.x.qualitaAcquisti === 'economica') bisogno.x.qualitaAcquisti = 'standard';
                }
                richieste.set(k,bisogno);
            }
        }
        for (const {c,x,p,q,limiti} of richieste.values()) rifornisci(s,c,x,p,q,limiti);
    }

    function lineaGiornaliera(s,c,x) {
        const p = prodotti[x.p];
        const g = s.giorno;
        const r = x.ultimo;
        const capacità = capacita(c,x);
        const massima = obiettivoProduzione(c,x);
        r.cap = (r.cap || 0)+quotaGiorno(capacità,g);
        const prodotte = r.prodotte || 0;
        const giornaliera = Math.min(Math.max(0,Math.floor(massima*g/30)-prodotte),Math.ceil(massima/30*2.6));
        if (!giornaliera) {
            if (!capacità) segnaOstacolo(x,'Impianto fermo per organico insufficiente');
            return;
        }
        const riserva = p.risorsa ? s.riserve[x.luogo][x.p] || 0 : Infinity;
        const limite = Math.max(0,p.cap*3*x.livello-(x.inventarioDedicato?DI.scortaSede(c,x,x.p):scortaTotale(c,x.p))-DI.arriviSede(c,x,x.p));
        let q = Math.min(giornaliera,riserva,limite);
        let causa = q < giornaliera ? (!riserva ? 'Riserva locale esaurita' : 'Scorta massima o resa estrattiva raggiunta') : '';
        if (p.risorsa && rinnovabili[x.p] && s.macro.evento === 5 && p.settoreId === 'agro') q = Math.min(q,Math.ceil(giornaliera*.70));
        const costoUnita = costoLavorazione(s,c,x);
        const cassaCap = Math.floor((cassa(c)+.49)/costoUnita);
        if (cassaCap < q) causa = 'Cassa insufficiente per la lavorazione';
        q = Math.min(q,cassaCap);
        for (const [i,dose] of p.input) {
            const cap = Math.floor(DI.scortaSede(c,x,i)/dose);
            if (q > cap) causa = (DI.arriviSede(c,x,i) ? 'In viaggio: ' : 'Manca: ')+prodotti[i].nome;
            q = Math.min(q,cap);
        }
        if (!p.input.length && q > spazio(c,x.luogo)) {
            q = spazio(c,x.luogo);
            causa = 'Capacità del deposito esaurita';
        }
        if (causa) segnaOstacolo(x,causa);
        else if (q) r.causa = '';
        if (!q) return;
        const materiali = p.input.flatMap(([i,dose]) => preleva(c,x.luogo,i,q*dose,DI.idInventario(x)));
        const dati = datiLotti(materiali);
        const variabili = round(q*costoUnita);
        const materia = p.risorsa ? DI.qualitàEstrazione(s,x.luogo,x.p,riserva,DI.comune(s,x.luogo).risorse[x.p]) : 0;
        const qualita = DI.qualitàProduzione(s,c,x,materiali,materia);
        if (p.risorsa) s.riserve[x.luogo][x.p] -= q;
        registra(c,'Lavorazione · '+p.nome,[['scorte',variabili],['cassa',-variabili]],'operativo');
        const materie = dati.costo-dati.componenti.nolo;
        const lotto = creaLotto(s,c,x.luogo,x.p,q,dati.costo+variabili,qualita,
            {materie,lavorazione:variabili,nolo:dati.componenti.nolo});
        lotto.rettifica = dati.rettifica || 0;
        aggiungi(c,x.luogo,x.p,[lotto],DI.idInventario(x));
        x.stato = Math.max(44,x.stato-(q/Math.max(1,capacità))*1.18);
        r.prodotte = prodotte+q;
        r.costo = (r.costo || 0)+lotto.costo;
        r.materie = (r.materie || 0)+materie;
        r.lavorazione = (r.lavorazione || 0)+variabili;
        r.noloInput = (r.noloInput || 0)+dati.componenti.nolo;
        r.quantitaQualita = (r.quantitaQualita || 0)+q;
        r.qualitaPonderata = (r.qualitaPonderata || 0)+q*qualita;
    }

    function dettagliVolumi(c) {
        const produzione = {};
        for (const x of [...c.sedi,...c.sediCedute]) {
            if (x.tipo==='deposito') continue;
            for (const v of x.tipo==='negozio' ? articoliNegozio(x,true) : [x]) {
                const r=produzione[v.p] ||= {prodotte:0,vendute:0,ricavi:0};
                r.prodotte+=v.ultimo.prodotte || 0;
                r.vendute+=v.ultimo.vendute || 0;
                r.ricavi+=v.ultimo.ricavi || 0;
            }
        }
        return produzione;
    }


    function mercatiGiornalieri(s,aziende) {
        const gruppi = {};
        for (const c of aziende) for (const x of c.sedi) {
            if (x.tipo !== 'negozio' || !x.aperta || !x.personale) continue;
            const articoli=articoliNegozio(x),totale=capacita(c,x),giornaliero=quotaGiorno(totale,s.giorno);
            for (const [i,articolo] of articoli.entries()) {
                const priorità=(i-s.giorno%articoli.length+articoli.length)%articoli.length;
                const cap=Math.floor(giornaliero/articoli.length)+Number(priorità<giornaliero%articoli.length);
                const vista={...x,...articolo,capacitaReferenza:Math.ceil(totale/articoli.length)};
                (gruppi[key(x.luogo,articolo.p)] ||= []).push({c,x:vista,cap});
            }
        }
        // Anche un mercato abbandonato continua a misurare la domanda temporaneamente inevasa.
        for (const [k,m] of Object.entries(s.mercati)) {
            if (!gruppi[k] && (m.corrente || m.ultimoAttivo >= s.mese-2)) gruppi[k] = [];
        }
        for (const [k,gruppo] of Object.entries(gruppi)) {
            const [luogo,p] = k.split(':').map(Number);
            const d = quotazione(s,luogo,p);
            const domanda = quotaGiorno(d.domanda,s.giorno);
            const modelloEsterno = quotaGiorno(d.esterno,s.giorno);
            const m = scriviMercato(s,luogo,p);
            if (gruppo.length) m.ultimoAttivo = s.mese;
            const corrente = m.corrente ||= {domanda:0,esterno:0,societa:{},riferimento:0,giorni:0};
            const consumo=prodotti[p].consumo;
            if(consumo && corrente.budget===undefined){
                // Una partita storica può entrare a mese iniziato. Recuperiamo la spesa già osservata.
                corrente.speso=sum(Object.values(corrente.societa).map(v=>v.totale))+
                    round(corrente.esterno*(corrente.giorni?corrente.riferimento/corrente.giorni:d.prezzo));
                corrente.budget=Math.max(corrente.speso,DI.budgetConsumo(s,luogo,d));
            }
            let portafoglio=consumo?corrente.budget-corrente.speso:Infinity;
            corrente.domanda += domanda;
            corrente.riferimento += d.prezzo;
            corrente.giorni++;
            const candidati = gruppo.map(({c,x,cap}) => {
                const mensile = capacita(c,x);
                const xDom = Math.min(mensile,round(d.domanda*.64));
                const prezzo = prezzoGrado(d,x.qualitaAcquisti);
                if (x.prezzo >= prezzo*1.03 || x.approvv === 'interno') rifornisci(s,c,x,p,Math.ceil(xDom/30*5));
                const qualita = DI.qualitàLocale(c,luogo,p,DI.idInventario(x)) || 60;
                const accordo=licenzaSede(s,c,x,p);
                const marchio=Math.max(c.marchio[p]||.03,accordo?(accordo.titolare.marchio[p]||.03)*.90:0);
                const pesi = DI.attrattivaFasce(s,x,d.prezzo,qualita,clamp(marchio+Math.min(.30,(c.campagne[p] || 0)/18000),0,1.1));
                x.ultimo.cap = (x.ultimo.cap || 0)+cap;
                x.ultimo.domanda = (x.ultimo.domanda || 0)+domanda;
                return {c,x,cap,pesi,accordo};
            });
            if (!domanda) continue;
            const offerte=candidati.filter(z=>z.cap>0 && DI.scortaSede(z.c,z.x,p)>0);
            const fasce=DI.profilo(s,luogo).fasce;
            const scelte=DI.sceltaClientela(fasce,offerte.map(z=>z.pesi));
            const forza=sum(offerte.map(z=>sum(z.pesi.map((v,i)=>v*fasce[i]))));
            const esterno=Math.min(modelloEsterno,round(domanda*.65/(1+forza)),Math.floor(portafoglio/d.prezzo));
            portafoglio-=esterno*d.prezzo;
            const potenziale=(domanda-esterno)*sum(scelte.map(z=>z.quota))+(corrente.frazione || 0);
            const locali=Math.min(domanda-esterno,Math.floor(potenziale));
            corrente.frazione=potenziale-Math.floor(potenziale);
            let restano=locali;
            offerte.forEach((z,i)=>{
                z.quota=scelte[i].quota;
                z.ordine=(i+s.giorno)%offerte.length;
            });
            // Metodo dei più alti resti, con un secondo passaggio se un negozio esaurisce la merce.
            for(let turno=0;turno<2 && restano;turno++) {
                const attive=offerte.filter(z=>z.cap>0 && DI.scortaSede(z.c,z.x,p)>0);
                const sommaQuote=sum(attive.map(z=>z.quota));
                if(!sommaQuote)break;
                let extra=restano;
                for(const z of attive){
                    const attese=restano*z.quota/sommaQuote;
                    z.assegnate=Math.floor(attese);
                    z.resto=attese-z.assegnate;
                    extra-=z.assegnate;
                }
                attive.sort((a,b)=>b.resto-a.resto || a.ordine-b.ordine);
                for(const [i,z] of attive.entries()) {
                    const {c,x}=z;
                    const q=Math.min(z.cap,restano,z.assegnate+Number(i<extra),Math.floor(portafoglio/x.prezzo),DI.scortaSede(c,x,p));
                    if (!q) continue;
                    const a = registraVendita(c,p,luogo,q,x.prezzo,'vendite','Vendita · '+prodotti[p].nome,0,d.prezzo,DI.idInventario(x));
                    pagaRoyalty(c,z.accordo,a.ricavo);
                    portafoglio-=a.ricavo;
                    const r = x.ultimo;
                    r.vendute = (r.vendute || 0)+q;
                    r.ricavi = (r.ricavi || 0)+a.ricavo;
                    r.costoVenduto = (r.costoVenduto || 0)+a.costo;
                    r.margine = r.ricavi-r.costoVenduto;
                    r.logistica = (r.logistica || 0)+a.componenti.nolo;
                    r.qualitaPonderata = (r.qualitaPonderata || 0)+a.qualita*q;
                    r.quantitaQualita = (r.quantitaQualita || 0)+q;
                    r.riferimento = (r.riferimento || 0)+d.prezzo*q;
                    r.causa = '';
                    restano -= q;
                    z.cap -= q;
                    z.venduto = (z.venduto || 0)+q;
                    const vale = corrente.societa[c.id] ||= {q:0,totale:0,qualita:0};
                    vale.q += q;
                    vale.totale += a.ricavo;
                    vale.qualita += a.qualita*q;
                }
            }
            for (const z of candidati) {
                if (!z.cap || z.venduto || domanda<=esterno) continue;
                if (!DI.scortaSede(z.c,z.x,p)) segnaOstacolo(z.x,DI.arriviSede(z.c,z.x,p) ? 'Scorte in viaggio' : 'Scorte locali esaurite');
                else if (z.x.prezzo > d.prezzo*1.12) segnaOstacolo(z.x,'Prezzo oltre il riferimento del comune');
            }
            const vendite = locali-restano;
            const ulteriori=Math.min(domanda-esterno-vendite,modelloEsterno-esterno,Math.floor(portafoglio/d.prezzo));
            const provenienzaEsterna=esterno+ulteriori;
            if(consumo)corrente.speso=corrente.budget-(portafoglio-ulteriori*d.prezzo);
            corrente.esterno += provenienzaEsterna;
            const soddisfatta = (vendite+provenienzaEsterna)/domanda;
            m.spot = clamp((m.spot || 1)*.95+.05+(.73-soddisfatta)*.005,.93,1.13);
        }
    }

    function consuntivoMercati(s) {
        for (const [k,m] of Object.entries(s.mercati)) {
            const [luogo,p] = k.split(':').map(Number);
            const d = quotazione(s,luogo,p);
            if (m.corrente) {
                const r = m.corrente;
                m.domanda = r.domanda;
                m.mese = s.mese;
                m.esterno = r.esterno;
                m.societa = r.societa;
                if(r.budget!==undefined){m.budget=r.budget;m.speso=r.speso;}
                m.quotato = round(r.riferimento/r.giorni);
                const servita = r.esterno+sum(Object.values(r.societa).map(o => o.q));
                const pressione = (.71-servita/Math.max(1,r.domanda))*.074;
                m.indice = clamp(m.indice+pressione+(1-m.indice)*.13,.76,1.38);
                delete m.corrente;
            } else if (m.acquisti || m.ritiri) {
                m.indice = clamp(m.indice+clamp((m.acquisti-m.ritiri)*.00012,-.028,.028)+(1-m.indice)*.095,.76,1.38);
            }
            m.prezzi.push(m.quotato || d.prezzo);
            m.prezzi = m.prezzi.slice(-18);
            m.acquisti = 0;
            m.ritiri = 0;
            m.spot = 1+(m.spot-1)*.65;
        }
    }

    function bandi(s,numero = 7) {
        const catalogo = s.mese < 5 ? ['grano','farina','pane','laterizi','vino','tavole','olio','pasta','cemento','carta']
            : prodotti.filter(p => !p.risorsa && p.livello <= Math.min(9,3 + Math.floor(s.mese/8))).map(p => p.id);
        const committenti = ['Centrale acquisti regionale','Rete di cooperative','Consorzio cantieri','Grossista nazionale','Ente logistico'];
        for (let i=0;i<numero;i++) {
            const p = indice[catalogo[Math.floor(casuale(s)*catalogo.length)]];
            const luogo = Math.floor(casuale(s)*citta.length);
            const q = Math.max(6,round(quotazione(s,luogo,p).domanda*(.30+casuale(s)*.32)));
            const mesi = 2 + Math.floor(casuale(s)*4);
            const prezzo = Math.max(2,round(quotazione(s,luogo,p).prezzo*(.76+casuale(s)*.14)));
            s.bandi.push({id:nuovaVoce(s,'bando'),p,luogo,q,mesi,prezzo,scade:s.mese+2,ritardo:1+Math.floor(casuale(s)*2),
                cliente:committenti[Math.floor(casuale(s)*committenti.length)]});
        }
    }

    function firma(s,c,id) {
        const b = s.bandi.find(x => x.id === id);
        if (!b || c.chiusureInDifficolta >= 3) return 'Commessa non disponibile.';
        if (s.contratti.filter(z => z.idSoc === c.id && z.residui > 0).length >= 10) return 'Limite di commesse attive raggiunto.';
        const garanzia = round(b.prezzo*b.q*b.mesi*.045);
        if (garanzia > cassa(c)) return 'Cassa insufficiente per la cauzione.';
        registra(c,'Cauzione · ' + b.cliente,[['garanzie',garanzia],['cassa',-garanzia]],'investimento');
        const x = {...b,idSoc:c.id,residui:b.mesi,inizia:s.mese+1,garanzia,consegnato:0,mancante:0,penali:0};
        s.contratti.push(x);
        s.bandi = s.bandi.filter(y => y.id !== id);
        return '';
    }

    function svincolaGaranzia(c,b) {
        registra(c,'Svincolo cauzione',[['garanzie',-b.garanzia],['cassa',b.garanzia]],'investimento');
        b.garanzia = 0;
    }

    function rinuncia(s,c,id) {
        const b = s.contratti.find(x => x.id === id && x.idSoc === c.id && x.residui > 0);
        if (!b) return 'Contratto assente.';
        const penale = round(b.residui*b.q*b.prezzo*.16);
        svincolaGaranzia(c,b);
        addebitoObbligatorio(c,'penali',penale,'Recesso · ' + b.cliente);
        b.penali += penale;
        b.residui = 0;
        b.recesso = true;
        b.fine = s.mese;
        return '';
    }


    function eseguiCommesse(s) {
        for (const b of s.contratti) {
            if (!b.residui || b.inizia > s.mese) continue;
            const c = s.societa[b.idSoc];
            const parziale = b.parziale ||= {q:0};
            const dovuto = Math.max(0,Math.ceil(b.q*s.giorno/30)-parziale.q);
            if (b.q > parziale.q) DI.prelevaDaRete(s,c,b.p,b.luogo,Math.min(b.q-parziale.q,Math.ceil(b.q/30*5)+dovuto));
            const q = Math.min(dovuto,scorta(c,b.luogo,b.p));
            if (q) {
                registraVendita(c,b.p,b.luogo,q,b.prezzo,'commesse',b.cliente,s.mese+b.ritardo);
                parziale.q += q;
            }
            if (s.giorno < 30) continue;
            const mancanti = b.q-parziale.q;
            const penale = round(mancanti*b.prezzo*.15);
            b.consegnato += parziale.q;
            b.mancante += mancanti;
            b.penali += penale;
            b.residui--;
            b.ultimo = {mese:s.mese,q:parziale.q,penale};
            delete b.parziale;
            if (!b.residui) {
                svincolaGaranzia(c,b);
                b.fine = s.mese;
                notizia(s,'Conclusa la commessa '+prodotti[b.p].nome+' per '+b.cliente+'.',c.id);
            }
            if (penale) addebitoObbligatorio(c,'penali',penale,'Consegna incompleta · '+b.cliente);
        }
        s.contratti = s.contratti.filter(b => b.residui || s.mese-b.fine <= 18);
    }

    function scegliRisorsa(s,p,luogo) {
        return DI.connessi(s,luogo).find(i => s.riserve[i][p] > 0);
    }

    function capitaleIniziale(c,q) {
        avviaCassa(c,[['cassa',q],['capitale',-q]]);
    }

    function mettiMerce(s,c,luogo,p,q) {
        const costo = round(prodotti[p].prezzo*q*.56);
        if (costo > cassa(c)) return;
        aggiungi(c,luogo,p,[creaLotto(s,c,luogo,p,q,costo,DI.qualitàImportata(s,luogo,p,'standard'))]);
        registra(c,'Inventario iniziale',[['scorte',costo],['cassa',-costo]]);
    }

    function avviaRivali(s) {
        const invitate = s.scenario ? s.scenario.rivali.map(r => imprese.find(i => i.id === r.id)) : imprese;
        for (const imp of invitate) {
            const c = creaSocieta(imp.id,imp.nome,imp.settore,imp.hq,'rivale');
            const profilo = s.scenario?.rivali.find(r => r.id === imp.id);
            if (profilo) c.strategia = profilo.strategia;
            capitaleIniziale(c,profilo ? round(imp.cassa*(1.9+profilo.aggressivita*.42)) : imp.cassa);
            s.societa[c.id] = c;
            const preferiti = imp.priorita.map(id => indice[id]);
            const linee = [...preferiti.slice(0,2),...preferiti.slice(-2)];
            for (const p of linee) {
                const bene = prodotti[p];
                const luogo = bene.risorsa ? scegliRisorsa(s,p,c.hq) : c.hq;
                if (luogo === undefined || cassa(c) < bene.cantiere*.70+18500) continue;
                const x = apriSede(s,c,'impianto',p,luogo,bene.risorsa ? 82 : 57);
                if (typeof x === 'string') continue;
                x.approvv = 'misto';
                for (const [ing,dose] of bene.input) {
                    if (scorta(c,luogo,ing) < 15) mettiMerce(s,c,luogo,ing,Math.min(dose*20,45));
                }
            }
            const vetrine = c.sedi.filter(x => x.tipo === 'impianto').map(x => x.p);
            const daVendere = vetrine.length >= 2 ? [vetrine[0],vetrine.at(-1)] : preferiti.slice(0,2);
            for (let i=0;i<daVendere.length;i++) {
                const p = daVendere[i];
                const luogo = imp.id === 'TSP' && i === 0 ? 0 : c.hq;
                const x = apriSede(s,c,'negozio',p,luogo,88);
                if (typeof x === 'string') continue;
                x.prezzo = Math.max(1,round(prodotti[p].prezzo*(.9+casuale(s)*.20)));
                x.approvv = 'misto';
                c.marchio[p] = .16+i*.06;
                mettiMerce(s,c,luogo,p,Math.min(45,Math.max(5,Math.floor(5500/prodotti[p].prezzo))));
            }
            c.righe = [];
            c.movimenti = {operativo:0,investimento:0,finanziario:0};
            c.cassaInizio = cassa(c);
            s.borsa[c.id] = DI.nuovoTitolo(c,10000);
        }
    }

    function riservaRivale(s,c){
        const costi=sum(c.sedi.map(x=>{const a=costiMensiliSede(s,x);return a.stipendi+a.fissi+a.tasseLocali;}));
        const rata=sum(c.mutui.map(x=>x.rata||0));
        return Math.ceil(Math.max(18000,(costi+rata)*DI.profiloIA(s,c).riserva+bilancio(c).scaduti)*(DI.fase(s).consumi<0?1.25:1));
    }
    function valutaEspansioneRivale(s,c,x){
        if(!x.aperta||!x.personale||x.livello>=5)return null;
        const cap=x.ultimo.cap||0;
        const unita=x.tipo==='negozio'?risultatiNegozio(x).vendute||0:x.ultimo.prodotte||0;
        const ia=DI.profiloIA(s,c);
        if(!cap||unita/cap<clamp(.84-(ia.pressione-0.5)*.08,.68,.86))return null;
        const q=quotazione(s,x.luogo,x.p);
        const preventivo=prezzoUpgrade(x);
        const futuro={...x,livello:x.livello+1,personale:x.personale+1,valore:x.valore+preventivo};
        if(!preventivo||posti(s,x.luogo)<1||cassa(c)-preventivo<riservaRivale(s,c))return null;
        const stima=x.tipo==='negozio'?DI.stimaNegozio(s,c,x):DI.stimaImpianto(s,c,x);
        const dopo=x.tipo==='negozio'?DI.stimaNegozio(s,c,futuro):DI.stimaImpianto(s,c,futuro);
        const beneficio=dopo.margine-stima.margine;
        if(beneficio<=0||preventivo/beneficio>ia.ritorno||q.domanda<=unita*1.1)return null;
        return {x,preventivo,beneficio,rientro:preventivo/beneficio};
    }
    function pressioneMercato(s,c,x){
        const q=quotazione(s,x.luogo,x.p),m=q.ultimo;
        const dati=Object.entries(m.societa||{}),tot=sum(dati.map(([,v])=>v.q||0));
        const nostra=m.societa?.[c.id]?.q||0;
        const concorrenti=dati.filter(([id,v])=>id!==c.id&&v.q>0);
        const leader=concorrenti.sort((a,b)=>b[1].q-a[1].q)[0];
        const quota=tot?nostra/tot:0,quotaLeader=tot&&leader?leader[1].q/tot:0;
        const prezzoLeader=leader?leader[1].totale/leader[1].q:0;
        return {quota,quotaLeader,leader:leader?.[0]||'',prezzoLeader,
            pressione:tot&&concorrenti.length?clamp((quotaLeader-quota)*1.4+.15,0,1):0};
    }
    function prezzoRivale(s,c,x,politica,premio=1,scarto=1){
        const ia=DI.profiloIA(s,c),d=quotazione(s,x.luogo,x.p),v=pressioneMercato(s,c,x);
        const vendute=x.ultimo.vendute||0;
        const costo=vendute&&x.ultimo.costoVenduto>0?x.ultimo.costoVenduto/vendute:prezzoGrado(d,politica.grado);
        const difesa=ia.strategia==='premium'?.35:ia.strategia==='costi'?1.1:.75;
        const riduzione=Math.min(.16,v.pressione*ia.pressione*difesa*.07);
        const riferimento=v.prezzoLeader>0?Math.min(d.prezzo,v.prezzoLeader*1.04):d.prezzo;
        const target=d.prezzo*scarto*politica.prezzo*premio*(1-riduzione);
        const competitivo=v.pressione>0?Math.min(target,riferimento*(ia.strategia==='premium'?1.17:1.02)):target;
        const inerzia=clamp(.66-ia.pressione*.20,.25,.60);
        const minimo=Math.max(1,Math.ceil(costo*(ia.strategia==='premium'?1.10:1.04)));
        // Non costringere il rivale a vendere sotto costo quando il mercato crolla.
        return clamp(round(x.prezzo*inerzia+competitivo*(1-inerzia)),minimo,Math.max(minimo,round(d.prezzo*1.38)));
    }
    function decisioniRivali(s,c) {
        const originario = imprese.findIndex(x => x.id === c.id);
        if (originario < 0 && !c.ingressoMercato && c.id===DI.CAPOGRUPPO) return;
        const i = originario<0 ? Number(c.id.slice(1)) : originario;
        const base=c.ingressoMercato?.p??c.sedi.find(x=>x.tipo==='negozio')?.p??prodotti.findIndex(p=>p.settoreId===c.settore&&p.consumo);
        const preferiti = originario<0 ? [base,...prodotti.flatMap((p,id)=>
            p.settoreId===c.settore && p.consumo && p.livello<=4 && id!==base?[id]:[]).slice(0,4)].filter(p=>prodotti[p]) :
            imprese[originario].priorita.map(id=>indice[id]);
        const piano=DI.pianoCda(s,c);
        DI.valutaAlleanza(s,c);
        DI.assistenzaHolding(s,c);
        if(s.mese%3===i%3)DI.cercaOPA(s,c);
        const strategia = ({efficienza:'costi',innovazione:'premium',filiera:'verticale',holding:'opportunita'})[piano?.tipo]||c.strategia||DI.classi[c.id];
        const aggressivita = DI.scenario(s)?.aggressivita || 1;
        const ia=DI.profiloIA(s,c);
        const patrimonio = bilancio(c).patrimonio;
        const debole = cassa(c) < 11500 || c.insoluto > 0 || bilancio(c).scaduti>0;
        const rivalita = !DI.termina(c);
        const politica = strategia === 'costi' ? {grado:'economica',prezzo:.94,ritmo:93,mesi:5}
            : strategia === 'premium' ? {grado:'scelta',prezzo:1.10,ritmo:75,mesi:7}
            : strategia === 'verticale' ? {grado:'standard',prezzo:1.00,ritmo:86,mesi:4}
            : {grado:'standard',prezzo:1.02,ritmo:82,mesi:4};
        DI.adattaSedeLocale(s,c,debole);
        for (const x of [...c.sedi]) {
            if (x.tipo === 'deposito') continue;
            const bene = prodotti[x.p];
            const d = quotazione(s,x.luogo,x.p);
            if (x.tipo === 'impianto') {
                x.ritmo = debole ? 32 : clamp(round(politica.ritmo+((s.settoriLocali?.[x.luogo+':'+bene.settoreId]?.indice??100)-100)*.45-scortaTotale(c,x.p)/bene.cap*22),25,97);
                if (bene.risorsa && !s.riserve[x.luogo][x.p]) x.aperta = false;
            } else {
                const vendute = x.ultimo.vendute || 0;
                const qualità = vendute ? (x.ultimo.qualitaPonderata || 0)/vendute : 60;
                const elasticita = DI.profilo(s,x.luogo).elasticita;
                const premio = strategia === 'premium' ? clamp(1+(qualità-65)*.004-(elasticita-2.20)*.035,.91,1.17) : 1;
                const scarto = vendute > d.domanda*.36 ? 1.035 : (s.mese > 1 && vendute < d.domanda*.12 ? .92 : .995);
                x.prezzo=prezzoRivale(s,c,x,politica,premio,scarto);
            }
            x.qualitaAcquisti = politica.grado;
            if (strategia === 'verticale' && x.tipo === 'impianto' && bene.input.length &&
                bene.input.every(([p]) => c.sedi.some(r => r.aperta && r.tipo === 'impianto' && r.p === p))) x.approvv = 'interno';
            if (x.tipo === 'impianto' && debole && !x.ultimo.prodotte && s.mese > 3) x.aperta = false;
            if (!debole && x.stato < 69 && cassa(c)-prezzoRevisione(x)>riservaRivale(s,c)) revisione(c,x);
            // Ristrutturazione solo con perdite persistenti e liquidità sotto pressione.
            if(x.aperta&&s.mese>6&&debole&&c.storico.slice(-3).length===3&&c.storico.slice(-3).every(r=>r.utile<0)){
                const r=x.tipo==='negozio'?risultatiNegozio(x):x.ultimo;
                if(!(r.vendute||r.prodotte)&&x.eta>3){
                    x.aperta=false;notizia(s,c.nome+' sospende '+prodotti[x.p].nome.toLowerCase()+' per contenere le perdite.',c.id);
                }
            }
            if (!rivalita && cassa(c) < 4500 && s.mese%3 === i%3 && x.eta > 7 && !x.aperta) cedi(c,x);
        }
        const punti = c.sedi.filter(x => x.aperta && x.tipo === 'negozio');
        const focus = punti.slice().sort((a,b) => (b.ultimo.ricavi || 0)-(a.ultimo.ricavi || 0))[0];
        if(!debole&&focus&&s.mese>1&&s.mese%Math.max(1,Math.round(3/aggressivita))===i%Math.max(1,Math.round(3/aggressivita))){
            const pressione=pressioneMercato(s,c,focus);
            const budget=Math.floor(Math.min(3500*ia.marketing,Math.max(0,cassa(c)-riservaRivale(s,c))*.07));
            if(budget>=300&&pressione.pressione>.25&&(strategia==='premium'||aggressivita>=1.4)&&
                (focus.ultimo.vendute||0)>5&&!pubblicita(c,focus.p,budget))
                notizia(s,c.nome+' lancia una campagna su '+prodotti[focus.p].nome.toLowerCase()+' per difendere la quota di mercato.',c.id);
        }
        if (strategia === 'premium' && cassa(c) > 35500 && focus && !debole && s.mese%4 === i%4 && cassa(c)-riservaRivale(s,c)>=5000) {
            const r = ricerca(s,c,focus.p);
            if (!r) notizia(s,c.nome+' avvia R&D su '+prodotti[focus.p].nome.toLowerCase()+'.',c.id);
            if (cassa(c) > 33500 && cassa(c)-725>=riservaRivale(s,c) && (focus.ultimo.vendute || 0) > 20) pubblicita(c,focus.p,725);
        }
        const inScalata=!debole&&piano?.tipo!=='risanamento'&&s.mese%Math.max(1,Math.round(3/aggressivita))===i%Math.max(1,Math.round(3/aggressivita))&&DI.cercaScalata(s,c)>0;
        if (!inScalata&&strategia === 'opportunita' && s.mese%4 === i%4) {
            const uscita = Object.entries(c.investimenti).find(([id,v]) => id !== c.id && v.q > 0 &&
                (debole || DI.azionistaControllante(s,id)!==c.id && (s.borsa[id]?.prezzo || 0)*v.q > v.costo*1.21));
            if (uscita) DI.investiRivale(s,c,uscita[0],false);
            else if (cassa(c) > 52700) {
                const candidata = Object.values(s.borsa).filter(t => t.id !== c.id && !DI.controllo(s,t.id)).map(t => ({
                    id:t.id,spazio:DI.valoreTeorico(s.societa[t.id])/(t.azioni*t.prezzo)
                })).sort((a,b) => b.spazio-a.spazio)[0];
                if (candidata?.spazio > 1.055) {
                    const q = DI.investiRivale(s,c,candidata.id,true);
                    if (q) notizia(s,c.nome+' investe in '+candidata.id+' dopo il confronto tra prezzo e valutazione.',c.id);
                }
            }
        }
        if (debole && c.mutui.length < 1 && patrimonio > 8000 && s.mese%4 === i%4) {
            const importo = Math.max(1000,Math.min(14500,DI.preventivoMutuo(s,c,'valle',1000,24,true).max));
            if (importo >= 2900) DI.contraiMutuo(s,c,'valle',importo,24,true);
        }
        const intervallo = Math.max(2,round(politica.mesi/aggressivita));
        if (s.mese < 4 || debole || piano?.tipo==='risanamento' || inScalata || s.mese%intervallo !== i%intervallo || cassa(c) < 38500/aggressivita || c.sedi.length >= ia.sedi) return;
        const quadro=DI.prospettivaIA(s,c);
        const riserva=cassa(c)-quadro.capitale;
        if(!quadro.capitale)return;
        const ampliamento=c.sedi.filter(x=>x.tipo!=='deposito').map(x=>valutaEspansioneRivale(s,c,x))
            .filter(x=>x&&x.preventivo<=quadro.capitale&&x.rientro<=quadro.orizzonte).sort((a,b)=>a.rientro-b.rientro)[0];
        if(ampliamento && !amplia(c,ampliamento.x)){
            cambiaPersonale(s,c,ampliamento.x,ampliamento.x.personale+1,ampliamento.x.salario);
            notizia(s,c.nome+' amplia '+prodotti[ampliamento.x.p].nome.toLowerCase()+' dopo aver valutato il ritorno dell’investimento.',c.id);return;
        }
        if((strategia==='opportunita'||aggressivita>=1.85&&strategia==='verticale') && DI.acquisisciSedeRivale(s,c,riserva))return;
        if ((strategia === 'verticale' || strategia === 'costi' && (!s.scenario||aggressivita>=1.4)) && cassa(c) > 57000 && focus) {
            const produzioni = c.sedi.filter(x => x.aperta && x.tipo === 'impianto');
            const bersagli = [focus.p,...produzioni.map(x => x.p)];
            const p = bersagli.flatMap(id => prodotti[id].input.map(([ing]) => ing)).find(ing => !produzioni.some(x => x.p === ing));
            if (p !== undefined) {
                const luogo = prodotti[p].risorsa ? scegliRisorsa(s,p,focus.luogo) : focus.luogo;
                if (luogo !== undefined && !preventivoSede(s,c,'impianto',p,luogo).errore && cassa(c)-preventivoSede(s,c,'impianto',p,luogo).totale>=riserva) {
                    const x = apriSede(s,c,'impianto',p,luogo,88);
                    if (typeof x !== 'string') {
                        x.approvv = 'misto';
                        notizia(s,c.nome+' integra '+prodotti[p].nome.toLowerCase()+' per ridurre acquisti e noli.',c.id);
                        return;
                    }
                }
            }
        }
        const candidati = [];
        for (const p of preferiti) for (const luogo of DI.connessi(s,c.hq).slice(0,10)) {
            if (punti.some(x => x.luogo === luogo && x.p === p)) continue;
            const preventivo=preventivoSede(s,c,'negozio',p,luogo);
            if(preventivo.errore||cassa(c)-preventivo.totale<riserva)continue;
            const q = quotazione(s,luogo,p);
            const vendite = sum(Object.values(q.ultimo.societa || {}).map(v => v.q))+(q.ultimo.esterno || 0);
            const margine = Math.max(1,q.prezzo-prezzoGrado(q,politica.grado));
            const volume = Math.max(q.domanda*.12,q.domanda-vendite);
            const contendibile=Math.max(0,vendite-(q.ultimo.societa?.[c.id]?.q||0)-(q.ultimo.esterno||0))*.12*ia.pressione;
            const locale = DI.profilo(s,luogo);
            const costi=preventivo.costi;
            const attese=Math.min(prodotti[p].cap,Math.floor(volume*.65+contendibile));
            const contributo=attese*margine-costi;
            const rientro=contributo>0?preventivo.totale/contributo:Infinity;
            if (rientro>quadro.orizzonte) continue;
            const score = (volume+contendibile)*(margine/q.prezzo)*(p===piano?.p?1.18:1)*(strategia === 'premium' ? locale.potere**1.8 : 1)
                - DI.distanza(s,c.hq,luogo)*(strategia === 'opportunita' ? .10 : .28) +
                Math.min(8,(quadro.orizzonte-rientro)*.20);
            candidati.push({p,luogo,q,score,rientro});
        }
        candidati.sort((a,b) => b.score-a.score);
        const offerta = candidati[0];
        if (!offerta || offerta.score < 12/aggressivita) return;
        const x = apriSede(s,c,'negozio',offerta.p,offerta.luogo,86);
        if (typeof x !== 'string') {
            x.approvv = 'misto';
            x.qualitaAcquisti = politica.grado;
            x.prezzo = round(offerta.q.prezzo*politica.prezzo);
            DI.registraSceltaLocale(s,c,'apre',offerta.luogo,offerta.p);
            notizia(s,c.nome+' apre a '+citta[offerta.luogo].nome+' per servire la domanda di '+prodotti[offerta.p].nome.toLowerCase()+
                ' con un rientro stimato in '+Math.max(1,round(offerta.rientro))+' mesi.',c.id);
        }
    }

    function venditeEccedenze(s) {
        for (const c of Object.values(s.societa)) {
            const gestita = DI.controllo(s,c.id);
            for (const x of c.sedi) {
                if (!x.aperta || x.tipo !== 'impianto') continue;
                if (gestita && !x.exportAuto) continue;
                const sicura = gestita ? x.riservaScorta : c.sedi.some(z => z.aperta && z.tipo === 'negozio' && z.p === x.p) ? 110 : 24;
                const stock = DI.scortaSede(c,x,x.p);
                const q = Math.min(Math.floor(Math.max(0,stock-sicura)*(gestita ? x.exportAuto/100 : 1)),quotazione(s,x.luogo,x.p).ritiro);
                if (q) esporta(s,c,x.luogo,x.p,q,DI.idInventario(x));
            }
        }
    }


    function nuovoMese(s) {
        DI.prossimoScenario(s);
        s.mese++;
        s.giorno = 1;
        s.aperto = false;
        s.bandi = s.bandi.filter(b => b.scade >= s.mese);
        bandi(s,s.bandi.length < 4 ? 7 : 3);
    }

    function obiettivi(s) {
        const amministrate = DI.controllate(s);
        const parent = s.societa[DI.CAPOGRUPPO];
        const ultimeVendite = amministrate.flatMap(c => Object.entries(c.storico.at(-1)?.volumi || {}))
            .filter(([,q]) => q.vendute > 0).map(([p]) => prodotti[p]);
        const impianti = amministrate.flatMap(c => c.sedi.filter(x => x.tipo === 'impianto' && x.aperta));
        const esiti = [
            ['utile','Mese in utile','Chiudi un mese con un utile economico in una società del gruppo.',amministrate.some(c => c.storico.at(-1)?.utile > 0)],
            ['filiera','Distretto integrato','Produci almeno tre beni diversi nel corso di un mese.',new Set(impianti.filter(x => x.ultimo.prodotte).map(x => x.p)).size >= 3],
            ['regionale','Rete regionale','Apri punti vendita in tre comuni e due regioni.',new Set(amministrate.flatMap(c => c.sedi.filter(x => x.aperta && x.tipo === 'negozio').map(x => x.luogo))).size >= 3 &&
                new Set(amministrate.flatMap(c => c.sedi.filter(x => x.aperta && x.tipo === 'negozio').map(x => citta[x.luogo].zona))).size >= 2],
            ['gruppo','Seconda società','Costituisci o acquisisci una società controllata.',amministrate.length >= 2],
            ['industria','Industria avanzata','Vendi un prodotto al quinto stadio di lavorazione o superiore.',ultimeVendite.some(p => p.livello >= 5)],
            ['capitale','Patrimonio industriale','Porta la capogruppo a 400.000 € di patrimonio netto.',!s.fondazioneInAttesa && bilancio(parent).patrimonio >= 400000],
            ['borsa','Borsa industriale','Controlla un’impresa quotata acquistando la maggioranza o collocando azioni.',amministrate.some(c => s.borsa[c.id])]
        ];
        return esiti.map(([id,titolo,testo,fatto]) => ({id,titolo,testo,fatto:!!s.traguardi[id] || fatto}));
    }


    function apriMese(s,aziende) {
        for (const c of aziende) {
            scadenze(c,s.mese);
            DI.maturazioni(s,c);
            DI.progressoRicerca(s,c);
            DI.revisioneCda(s,c);
            if (!DI.controllo(s,c.id)) {decisioniRivali(s,c);DI.sviluppoRivale(s,c);}
            for (const x of c.sedi) {
                x.ultimo={};
                if (x.assortimento) x.assortimento=x.assortimento.filter(v=>!v.rimossa).map(v=>({...v,ultimo:{}}));
            }
        }
        s.aperto = true;
    }

    function terminaMese(s,aziende) {
        venditeEccedenze(s);
        consuntivoMercati(s);
        DI.chiudiSettori(s);
        const parent = s.societa[DI.CAPOGRUPPO];
        for (const c of aziende) {
            costiStruttura(s,c);
            chiudiContrattiAcquisto(s,c);
            DI.servizioMutui(s,c);
            if (DI.servizioFido) DI.servizioFido(s,c);
            const stoccaggio = sum(Object.values(c.magazzini).map(DI.quantitaLotti));
            addebitoObbligatorio(c,'gestione',round(stoccaggio*.17),'Oneri di magazzino');
            const referenze=[...c.sedi,...c.sediCedute].flatMap(x=>articoliNegozio(x,true));
            const consumi=new Set(referenze.map(x=>x.p));
            for (const p of consumi) {
                const punti=referenze.filter(x=>x.p===p).map(x=>x.ultimo);
                const indicatori = {
                    q:sum(punti.map(x => x.vendute || 0)),qualità:sum(punti.map(x => x.qualitaPonderata || 0)),
                    ricavi:sum(punti.map(x => x.ricavi || 0)),riferimento:sum(punti.map(x => x.riferimento || 0))
                };
                const esito = DI.aggiornaMarchio(c,p,indicatori);
                if (esito.erosione >= .024 && DI.controllo(s,c.id)) {
                    notizia(s,`Marchio ${prodotti[p].nome} in calo per qualità ${round(esito.qualita)}/100 e prezzo elevato.`,c.id);
                }
            }
            c.campagne = {};
            if (c !== parent) DI.pagaDividendi(s,c);
        }
        if (!(s.mese%12)) DI.rivalutaTerreni(s);
        DI.servizioPrestitiIA(s);
        for (const c of aziende) {
            const controllo = DI.controllo(s,c.id);
            const volumi=dettagliVolumi(c);
            const centri = DI.chiudiAnalitica(s,c);
            const report = chiusuraContabile(c,s.mese,volumi,controllo,controllo ? centri : undefined);
            c.chiusureInDifficolta = report.scaduti || c.insoluto ? c.chiusureInDifficolta+1 : 0;
        }
        for (const x of obiettivi(s)) {
            if (x.fatto && !s.traguardi[x.id]) {
                s.traguardi[x.id] = s.mese;
                notizia(s,'Traguardo raggiunto · '+x.titolo,DI.CAPOGRUPPO);
            }
        }
        DI.aggiornaObiettivoScenario(s);
        if (!(s.mese%12)) {
            if (!s.fondazioneInAttesa) DI.registraAnno(s);
            DI.frontieraAnnua(s);
            notizia(s,(s.fondazioneInAttesa ? '' : 'Bilancio annuale di gruppo disponibile. ')+'La frontiera tecnologica è avanzata.');
        }
        DI.aggiornaBorsa(s);
        s.ultimiFlussi = Object.values(s.flussi).sort((a,b) => b.q-a.q).slice(0,320);
        s.flussi = {};
        rinnovaRiserve(s);
        nuovoMese(s);
        DI.aggiornaSocietaVive(s);
        for (const c of Object.values(s.societa)) DI.arrivi(s,c);
        s.novita = s.novita.slice(0,60);
        return parent.storico.at(-1);
    }

    function tickGiorno(s) {
        const aziende = DI.societaAttive(s);
        if (!s.aperto) apriMese(s,aziende);
        for (const c of aziende) {
            deperimento(s,c);
            DI.arrivi(s,c);
        }
        for(const c of aziende){eseguiDirettore(s,c);DI.eseguiDirigenti(s,c);eseguiContrattiAcquisto(s,c);eseguiForniture(s,c);}
        const linee = aziende.flatMap(c => c.sedi.filter(x => x.tipo === 'impianto' && x.aperta).map(x => ({c,x})))
            .sort((a,b) => prodotti[a.x.p].livello-prodotti[b.x.p].livello || (b.x.priorita ?? 2)-(a.x.priorita ?? 2) || a.x.p-b.x.p || a.x.id.localeCompare(b.x.id));
        pianificaMateriali(s,linee);
        for (const {c,x} of linee) lineaGiornaliera(s,c,x);
        for (const c of aziende) DI.eseguiRotteFiliera(s,c);
        eseguiCommesse(s);
        mercatiGiornalieri(s,aziende);
        for (const c of aziende) maturaCostiStruttura(s,c);
        s.carichi = {};
        if (s.giorno === 30) return terminaMese(s,aziende);
        s.giorno++;
        for (const c of aziende) DI.arrivi(s,c);
        return null;
    }

    function passaGiorni(s,giorni) {
        if (!Number.isSafeInteger(giorni) || giorni < 1 || giorni > 366) throw Error('Avanzamento non valido');
        let report = null;
        for (let i=0;i<giorni;i++) report = tickGiorno(s) || report;
        return report;
    }

    function chiudiMese(s) {
        return passaGiorni(s,31-s.giorno);
    }

    function aggiornaStato(s,legacy = false) {
        s.versione = VERSIONE;
        s.giorno ??= 1;
        s.aperto ??= false;
        s.carichi ??= {};
        s.frontiera ??= prodotti.map(() => 0);
        s.annuali ??= [];
        s.intragruppo ??= {};
        s.dividendiGruppo ??= {};
        s.archivioSocieta ??= {};
        s.mondo ??= null;
        s.scenario ??= null;
        DI.baseTerritorio(s);
        DI.inizializzaVita(s);
        for (const c of Object.values(s.societa)) {
            c.progetti ??= {};
            c.sediCedute ??= [];
            c.transito ??= [];
            c.analitica ??= {};
            c.investimenti ??= {};
            c.fido ??= null;
            for (const x of c.sedi) {
                x.qualitaAcquisti ??= 'standard';
                x.turni ??= 1;
                x.terreno ??= 0;
            }
            if (legacy) DI.normalizzaLotti(s,c,true);
        }
        for (const m of Object.values(s.mercati)) m.spot ??= 1;
        for (const t of Object.values(s.borsa)) t.proprie ??= 0;
        return s;
    }

    function nuovaPartita(difficolta = 'standard',seme = Math.floor(Math.random()*4294967295)) {
        const config = typeof difficolta === 'object' ? DI.convalidaScenario(difficolta) : null;
        const mondo = config ? DI.generaMondo(config.seme) : null;
        if (config) seme = DI.hash('simulazione:'+config.seme);
        const fonti = mondo?.comuni || citta;
        const s = {
            versione:VERSIONE,mese:1,seme:seme >>> 0,sequenza:1,difficolta:config?'scenario':difficolta,mondo,
            societa:{},private:{},portafoglio:{},borsa:{},ordini:[],bandi:[],contratti:[],
            pop:fonti.map(i => i.abitanti),riserve:fonti.map(i => ({...i.risorse})),mercati:{},
            macro:{evento:0,tasso:.034,energia:1,fiducia:1,prezzi:1,inflazione:.023,storia:[]},
            flussi:{},ultimiFlussi:[],traguardi:{},novita:[]
        };
        if (config) {
            s.scenario = {config,rivali:DI.preparaRivali(s,config),esito:null};
            if (config.profilo === 'senza-azienda') s.fondazioneInAttesa = true;
            Object.assign(s.macro,{inflazione:config.inflazione,tasso:.019+config.inflazione*.6,salario:config.salari});
            s.frontiera = prodotti.map(p => config.tecnologia*(p.livello>4 ? 3 : 1));
        }
        aggiornaStato(s);
        // Il capitale personale usa il conto di apertura della futura prima società.
        const nome = s.fondazioneInAttesa ? 'Capitale personale' : 'Distretto Industriale';
        const parent = creaSocieta(DI.CAPOGRUPPO,nome,'agro',0,'capogruppo');
        const capitale = config ? DI.capitali[config.profilo].cassa : {standard:70000,difficile:44500,sandbox:250000}[difficolta] || 70000;
        s.societa[parent.id] = parent;
        capitaleIniziale(parent,capitale);
        if (config) {
            if (config.tecnologia) {
                for (const p of prodotti.keys()) if (prodotti[p].livello <= 2) parent.ricerca[p] = config.tecnologia;
            }
            if (config.profilo==='startup') {
                apriSede(s,parent,'negozio',indice.pane,0,92);
                mettiMerce(s,parent,0,indice.pane,85);
            } else if(config.profilo==='agricolo'||config.profilo==='industriale') {
                const agricolo=config.profilo==='agricolo',p=agricolo?indice.grano:indice.pane;
                const luogo=DI.connessi(s,parent.hq).find(i=>!preventivoSede(s,parent,'impianto',p,i).errore);
                if(luogo!==undefined){
                    const sede=apriSede(s,parent,'impianto',p,luogo,75);
                    if(sede?.id && !agricolo)mettiMerce(s,parent,luogo,indice.farina,85);
                }
            }
        } else {
            const campo = apriSede(s,parent,'impianto',indice.grano,0,79);
            campo.exportAuto = 100;
            campo.riservaScorta = 85;
            apriSede(s,parent,'negozio',indice.grano,0,92);
            mettiMerce(s,parent,0,indice.grano,66);
            mettiMerce(s,parent,0,indice.farina,30);
        }
        parent.righe = [];
        parent.movimenti = {operativo:0,investimento:0,finanziario:0};
        parent.cassaInizio = cassa(parent);
        avviaRivali(s);
        s.bandi.push({id:nuovaVoce(s,'bando'),p:indice.grano,luogo:0,q:70,prezzo:11,mesi:3,scade:3,ritardo:1,cliente:'Centrale acquisti regionale'});
        bandi(s,8);
        return s;
    }

    function migra(legacy) {
        if (legacy.versione === VERSIONE) return legacy;
        if ([3,4].includes(legacy.versione)) {
            const precedente = legacy.versione;
            legacy.mondo = DI.attivaLottiStorici();
            return aggiornaStato(legacy,precedente === 3);
        }
        if (![1,2].includes(legacy.versione) || !Array.isArray(legacy.sedi) || !Number.isFinite(legacy.liquidita) ||
            !Number.isSafeInteger(legacy.mese) || legacy.mese < 1 || legacy.mese > 9999 || legacy.sedi.length > 100) throw Error('Formato di partita non valido');
        const s = nuovaPartita('standard',legacy.seme || 7);
        s.mese = legacy.mese;
        s.bandi = [];
        bandi(s,8);
        const parent = creaSocieta(DI.CAPOGRUPPO,'Distretto Industriale','agro',0,'capogruppo');
        s.societa[parent.id] = parent;
        const leggiNumero = (v,max = 1e8) => Number.isFinite(v) ? clamp(round(v),0,max) : 0;
        const liquidita = leggiNumero(legacy.liquidita);
        const arretrati = leggiNumero(-legacy.liquidita);
        const debito = leggiNumero(legacy.debito);
        (legacy.ricerca || []).slice(0,15).forEach((q,p) => { parent.ricerca[p] = leggiNumero(q,5); });
        for (const x of legacy.sedi) {
            if (!Number.isInteger(x.prodotto) || x.prodotto < 0 || x.prodotto > 14 || !Number.isInteger(x.luogo) ||
                x.luogo < 0 || x.luogo > 8 || !['impianto','negozio'].includes(x.tipo)) continue;
            const n = struttura(s,x.tipo,x.prodotto,x.luogo);
            n.livello = Math.max(1,leggiNumero(x.livello,5));
            n.aperta = x.attivo !== false;
            n.prezzo = Math.max(1,leggiNumero(x.prezzo,prodotti[n.p].prezzo*3));
            n.personale = x.addetti === undefined ? organico(n) : leggiNumero(x.addetti,organico(n)+3);
            n.salario = leggiNumero(x.paga,160) || 100;
            n.morale = leggiNumero(x.morale,100) || 76;
            n.formazione = leggiNumero(x.formazione,5);
            n.ritmo = leggiNumero(x.ritmo,100) || 100;
            n.valore = costoSede(n.tipo,n.p,n.luogo);
            for (let livello=1;livello<n.livello;livello++) n.valore += prezzoUpgrade({...n,livello});
            parent.sedi.push(n);
        }
        const scorte = legacy.versione === 1 ? [legacy.giacenza] : legacy.depositi;
        let inventario = 0;
        (scorte || []).slice(0,9).forEach((d,luogo) => (d || []).slice(0,15).forEach((n,p) => {
            const q = leggiNumero(n,100000);
            if (!q) return;
            const costo = round(q*prodotti[p].prezzo*.55);
            inventario += costo;
            aggiungi(parent,luogo,p,[creaLotto(s,parent,luogo,p,q,costo,62)]);
        }));
        (legacy.riserve || []).slice(0,9).forEach((r,i) => {
            for (const [p,q] of Object.entries(r)) if (s.riserve[i][p] !== undefined) s.riserve[i][p] = leggiNumero(q,s.riserve[i][p]);
        });
        (legacy.popolazione || []).slice(0,9).forEach((n,i) => { s.pop[i] = leggiNumero(n,1e6) || s.pop[i]; });
        const cespiti = sum(parent.sedi.map(n => n.valore));
        avviaCassa(parent,[['cassa',liquidita],['scorte',inventario],['impianti',cespiti],['arretrati',-arretrati],
            ['prestiti',-debito],['capitale',debito+arretrati-liquidita-inventario-cespiti]]);
        if (debito) {
            parent.mutui.push({id:nuovaVoce(s,'mutuo'),bancaId:'valle',iniziale:debito,residuo:debito,mesi:36,
                rata:DI.rataFrancese(debito,.11,36),tasso:.11,spread:.07,variabile:false,pregresso:0});
        }
        parent.archivioV2 = (legacy.storico || []).slice(-24).filter(x => Number.isInteger(x.mese) && Number.isFinite(x.utile))
            .map(x => ({mese:x.mese,utile:round(x.utile),ricavi:leggiNumero(x.ricavi),patrimonio:round(x.patrimonio || 0)}));
        notizia(s,'Salvataggio precedente importato.'+(debito ? ' Il debito residuo prosegue come finanziamento a 36 mesi.' : ''));
        return s;
    }

    Object.assign(DI,{pressioneMercato,prezzoRivale,economiaScala,costoLavorazione,riservaRivale,valutaEspansioneRivale,decisioniRivali,registraMarchio,licenzePossibili,configuraLicenza,licenzaSede,pagaRoyalty,preventivoContrattoAcquisto,contrattoAcquisto,eseguiContrattiAcquisto,chiudiContrattiAcquisto,configuraDirettore,eseguiDirettore,configuraFornitura,eseguiForniture,VERSIONE,TIPI,casuale,notizia,costoSede,organico,stipendio,capacita,posti,puoAprire,preventivoSede,costiMensiliSede,apriSede,ricavoCessione,prezzoUpgrade,amplia,
        prezzoRevisione,revisione,cedi,costoFormazione,forma,cambiaPersonale,costoRicerca,ricerca,pubblicita,scorta,valoreScorta,scortaTotale,
        spazio,spazioTotale,pesoStoccato,rilevaCosti,postiNegozio,articoliNegozio,vistaReferenza,risultatiNegozio,fabbisognoLinea,nolo,trasferisci,quotazione,importoCredito,importa,esporta,offerteDomestiche,compraDomestico,
        firma,rinuncia,termina,obiettivi,chiudiMese,passaGiorni,tickGiorno,prezzoGrado,nuovaPartita,migra});
})();
