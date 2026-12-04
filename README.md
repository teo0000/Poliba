# Pattern Arena

**Pattern Arena** è un serious game multiplayer in tempo reale per aiutare
studenti e studentesse a riconoscere i design pattern. Un host crea una partita,
i partecipanti si uniscono a una squadra e rispondono a sfide a tempo. Al
termine è possibile rivedere gli eventi della partita nel debriefing.

Questo README descrive le due modalità di esecuzione dello stesso progetto:

1. **Versione locale**: frontend e backend avviati con Docker Compose; PostgreSQL
   è fornito da Supabase.
2. **Versione online**: frontend e backend pubblicati come servizi distinti su
   Render; PostgreSQL è fornito da Supabase.

Non sono due prodotti o release differenti: cambia dove vengono eseguiti i
servizi.

## Obiettivi didattici e gioco

- Esercitarsi a identificare pattern attraverso scenari e frammenti di codice.
- Competere in squadre con risposte a tempo e punteggio.
- Osservare gli aggiornamenti della partita in tempo reale.
- Ricostruire la sequenza degli eventi per discutere le decisioni durante il
  debriefing.

L'host crea una partita scegliendo titolo, numero di round (da 1 a 8) e durata
del round (da 10 a 120 secondi). I giocatori inseriscono il codice della
partita, il proprio nome e la squadra. L'host avvia la partita e i round; le
risposte corrette assegnano punti, con un bonus legato alla rapidità.

Il catalogo didattico include sfide su Singleton, Factory Method, Strategy,
Observer, Decorator, Adapter, State e Command. Questi sono i pattern trattati
nei quesiti: non significa che l'applicazione implementi tutti questi pattern
nel proprio codice.

## Tecnologie

| Componente | Tecnologie |
|---|---|
| Frontend | React, TypeScript, Vite, React Router |
| Backend | Python, FastAPI, Uvicorn, Pydantic |
| Persistenza | PostgreSQL, accesso tramite `psycopg` |
| Comunicazione live | WebSocket |
| Esecuzione locale | Docker Compose e Nginx |
| Pubblicazione | Render per frontend/backend; Supabase per PostgreSQL |

## Architettura e pattern implementati

### Event Sourcing

Le azioni significative vengono registrate come eventi append-only nella
tabella `events`, ad esempio `MatchCreated`, `PlayerJoined`, `RoundStarted` e
`AnswerEvaluated`. Lo stato corrente non è la fonte primaria: il backend lo
ricostruisce applicando gli eventi in sequenza. Questa impostazione permette
di conservare la cronologia e di ricostruire gli stati per il replay.

### CQRS

Il backend separa concettualmente i comandi che modificano la partita dalle
query che leggono stato, classifica e replay. I comandi sono validati prima di
produrre e salvare eventi; le query ricostruiscono una vista adatta al
frontend. Nel progetto la separazione è realizzata nello stesso servizio e
nello stesso database, non in microservizi separati.

### Observer / Publish-Subscribe

Il `ConnectionManager` del backend mantiene le connessioni WebSocket associate
alle partite e invia ai client gli aggiornamenti di stato. Il frontend usa il
hook `useMatchWebSocket` per ricevere questi messaggi e aggiornare l'interfaccia.

### State machine

Il modello `MatchState` e la funzione `apply_event` rappresentano le
transizioni della partita, per esempio da `WAITING` a `RUNNING` e poi a
`FINISHED`, in risposta agli eventi. È una macchina a stati del dominio;
non è una gerarchia di classi che implementa il GoF State.

### Gateway / accesso ai dati

Il modulo frontend `api.ts` centralizza le richieste HTTP. `PostgresEventStore`
incapsula la lettura e la scrittura degli eventi PostgreSQL, mantenendole
separate dalla logica di dominio.

## Componenti del repository

