'use strict';

globalThis.UI = (() => {
    const D = DI;
    const nav = document.querySelector('#nav');
    const subnav = document.querySelector('#subnav');
    const headerKpi = document.querySelector('#header-kpi');
    const alertCount = document.querySelector('#alert-count');
    const main = document.querySelector('#main');
    const choices = document.querySelector('#choices');
    const notify = document.querySelector('#toast');
    const select = document.querySelector('#company');
    const meseElement = document.querySelector('#date');
    let avanzamento = false;
    const inputBackup = document.querySelector('#backup-input');
    let s = null;
    let datiVista = null;
    let azienda = D.CAPOGRUPPO;
    let pagina = 'home';
    let partitaSalvata = false;
    let timer;
    let autoOK = true;
    let velocita = 0;
    const ultimeViste = {};
    const pannelloAttivo = new Map();
    const vistePrimaFondazione = new Set(['home','mappa','partita','guida']);
    const gruppi = [
        {id:'impresa',nome:'Impresa',icona:'M3 21h18M5 21V5h14v16M9 9h2m2 0h2m-6 4h2m2 0h2m-4 4v4',voci:[['impresa','Direzione'],['gruppo','Società']]},
        {id:'territorio',nome:'Territorio',icona:'m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15M15 6v15',voci:[['mappa','Territorio']]},
        {id:'operazioni',nome:'Operazioni',icona:'M3 19V9l6 3V8l6 4V5h4v14z M7 16h2m3 0h2m3 0h2',voci:[['produzione','Produzione'],['sedi','Sedi'],['filiere','Filiere'],['logistica','Logistica'],['mercato','Mercati'],['commesse','Commesse']]},
        {id:'finanza',nome:'Finanza',icona:'M3 20h18M6 16v-5m6 5V5m6 11V8',voci:[['bilancio','Conto economico'],['patrimonio','Patrimonio e cassa'],['banche','Credito e borsa']]},
        {id:'analitica',nome:'Analitica',icona:'M3 20h18M4 15l5-6 4 4 7-8',voci:[['analitica','Confronto'],['quadro','Riepilogo']]},
        {id:'partita',nome:'Partita',icona:'M5 3h12l3 3v15H4V3zM8 3v6h8V3M8 21v-6h8v6',voci:[['partita','Partita'],['guida','Guida']]}
    ];
    const gruppoPagina = id => id === 'borsa' ? gruppi.find(g=>g.id==='finanza') : gruppi.find(g => g.voci.some(([v]) => v === id)) || gruppi[0];
    const mesi = ['Gen','Feb','Mar','Apr','Mag','Giu','Lug','Ago','Set','Ott','Nov','Dic'];
    const euro = new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR',maximumFractionDigits:0});
    const numeri = new Intl.NumberFormat('it-IT',{maximumFractionDigits:0});
    const decimi = new Intl.NumberFormat('it-IT',{maximumFractionDigits:2});
    const money = v => euro.format(v || 0);
    const compatto = new Intl.NumberFormat('it-IT',{notation:'compact',maximumFractionDigits:1});
    const breve = v => compatto.format(v || 0)+' €';
    const num = v => numeri.format(v || 0);
    const pct = (v,cifre = 1) => new Intl.NumberFormat('it-IT',{style:'percent',maximumFractionDigits:cifre}).format(v || 0);
    const date = m => mesi[(m-1)%12] + ' · Anno ' + (Math.floor((m-1)/12)+1);
    const dataGiorno = g => ((g-1)%30+1)+' '+date(D.meseDi(g));
    const plural = (n,a,b) => n === 1 ? a : b;
    const escape = value => String(value ?? '').replace(/[&<>"']/g,x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
    const status = v => v > 0 ? 'up' : v < 0 ? 'down' : '';
    const valore = (v,fmt = money) => `<b class="${status(v)}">${fmt(v)}</b>`;
    const btn = (text,action,id = '',css = '',disabled = false) =>
        `<button type="button" class="${css}" data-action="${escape(action)}" data-id="${escape(id)}"${disabled ? ' disabled' : ''}>${escape(text)}</button>`;
    const pill = (text,css = '') => `<span class="pill ${css}">${escape(text)}</span>`;
    const heading = (sottotitolo,titolo,descrizione,azioni = '') => `<div class="page-head">
        <div>${sottotitolo ? `<div class="eyebrow">${escape(sottotitolo)}</div>` : ''}<h2>${escape(titolo)}</h2>
        ${descrizione ? `<p>${escape(descrizione)}</p>` : ''}</div>${azioni ? `<div class="row page-actions">${azioni}</div>` : ''}
    </div>`;
    const stat = (label,value,detail = '',css = '') => `<div class="stat ${css}"><small>${escape(label)}</small><b>${value}</b>
        ${detail ? `<small>${escape(detail)}</small>` : ''}</div>`;
    const card = (titolo,contenuto,css = '') => `<section class="card ${css}">${titolo ? `<h3>${escape(titolo)}</h3>` : ''}${contenuto}</section>`;
    const no = s => `<p class="muted empty">${escape(s)}</p>`;
    const option = (val,label,selezionato) => `<option value="${escape(val)}"${String(val) === String(selezionato) ? ' selected' : ''}>${escape(label)}</option>`;
    const luoghi = (sel,filter = () => true) => D.regioni.map((nome,zona) => {
        const voci = D.citta.flatMap((x,i) => x.zona === zona && filter(x,i) ? [option(i,x.nome+' · '+x.tipo,sel)] : []);
        return voci.length ? `<optgroup label="${escape(nome)}">${voci.join('')}</optgroup>` : '';
    }).join('');
    const prodotti = (sel,filter = () => true) => Object.entries(D.settori).map(([id,settore]) => {
        const gruppo = D.prodotti.map((x,i) => ({x,i})).filter(({x,i}) => x.settoreId === id && filter(x,i)).sort((a,b) => a.x.nome.localeCompare(b.x.nome));
        return gruppo.length ? `<optgroup label="${escape(settore)}">${gruppo.map(({x,i}) => option(i,x.nome,sel)).join('')}</optgroup>` : '';
    }).join('');
    const settori = (sel,tutti = false) => (tutti ? option('', 'Tutti i settori',sel) : '')+Object.entries(D.settori).map(([id,nome]) => option(id,nome,sel)).join('');
    const table = (testate,rows,css = '') => `<div class="table-scroll"><table class="${css}"><thead><tr>${testate.map(t => `<th scope="col">${escape(t)}</th>`).join('')}
        </tr></thead><tbody>${rows.map(row => `<tr>${row.map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    const inputNum = (nome,val,min,max,required = true) => `<input type="number" name="${nome}" min="${min}" ${max === undefined ? '' : `max="${max}"`}
        value="${val}" inputmode="numeric" ${required ? 'required' : ''}>`;
    const selectName = (name,options) => `<select name="${name}">${options}</select>`;
    const label = (testo,elemento) => `<label>${escape(testo)}${elemento}</label>`;
    const send = (testo,disabled = false) => `<button type="submit" class="primary"${disabled ? ' disabled' : ''}>${escape(testo)}</button>`;
    const account = (c,k) => D.saldo(c,k);
    const views = {};
    const actions = {};
    const forms = {};
    const changes = {};
    const filters = {
        zona:0,luogo:0,prodotto:0,settore:'',ricerca:'',reparto:'tutte',book:'TSP',banca:'valle',giornale:0,
        bando:'aperti',mercato:'dettaglio',azioni:'trading',quantita:25,finanza:'credito'
    };
    const own = () => datiVista.societa[azienda];
    const parent = () => datiVista.societa[D.CAPOGRUPPO];
    const last = c => c.storico.at(-1);
    const piattaforma = () => window.DistrettoAndroid;
    const capBackup = 12 * 1024 * 1024;
    const storeKey = slot => 'distretto-industriale-3-' + slot;

    function toast(t,errore = false) {
        window.clearTimeout(timer);
        const dialogo = choices.open ? choices : null;
        const feedback = dialogo?.querySelector('.dialog-feedback');
        if (feedback) {
            notify.textContent = '';
            feedback.textContent = t;
            feedback.classList.toggle('down',errore);
            timer = window.setTimeout(() => { feedback.textContent = ''; },4300);
            return;
        }
        notify.textContent = t;
        notify.classList.toggle('error',errore);
        timer = window.setTimeout(() => { notify.textContent = ''; },4300);
    }

    function spark(valori,etichetta,formato = num) {
        const punti = valori.filter(Number.isFinite);
        if (punti.length < 2) return no('La serie si forma dopo due rilevazioni.');
        const min = Math.min(...punti);
        const max = Math.max(...punti);
        const scala = Math.max(1,max-min);
        const coord = punti.map((v,i) => [3+194*i/(punti.length-1),51-(v-min)/scala*43]);
        const path = coord.map(([x,y]) => x.toFixed(2)+','+y.toFixed(2)).join(' ');
        const descrizione = `${etichetta}. Minimo ${formato(min)}, massimo ${formato(max)}, ultimo valore ${formato(punti.at(-1))}.`;
        return `<figure class="spark"><svg viewBox="0 0 200 56" role="img" aria-label="${escape(descrizione)}">
            <path d="M3 51h194" class="baseline"/>
            <polygon points="3,53 ${path} 197,53" class="spark-area"/>
            <polyline points="${path}" fill="none" class="spark-line"/>
        </svg><figcaption>${escape(etichetta)} <b>${formato(punti.at(-1))}</b></figcaption></figure>`;
    }

    function apri(titolo,contenuto,stile = '') {
        impostaVelocita(0);
        choices.classList.toggle('bottom-sheet',stile === 'cassetto');
        choices.innerHTML = `<div class="dialog-title"><h2 id="choices-title">${escape(titolo)}</h2><form method="dialog">
            <button type="submit" class="close" aria-label="Chiudi">×</button></form></div>
            <p class="dialog-feedback" role="status"></p>${contenuto}`;
        if (!choices.open) choices.showModal();
        choices.scrollTop = 0;
    }

    function chiudi() {
        if (choices.open) choices.close();
    }

    function indietro() {
        if (choices.open) choices.close();
        else if (pagina === 'impresa' || pagina === 'partita' || pagina === 'guida') go('home');
        else if (pagina !== 'home') go('impresa');
        else return false;
        return true;
    }

    function conferma(azione,descrizione,esegui,testo = 'Conferma') {
        actions.conferma = () => {
            choices.close();
            Promise.resolve().then(esegui).catch(erroreGenerico);
        };
        apri(azione,`<p>${escape(descrizione)}</p><div class="row dialog-actions">${btn('Annulla','close')}${btn(testo,'conferma','','primary')}</div>`);
    }

    function leggiKey(slot) {
        return piattaforma()?.leggiSalvataggio(slot) || localStorage.getItem(storeKey(slot));
    }

    function scriviKey(slot,obj) {
        const testo = JSON.stringify(obj);
        if (testo.length > capBackup) return false;
        if (piattaforma()) return piattaforma().scriviSalvataggio(slot,testo);
        localStorage.setItem(storeKey(slot),testo);
        return true;
    }

    const valida = D.validaSalvataggio;

    function impostazioneTesto() {
        try { return localStorage.getItem('distretto-testo-ampio') === '1'; }
        catch { return false; }
    }

    function leggiSlot(slot) {
        try {
            const raw = leggiKey(slot);
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    }

    function persist() {
        try {
            autoOK = scriviKey('auto',{partita:s,azienda,creato:Date.now()});
        } catch {
            autoOK = false;
        }
        if (autoOK) partitaSalvata = true;
        if (!autoOK) toast('Salvataggio automatico non riuscito. Esporta una copia dal menu.',true);
    }

    function cambiaPartita(stato,id = D.CAPOGRUPPO) {
        s = stato;
        datiVista = D.snapshot(s);
        azienda = Object.hasOwn(s.societa,id) && D.controllo(s,id) ? id : D.CAPOGRUPPO;
        filters.luogo = 0;
        filters.zona = 0;
        if (D.scenario(s)?.profilo === 'senza-azienda' && !s.fondazioneInAttesa) centraPrimaSede();
        filters.prodotto = D.scenario(s)?.profilo === 'startup' ? D.indice.pane : D.indice.grano;
        filters.book = 'TSP';
        pannelloAttivo.clear();
        for (const k of ['lineePerSocieta','filierePerSocieta','societaViste','sedeScheda','mercatoScheda']) delete filters[k];
        impostaVelocita(0);
        chiudi();
        persist();
        go('impresa',true);
    }

    function importaBackup(raw) {
        try {
            if (raw.length > capBackup) throw Error('Il file supera il limite di 12 MB.');
            const data = JSON.parse(raw);
            const inArrivo = valida(data.partita || data.stato || data);
            if (inArrivo.versione !== D.VERSIONE) throw Error('Formato non supportato.');
            conferma('Importa salvataggio',`Caricare la partita del giorno ${inArrivo.giorno} di ${date(inArrivo.mese)}? Il salvataggio automatico attivo sarà sostituito. Gli slot manuali restano disponibili.`,() => {
                cambiaPartita(inArrivo,data.azienda);
                toast('Salvataggio importato');
            },'Importa');
        } catch (e) { toast(e.message || 'File di salvataggio non valido.',true); }
    }

    function esportaBackup() {
        const testo = JSON.stringify({formato:'Distretto Industriale',versione:D.VERSIONE,creato:Date.now(),partita:s,azienda});
        const nome = 'Distretto-Industriale-partita-' + String(s.mese).padStart(3,'0') + '.json';
        if (piattaforma()) {
            piattaforma().esporta(nome,testo);
            return;
        }
        const url = URL.createObjectURL(new Blob([testo],{type:'application/json'}));
        const link = document.createElement('a');
        link.href = url;
        link.download = nome;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url),1200);
    }

    function bottoneHome(testo,azione,id,stile,icona,disabilitato = false) {
        return `<button type="button" class="home-pulsante ${stile}" data-action="${azione}" data-id="${id}"${disabilitato?' disabled':''}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icona}"/></svg>${testo}</button>`;
    }

    views.home = () => {
        const c=own();
        const azione=bottoneHome;
        return `<section class="copertina" aria-label="Menu principale">
            <header class="targa"><span class="targa-ornamento" aria-hidden="true">❧</span>
                <h1>Distretto Industriale</h1><span class="targa-ornamento" aria-hidden="true">❧</span></header>
            <div class="home-contenuto">
                <div class="home-menu">
                    ${azione('Nuova partita','nuova','','salvia','M3 20V10l6 3V9l6 4V4h5v16ZM7 17h2m3 0h2m3 0h2')}
                    ${azione('Continua','go','impresa','azzurro','M3 6h7l3 3h8v11H3z M10 11l5 3-5 3z',!partitaSalvata)}
                    ${azione('Scenari','scenari','','terra','m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15M15 6v15')}
                    ${azione('Come si gioca','go','guida','albicocca','M3 5h7l2 2 2-2h7v14h-7l-2 2-2-2H3z M12 7v13')}
                    ${azione('Impostazioni','impostazioni','','lavanda','M4 7h16M4 17h16M8 4v6m8 4v6')}
                    ${azione('Salvataggi','go','partita','sabbia','M5 3h12l3 3v15H4V3zM8 3v6h8V3M8 21v-6h8v6')}
                </div>
                ${partitaSalvata ? `<aside class="home-ultima"><img src="arte/ufficio.webp" alt="" width="146" height="94">
                    <div><small>Ultima partita</small><h2>${escape(c.nome)}</h2>
                    <dl><div><dt>Data</dt><dd>${dataGiorno(D.oggi(s))}</dd></div>
                    <div><dt>Cassa</dt><dd>${money(D.cassa(c))}</dd></div></dl></div></aside>` : ''}
            </div>
        </section>`;
    };

    actions.impostazioni = () => apri('Impostazioni',`<form data-form="preferenze" class="gapped">
        <label class="row"><input type="checkbox" name="testo"${impostazioneTesto()?' checked':''}> Testo più grande</label>
        <div>${send('Applica')}</div></form>`);
    forms.preferenze = f => {
        const ampio=f.has('testo');
        try { localStorage.setItem('distretto-testo-ampio',ampio?'1':'0'); } catch {}
        document.documentElement.classList.toggle('testo-ampio',ampio);
        chiudi();
    };

    function contenutoPartita() {
        const dettagli = s.scenario ? D.capitali[s.scenario.config.profilo].nome : s.difficolta === 'difficile' ? 'Difficile' : s.difficolta === 'sandbox' ? 'Libera' : 'Standard';
        const slots = [1,2,3,4].map(i => {
            const slot = leggiSlot('slot' + i);
            const stato = slot?.partita;
            const descrizione = stato ? date(stato.mese)+' · '+new Date(slot.creato).toLocaleString('it-IT',{dateStyle:'short',timeStyle:'short'}) : 'Disponibile';
            return `<div class="slot"><div><strong>Slot ${i}</strong><br><small>${escape(descrizione)}</small></div><div class="row nowrap">
                ${btn('Salva','save',i)}${btn('Carica','load',i,'',!stato)}</div></div>`;
        }).join('');
        return `<div class="menu-stack"><p><b>${date(s.mese)} · ${dettagli}</b><br><small>${autoOK ? 'Salvataggio automatico attivo' : 'Salvataggio automatico non disponibile'}</small></p>
            <div class="row">${btn('Home','go','home')}${btn('Riprendi','continua-partita','','primary',!partitaSalvata)}${btn('Nuova partita','nuova')}${btn('Come si gioca','go','guida')}</div>
            ${s.scenario ? `<div class="row"><span class="seed-code">${escape(s.scenario.config.seme)}</span>${btn('Copia seed','copia-seme',s.scenario.config.seme)}</div>` : ''}
            <h3>Salvataggi manuali</h3>${slots}
            <div class="row">${btn('Esporta partita','export')}${btn('Importa partita','import')}</div></div>`;
    }
    views.partita = contenutoPartita;

    function comando(codice,dati = {},esitoTesto,finito) {
        const aggiornata = D.copia(s);
        const risultato = D.eseguiComando(aggiornata,azienda,codice,dati);
        if (risultato.errore) {
            toast(risultato.errore,true);
            return null;
        }
        s = aggiornata;
        datiVista = D.snapshot(s);
        if (!D.controllo(s,azienda)) azienda = D.CAPOGRUPPO;
        persist();
        render();
        if (finito) finito(risultato.esito);
        const messaggio = typeof esitoTesto === 'function' ? esitoTesto(risultato.esito) : esitoTesto;
        if (autoOK && messaggio) toast(messaggio);
        return risultato;
    }

    function go(id,top = true) {
        if (!views[id]) return;
        chiudi();
        pagina = id;
        if (id === 'home') impostaVelocita(0);
        if (id !== 'home') ultimeViste[gruppoPagina(id).id] = id;
        render(top);
    }

    function pannelli(nome,voci) {
        const attivo = voci.find(([id]) => id === pannelloAttivo.get(pagina)) || voci[0];
        return `<nav class="menu-pannelli" aria-label="${escape(nome)}">${voci.map(([id,titolo]) =>
            `<button type="button" data-action="pannello" data-id="${escape(id)}" aria-pressed="${id === attivo[0]}"
                aria-controls="pannello-corrente">${escape(titolo)}</button>`).join('')}</nav>
            <section id="pannello-corrente" class="pannello-corrente" aria-label="${escape(attivo[1])}">${attivo[2]()}</section>`;
    }

    function apriPannello(vista,id) {
        pannelloAttivo.set(vista,id);
        go(vista);
    }

    function societa(id) {
        if (!D.controllo(s,id) || !s.societa[id]) return toast('Per amministrare questa società serve il controllo.',true);
        azienda = id;
        filters.giornale = 0;
        persist();
        render(true);
    }

    const selettoreMappaFiliera = '.mappa-filiera[data-filiera]';
    let posizioneFiliera = 0, toccoFiliera = false, fineScorrimentoFiliera = 0;

    function vistaFondazione() {
        return `<header class="direzione-insegna"><div><small>Nuova impresa</small><h2>Senza azienda iniziale</h2></div>${btn('Home','go','home')}</header>` +
            card('La tua prima azienda',`<div class="direttore-card"><div class="arte-distretto arte-ufficio" aria-hidden="true"></div>
                <div><p>Hai <b>${money(D.cassa(own()))}</b> di capitale personale. Scegli il nome, il settore e il comune della tua prima azienda, poi decidi quali sedi aprire.</p></div></div>
                <div class="row">${btn('Fonda la prima azienda','fonda-prima-azienda','','primary')}${btn('Esplora il territorio','go','mappa')}</div>`);
    }

    function centraPrimaSede() {
        filters.luogo = parent().hq;
        filters.zona = D.citta[filters.luogo].zona;
    }

    function render(top = false) {
        if (!D.controllo(s,azienda)) azienda = D.CAPOGRUPPO;
        const c = own();
        const disponibili = D.controllate(datiVista);
        const attesaFondazione = Boolean(s.fondazioneInAttesa);
        const mostraFondazione = attesaFondazione && !vistePrimaFondazione.has(pagina);
        select.closest('.company-control').hidden = attesaFondazione;
        const firma = disponibili.map(x => x.id+'='+x.nome).join('|');
        if (select.dataset.firma !== firma) {
            select.innerHTML = disponibili.map(x => option(x.id,x.nome,azienda)).join('');
            select.dataset.firma = firma;
        }
        select.value = azienda;
        meseElement.textContent = s.giorno+'/'+((s.mese-1)%12+1)+' · A'+(Math.floor((s.mese-1)/12)+1);
        meseElement.setAttribute('aria-label','Calendario · '+dataGiorno(D.oggi(s)));
        const bilancio = D.bilancio(c);
        const variazione = bilancio.cassa-c.cassaInizio;
        const indicatori = attesaFondazione ? [['Capitale personale',bilancio.cassa]] : [
            ['Cassa',bilancio.cassa],['Flusso mese',variazione],['Patrimonio',bilancio.patrimonio]
        ];
        headerKpi.classList.toggle('kpi-personale',attesaFondazione);
        headerKpi.innerHTML = indicatori.map(([titolo,v],i) => `<div><small>${titolo}</small><strong title="${money(v)}" class="${i === 1 || v < 0 ? status(v) : ''}">${i === 1 && v > 0 ? '+' : ''}${breve(v)}</strong></div>`).join('');
        const allarmi = attesaFondazione ? 0 : D.allarmi(datiVista,c).length;
        alertCount.textContent = String(allarmi);
        alertCount.classList.toggle('critici',allarmi > 0);
        document.querySelector('#open-alerts').setAttribute('aria-label','Allarmi operativi · '+allarmi);
        document.querySelector('#partita-tools').hidden = !['impresa','produzione','partita'].includes(pagina);
        document.body.dataset.vista = pagina;
        const inGame = pagina !== 'home';
        document.querySelector('.masthead').hidden = !inGame;
        document.querySelector('.sidebar').hidden = !inGame;
        const attivo = gruppoPagina(pagina).id;
        if (nav.dataset.gruppo !== attivo) {
            nav.dataset.gruppo = attivo;
            nav.innerHTML = gruppi.map(g => `<button type="button" data-action="tab-gruppo" data-id="${g.id}"${attivo === g.id ? ' aria-current="page"' : ''}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${g.icona}"/></svg><span>${g.nome}</span></button>`).join('');
        }
        const voci = gruppoPagina(pagina).voci;
        subnav.hidden = !inGame || mostraFondazione || voci.length < 2;
        if (subnav.dataset.pagina !== pagina) {
            subnav.dataset.pagina = pagina;
            const sezione = pagina === 'borsa' ? 'banche' : pagina;
            subnav.innerHTML = voci.map(([id,nome]) => `<button type="button" data-action="go" data-id="${id}"${sezione === id ? ' aria-current="page"' : ''}>${nome}</button>`).join('');
        }
        const mappaPrima = main.querySelector(selettoreMappaFiliera);
        const posizionePrima = mappaPrima?.scrollLeft ?? 0;
        main.innerHTML = mostraFondazione ? vistaFondazione() : views[pagina]();
        const mappa = main.querySelector(selettoreMappaFiliera);
        if (mappa) {
            if (mappa.dataset.filiera === mappaPrima?.dataset.filiera) mappa.scrollLeft = posizionePrima;
            posizioneFiliera = mappa.scrollLeft;
        }
        if (renderDopo) renderDopo();
        if (top) window.scrollTo(0,0);
    }
    let renderDopo = null;
    function dopoRender(fn) { renderDopo = fn; }

    function erroreGenerico(e) {
        console.error(e);
        toast('Operazione interrotta. Puoi recuperare l’ultimo salvataggio dal menu.',true);
    }

    function avanza(mese,giorni = 1,silenzioso = false) {
        if (avanzamento) return;
        avanzamento = true;
        try {
            comando('avanza',{mese,giorni},e => !silenzioso && e.report ? 'Chiusura completata · risultato '+money(last(own()).utile) : '');
        } catch (e) {
            impostaVelocita(0);
            erroreGenerico(e);
        } finally {
            avanzamento = false;
        }
    }

    function impostaVelocita(n) {
        if (![0,1,2,4].includes(n)) return;
        velocita = n;
        for (const t of document.querySelectorAll('[data-action="velocita"]')) t.setAttribute('aria-pressed',String(Number(t.dataset.id) === n));
    }

    function allarmiOperativi() {
        const voci = D.allarmi(datiVista,own());
        apri('Allarmi operativi',voci.length ? `<div class="alarm-list">${voci.map(v => `<section class="alert-item ${v.livello}">
            ${pill(v.livello === 'critico' ? 'Critico' : 'Avviso',v.livello === 'critico' ? 'red' : 'warm')}<h3>${escape(v.titolo)}</h3>
            <p>${escape(v.nota)}</p><div>${v.sede ? btn('Apri sede','allarme-sede',v.sede) : btn('Controlla i conti','go',v.pagina)}</div></section>`).join('')}</div>` :
            no('Nessuna criticità operativa nella società selezionata.'));
    }

    function semeNuovo() {
        const n = new Uint32Array(1);
        window.crypto.getRandomValues(n);
        return 'DI-'+n[0].toString(36).toUpperCase().padStart(7,'0');
    }

    function nuovaConfigurazione(prima = false, avanzate = false) {
        const h = D.impostazioniIniziali;
        const sc = (nome,voci,sel,change) => `<select name="${nome}"${change ? ' data-change="scenario-anteprima"' : ''}>${voci.map(([v,n]) => option(v,n,sel)).join('')}</select>`;
        const valori = (nome,etichette) => sc(nome,D.valoriScenario[nome].map((v,i) => [v,etichette[i]]),h[nome],true);
        apri('Nuovo scenario',`<form class="grid-form scenario-form" data-form="scenario" data-prima="${prima}">
            ${label('Profilo di partenza',sc('profilo',Object.entries(D.capitali).map(([id,x]) => [id,x.nome+' · '+money(x.cassa)]),h.profilo,true))}
            <details class="full scenario-options"${avanzate ? ' open' : ''}><summary>Impostazioni avanzate</summary><div class="grid-form">
            ${label('Rivali',sc('rivali',Array.from({length:7},(_,i) => [i+2,String(i+2)]),h.rivali,true))}
            ${label('Strategie IA',sc('strategia',Object.entries(D.strategie),h.strategia,true))}
            ${label('Aggressività rivali',valori('aggressivita',['Rilassata','Prudente','Standard','Aggressiva','Spietata']))}
            ${label('Volatilità dei cicli',valori('volatilita',['Bassa','Standard','Alta']))}
            ${label('Inflazione iniziale',valori('inflazione',['0%','2%','5%']))}
            ${label('Costo del lavoro',valori('salari',['Ridotto','Standard','Elevato']))}
            ${label('Tecnologia iniziale',valori('tecnologia',['Pionieristica','Standard','Avanzata']))}
            ${label('Obiettivo',sc('obiettivo',Object.entries(D.obiettiviScenario).map(([id,x]) => [id,x.nome]),h.obiettivo,true))}
            ${label('Seed della mappa',`<input name="seme" type="text" maxlength="40" required value="${semeNuovo()}" spellcheck="false" autocapitalize="off">`)}
            ${btn('Altro seed','altro-seme')}</div></details>
            <div class="scenario-preview full" id="scenario-anteprima" aria-live="polite"></div>
            <div class="row">${send('Inizia partita')}</div></form>`);
        previewScenario(choices.querySelector('form[data-form="scenario"]'));
    }

    function previewScenario(form) {
        const profilo = form.elements.profilo.value;
        const obiettivo = form.elements.obiettivo.value;
        const centro = D.capitali[profilo];
        const inizio = ({startup:'Hai già un negozio e scorte di pane per fare le prime vendite.','senza-azienda':'Parti con capitale personale. Scegli quando fondare la prima azienda e dove aprire le sedi.',agricolo:'Inizi con un campo di grano: scegli come trasformare e vendere il raccolto.',industriale:'Inizi con un panificio e farina: organizza i tuoi sbocchi e fornitori.',conglomerato:'Crea società, investi in partecipazioni e finanzia la crescita.'})[profilo] || 'Cassa iniziale disponibile per i tuoi investimenti.';
        const competizione=D.competizione({scenario:{config:{aggressivita:Number(form.elements.aggressivita.value)}}});
        const target = obiettivo === 'patrimonio' ? 'Raggiungi '+money(centro.obiettivo)+' entro 15 anni.' : D.obiettiviScenario[obiettivo].nota;
        form.querySelector('#scenario-anteprima').innerHTML = `<b>${escape(centro.nome)} · ${money(centro.cassa)}</b><p>${escape(inizio)} ${escape(target)}</p><p><b>Mercato: ${escape(competizione.nome)}</b> · ${escape(competizione.nota)}</p>`;
    }

    changes['scenario-anteprima'] = (_,el) => previewScenario(el.form);
    forms['fonda-prima-azienda'] = f => comando('fondaPrimaSocieta',{
        nome:f.get('nome'),settore:f.get('settore'),hq:Number(f.get('hq'))
    },'Prima azienda fondata',() => {
        centraPrimaSede();
        go('impresa');
    });

    forms.scenario = (f,el) => {
        const config = Object.fromEntries(f);
        for (const k of ['rivali',...Object.keys(D.valoriScenario)]) config[k] = Number(config[k]);
        let prossima;
        try { prossima = D.nuovaPartita(config); } catch (e) { return toast(e.message,true); }
        const avviaPartita = () => {
            cambiaPartita(prossima);
            toast('Scenario avviato · '+prossima.scenario.config.seme);
        };
        if (el.dataset.prima === 'true') avviaPartita();
        else conferma('Avvia scenario','Sostituisci il salvataggio automatico attivo. Gli slot manuali restano disponibili.',avviaPartita,'Inizia');
    };

    Object.assign(actions,{
        go,
        pannello:id => {
            apriPannello(pagina,id);
            main.querySelector('.menu-pannelli [aria-pressed="true"]')?.focus({preventScroll:true});
        },
        'continua-partita':() => { if (partitaSalvata) go('impresa'); },
        'fonda-prima-azienda':() => {
            if (!s.fondazioneInAttesa) return;
            apri('Fonda la prima azienda',`<form class="grid-form" data-form="fonda-prima-azienda">
                <div class="full">${label('Ragione sociale','<input name="nome" minlength="3" maxlength="37" required autocomplete="off" autofocus>')}</div>
                ${label('Settore',selectName('settore',settori('agro')))}
                ${label('Comune della sede legale',selectName('hq',luoghi(filters.luogo)))}
                <p class="full">Il capitale iniziale di ${money(D.cassa(own()))} passa alla società.</p>
                <div class="row full">${send('Fonda azienda')}</div></form>`);
        },
        close:indietro,
        export:esportaBackup,
        import:() => piattaforma() ? piattaforma().scegliSalvataggio() : inputBackup.click(),
        'tab-gruppo':id => {
            const g = gruppi.find(x => x.id === id);
            if (g) go(ultimeViste[id] || g.voci[0][0]);
        },
        velocita:id => impostaVelocita(Number(id)),
        tempo:() => apri('Calendario',`<div class="row">${pill(dataGiorno(D.oggi(s)))}${btn('Avanza giorno','passo','giorno')}${btn('Chiudi mese','passo','mese','primary')}</div>`),
        passo:id => { chiudi(); avanza(id === 'mese'); },
        allarmi:allarmiOperativi,
        'allarme-sede':id => { go('sedi'); actions.sede(id); },
        nuova:() => nuovaConfigurazione(!partitaSalvata),
        scenari:() => nuovaConfigurazione(!partitaSalvata,true),
        'altro-seme':(_,el) => { el.closest('form').elements.seme.value = semeNuovo(); },
        'copia-seme':async id => {
            if (piattaforma()?.copiaTesto) piattaforma().copiaTesto(id);
            else if (navigator.clipboard?.writeText) {
                try { await navigator.clipboard.writeText(id); } catch {
                    return apri('Seed della mappa',label('Copia il seed',`<input type="text" readonly value="${escape(id)}" onclick="this.select()">`));
                }
            } else return apri('Seed della mappa',label('Copia il seed',`<input type="text" readonly value="${escape(id)}" onclick="this.select()">`));
            toast('Seed copiato');
        },
        save:id => {
            const salva = () => {
                try {
                    if (!scriviKey('slot'+id,{partita:s,creato:Date.now(),azienda})) throw Error();
                    render();
                    toast('Partita salvata nello slot '+id);
                } catch { toast('Impossibile scrivere il salvataggio.',true); }
            };
            if (leggiSlot('slot'+id)) conferma('Sovrascrivi slot','Sostituire la partita salvata nello slot '+id+'?',salva,'Salva');
            else salva();
        },
        load:id => {
            try {
                const slot = leggiSlot('slot'+id);
                const partita = valida(slot?.partita);
                conferma('Carica partita','Caricare lo slot '+id+' e sostituire la partita attiva?',() => {
                    cambiaPartita(partita,slot.azienda);
                    toast('Slot '+id+' caricato');
                },'Carica');
            } catch (e) { toast(e.message,true); }
        }
    });

    function avvia() {
        let frammenti = [];
        window.DistrettoBackup = {
            ricevi:importaBackup,
            inizia:() => { frammenti = []; },
            accumula:parte => { frammenti.push(parte); },
            termina:() => {
                const contenuto = frammenti.join('');
                frammenti = [];
                importaBackup(contenuto);
            },
            esito:(ok,testo) => toast(testo,!ok),
            indietro
        };
        const precedente = leggiSlot('auto');
        const scenarioIniziale = () => D.nuovaPartita({...D.impostazioniIniziali,seme:semeNuovo()});
        try {
            s = precedente ? valida(precedente.partita) : scenarioIniziale();
            partitaSalvata = Boolean(precedente);
            const id = precedente?.azienda;
            if (id && Object.hasOwn(s.societa,id) && D.controllo(s,id)) azienda = id;
        } catch(e) {
            s = scenarioIniziale();
            toast('Il salvataggio automatico è illeggibile. Puoi caricare uno slot o importare una copia.',true);
        }
        if (D.scenario(s)?.profilo === 'startup') filters.prodotto = D.indice.pane;
        datiVista = D.snapshot(s);
        if (D.scenario(s)?.profilo === 'senza-azienda' && !s.fondazioneInAttesa) centraPrimaSede();
        if (precedente && !s.scenario && s.versione !== precedente.partita?.versione) persist();
        select.addEventListener('change',e => societa(e.target.value));
        inputBackup.addEventListener('change',async () => {
            const file = inputBackup.files[0];
            if (!file) return;
            try { importaBackup(await file.text()); } catch { toast('Impossibile leggere il file.',true); }
            inputBackup.value = '';
        });
        document.body.addEventListener('click',e => {
            const elt = e.target.closest('[data-action]');
            if (!elt || elt.disabled) return;
            const fn = actions[elt.dataset.action];
            if (fn) {
                try { fn(elt.dataset.id,elt); } catch(ex) { erroreGenerico(ex); }
            }
        });
        document.body.addEventListener('submit',e => {
            const fn = forms[e.target.dataset.form];
            if (!fn) return;
            e.preventDefault();
            try { fn(new FormData(e.target),e.target,e.submitter); } catch(ex) { erroreGenerico(ex); }
        });
        document.body.addEventListener('change',e => {
            const fn = changes[e.target.dataset.change];
            if (fn) {
                try { fn(e.target.value,e.target); } catch(ex) { erroreGenerico(ex); }
            }
        });
        document.body.addEventListener('input',e => {
            const fn = changes[e.target.dataset.input];
            if (fn) {
                try { fn(e.target.value,e.target); } catch(ex) { erroreGenerico(ex); }
            }
        });
        main.addEventListener('touchstart',e => {
            if (e.target.closest(selettoreMappaFiliera)) toccoFiliera = true;
        },{passive:true});
        const terminaToccoFiliera = e => {
            if (!e.touches.length) toccoFiliera = false;
        };
        window.addEventListener('touchend',terminaToccoFiliera,{passive:true});
        window.addEventListener('touchcancel',terminaToccoFiliera,{passive:true});
        main.addEventListener('scroll',e => {
            if (!e.target.matches(selettoreMappaFiliera) || e.target.scrollLeft === posizioneFiliera) return;
            posizioneFiliera = e.target.scrollLeft;
            fineScorrimentoFiliera = performance.now()+180;
        },true);
        document.addEventListener('visibilitychange',() => {
            if (document.hidden) {
                toccoFiliera = false;
                impostaVelocita(0);
            }
        });
        window.setInterval(() => {
            if (velocita && !document.hidden && !choices.open && !gestoInCorso() &&
                !toccoFiliera && performance.now()>=fineScorrimentoFiliera &&
                !document.activeElement?.matches('input,select,textarea,[contenteditable]')) avanza(false,velocita,true);
        },1250);
        const masthead = document.querySelector('.masthead');
        if (window.ResizeObserver) new ResizeObserver(() =>
            document.body.style.setProperty('--mast-height',masthead.offsetHeight+'px')).observe(masthead);
        document.documentElement.classList.toggle('testo-ampio',impostazioneTesto());
        render();
    }

    let gestoInCorso = () => false;
    function registraGesto(fn) { gestoInCorso = fn; }

    return {D,views,actions,forms,changes,filters,nav,main,choices,toast,money,num,pct,decimi,date,dataGiorno,plural,escape,status,valore,btn,pill,heading,
        stat,card,no,option,luoghi,prodotti,settori,table,inputNum,selectName,label,send,account,own,parent,last,apri,chiudi,conferma,comando,
        render,dopoRender,registraGesto,go,pannelli,apriPannello,societa,spark,avvia,
        pannelloSelezionato:()=>pannelloAttivo.get(pagina),get s() { return datiVista; },get pagina() { return pagina; }};
})();