```text
Backend/
  app/
    main.py          # API FastAPI, comandi, timer e WebSocket
    domain.py        # eventi, stato della partita e applicazione eventi
    event_store.py   # persistenza PostgreSQL degli eventi
    projections.py   # viste per lobby, arena e replay
    challenges.py    # catalogo di sfide usato dall'applicazione
Database/
  init.sql           # schema PostgreSQL, indici e dati iniziali
Frontend/
  src/
    App.tsx          # rotte React
    api.ts           # chiamate HTTP
    hooks/
      useWebSocket.ts
    pages/           # lobby, arena e debriefing
  nginx.conf         # hosting Docker, proxy API e WebSocket
docker-compose.yml   # avvio locale dei container
```

Il frontend usa `HashRouter`: le pagine interne hanno URL del tipo
`/#/arena/<match-id>` e `/#/debriefing/<match-id>`. La parte dopo `#` viene
gestita dal browser e non richiede una regola di rewrite dell'hosting statico.

## API principali

Il backend espone anche la documentazione interattiva FastAPI su `/docs`.

| Metodo | Percorso | Funzione |
|---|---|---|
| `POST` | `/matches` | Crea una partita |
| `GET` | `/matches` | Elenca le partite |
| `GET` | `/matches/{match_id}` | Legge lo stato corrente |
| `POST` | `/matches/{match_id}/commands` | Invia un comando di gioco |
| `GET` | `/matches/{match_id}/replay` | Legge la timeline degli eventi |
| `GET` | `/matches/{match_id}/replay/{step}` | Ricostruisce uno step del replay |
| `GET` | `/challenges` | Elenca le sfide |
| `GET` | `/challenges/{challenge_id}` | Legge i dettagli di una sfida |
| `WS` | `/ws/matches/{match_id}` | Riceve aggiornamenti live |
| `GET` | `/health` | Controlla che il backend sia avviato |

## Database Supabase

Il backend si collega a PostgreSQL direttamente tramite `psycopg`; non usa
l'SDK Supabase. La stringa `DATABASE_URL` è un segreto e deve restare soltanto
nel backend. Non inserirla nel frontend, nei file committati o in una variabile
`VITE_*`.

1. Crea un progetto Supabase e copia la stringa PostgreSQL dalla sezione
   **Connect**.
2. Per Render, usa una connessione raggiungibile dal servizio; se la connessione
   diretta non è accessibile dalla rete del deploy, prova il **Session Pooler**.
   Mantieni i parametri TLS indicati da Supabase.
3. Apri **SQL Editor** ed esegui `Database/init.sql` sul database una sola
   volta. Lo script crea le tabelle e gli indici e inserisce le sfide iniziali.
   Gli `INSERT` delle sfide non sono idempotenti: non rieseguire lo script alla
   cieca, altrimenti i record possono duplicarsi.

Il codice applicativo carica le definizioni delle sfide dal modulo
`Backend/app/challenges.py`; `init.sql` prepara anche la tabella PostgreSQL
`challenges`, ma il flusso attuale del gioco non la usa come sorgente del
catalogo.

## Modalità 1 — Esecuzione locale con Docker

Prerequisiti:

- Docker Desktop con Docker Compose;
- un database Supabase configurato con `Database/init.sql`.

Nella cartella principale del repository crea un file `.env` con la stringa di
connessione, per esempio:

```dotenv
DATABASE_URL=postgresql://utente:password@host:5432/database?sslmode=require
```

Sostituisci i valori di esempio con quelli forniti da Supabase. Se la password
contiene caratteri speciali, codificali correttamente nella URL. Il file `.env`
è escluso da Git: non condividerlo e non committarlo.

Dalla cartella principale esegui:

```bash
docker compose up --build
```

Indirizzi locali:

- Frontend: <http://localhost:3000>
- Backend e documentazione API: <http://localhost:8000/docs>
- Controllo backend: <http://localhost:8000/health>

Nella modalità Docker il browser usa `/api` per le richieste HTTP e `/ws` per
i WebSocket; Nginx inoltra tali richieste al servizio `backend` nella rete
Compose.

Per fermare i container:

```bash
docker compose down
```

I dati di gioco restano nel database Supabase.

## Modalità 2 — Pubblicazione online con Render

Pubblica **due servizi separati** dallo stesso repository e dallo stesso branch.
Il backend deve essere online prima del frontend, perché il suo URL va
configurato nel servizio statico.

### Backend — Web Service

In Render crea un **Web Service** con questa configurazione:

| Campo | Valore |
|---|---|
| Root Directory | `Backend` |
| Runtime | Python |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| `PYTHON_VERSION` | `3.12.8` |
| `DATABASE_URL` | Stringa PostgreSQL Supabase (Session Pooler se necessario) |
| Health Check Path | `/health` |

Dopo il deploy, verifica l'URL Render del backend, per esempio
`https://<backend>.onrender.com/health` e `https://<backend>.onrender.com/docs`.
La radice `/` può restituire `404`: il backend è un'API e non una pagina
frontend.

### Frontend — Static Site

In Render crea un **Static Site**:

| Campo | Valore |
|---|---|
| Root Directory | `Frontend` |
| Build Command | `npm ci && npm run build` |
| Publish Directory | `dist` |
| `VITE_API_URL` | Origine del backend, ad esempio `https://<backend>.onrender.com` |

`VITE_API_URL` deve contenere solo l'origine: non aggiungere `/api` o
`/matches`. È letta durante la build del frontend, quindi dopo averla modificata
serve un nuovo deploy del Static Site.

Gli URL delle pagine saranno simili a:

```text
https://<frontend>.onrender.com/
https://<frontend>.onrender.com/#/arena/<match-id>
https://<frontend>.onrender.com/#/debriefing/<match-id>
```

Il frontend effettua le chiamate REST e WebSocket direttamente all'origine
configurata. In produzione, una richiesta di creazione partita deve arrivare
a `https://<backend>.onrender.com/matches`; la connessione live usa
`wss://<backend>.onrender.com/ws/matches/<match-id>`.

### Pubblicazione degli aggiornamenti

Render distribuisce il codice presente nel branch GitHub selezionato per ogni
servizio. Dopo aver modificato il progetto:

1. salva le modifiche e inviale al branch configurato;
2. controlla il deploy del backend se hai modificato `Backend/`;
3. controlla il deploy del frontend se hai modificato `Frontend/`;
4. verifica la richiesta in **Network/Rete** del browser e i log del servizio
   Render corrispondente.

Per creare una partita, il frontend deve ricevere `201 Created` da
`POST /matches`, con un JSON che contiene `match_id`.

## Avvio di una partita

1. Apri la lobby del frontend.
2. Crea una partita impostando titolo, round e durata.
3. Condividi il codice del match con i partecipanti.
4. Ogni partecipante inserisce il codice, nome e squadra dalla lobby.
5. L'host avvia la partita; l'host avvia poi i round e le squadre inviano le
   risposte.
6. Al termine apri il debriefing per consultare replay e cronologia.

La sessione del giocatore è conservata nel `sessionStorage` del browser. Per
questo motivo il link dell'arena da solo non crea una sessione: ogni giocatore
dovrebbe entrare dalla lobby sul proprio browser.

## Limiti noti

- Non è implementato un sistema di autenticazione: nome, squadra e ruolo host
  dipendono dalla sessione locale del browser.
- Timer e connessioni WebSocket sono mantenuti in memoria nel processo backend.
  Un riavvio del servizio interrompe timer e connessioni attive; gli eventi già
  salvati in PostgreSQL restano disponibili.
- Un servizio Render gratuito può sospendersi dopo inattività; la prima
  richiesta successiva può richiedere tempo per riattivarlo.
- Il database e le credenziali devono essere protetti; non usare questo setup
  per dati personali o sensibili senza aggiungere le necessarie misure di
  sicurezza.

## Preparazione della consegna PDF

Questo README può essere usato come base della relazione, ma la consegna
richiede un **PDF**. Integra i dati del gruppo, eventuali diagrammi e schermate
richiesti dal docente, quindi esporta la documentazione in PDF. Il numero del
gruppo va verificato nel file *SAPD Project Groups.pdf* su Teams.

Usa il formato richiesto:

```text
[numero gruppo]_Design-Patterns_[cognome portavoce]_Pattern-Arena.pdf
```

Non lasciare le parentesi quadre nel nome finale. La scadenza indicata nella
consegna è il **13 dicembre 2026 alle 23:59**; sono consentite consegne
multiple.
