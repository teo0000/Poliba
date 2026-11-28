-- ============================================================
-- init.sql — Schema dell'Event Store per Pattern Arena
--
-- PRINCIPIO ARCHITETTURALE: EVENT SOURCING
-- ─────────────────────────────────────────
-- In un sistema Event-Sourced NON esiste una tabella "stato corrente".
-- Ogni azione significativa genera un EVENTO che viene salvato qui
-- in modo APPEND-ONLY (nessun UPDATE, nessun DELETE).
-- Lo stato attuale si ottiene sempre "riproducendo" gli eventi in ordine.
-- Questo garantisce:
--   • Audit trail completo (chi ha fatto cosa e quando)
--   • Time-travel: ricostruire lo stato a qualsiasi istante passato
--   • Debriefing/Replay mossa per mossa (fondamentale per il progetto)
-- ============================================================

-- ─────────────────────────────────────────────────────────────
-- TABELLA PRINCIPALE: events (Event Store)
-- Ogni riga è un fatto immutabile: "questa cosa è accaduta".
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS events (
    -- Chiave surrogata auto-incrementale (global ordering)
    id               BIGSERIAL PRIMARY KEY,

    -- Identificatore della partita a cui appartiene l'evento
    match_id         TEXT        NOT NULL,

    -- Numero progressivo NELL'ambito del singolo match.
    -- Con (match_id, sequence_number) possiamo ricostruire
    -- l'ordine esatto degli eventi per ogni partita.
    -- UNIQUE garantisce che non ci siano "buchi" o duplicati.
    sequence_number  INTEGER     NOT NULL,

    -- Tipo di evento (es. "MatchCreated", "AnswerEvaluated").
    -- Usato dalla funzione apply_event() per sapere cosa fare.
    event_type       TEXT        NOT NULL,

    -- Timestamp UTC preciso al microsecondo del momento in cui
    -- l'evento è stato registrato nel sistema.
    occurred_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Payload JSON dell'evento: contiene i dati specifici
    -- (es. team_id, pattern_selected, points_delta…).
    -- JSONB = JSON binario indicizzabile, più efficiente di JSON.
    payload          JSONB       NOT NULL DEFAULT '{}',

    -- Vincolo di unicità: nessun evento duplicato per lo stesso
    -- step della stessa partita (protezione contro double-write).
    CONSTRAINT uq_match_sequence UNIQUE (match_id, sequence_number)
);

-- ─────────────────────────────────────────────────────────────
-- INDICI per le query più frequenti
-- ─────────────────────────────────────────────────────────────

-- Indice principale: recupera tutti gli eventi di una partita in ordine.
-- Usato da get_events_for_match() e dal replay step-by-step.
CREATE INDEX IF NOT EXISTS idx_events_match_seq
    ON events (match_id, sequence_number ASC);

-- Indice per filtrare per tipo di evento (es. solo "AnswerEvaluated")
-- Utile per proiezioni parziali della classifica.
CREATE INDEX IF NOT EXISTS idx_events_type
    ON events (event_type);

-- Indice JSONB per cercare eventi per team_id nel payload
-- (es. "tutti gli eventi della squadra Alfa")
CREATE INDEX IF NOT EXISTS idx_events_payload_team
    ON events USING GIN (payload jsonb_path_ops);


-- ─────────────────────────────────────────────────────────────
-- TABELLA: challenges (Catalogo Sfide Design Pattern)
-- NON fa parte dell'Event Store: è dati di riferimento statici
-- (seed del catalogo). Separata per chiarezza architetturale.
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS challenges (
    id               SERIAL PRIMARY KEY,
    pattern_name     TEXT        NOT NULL,  -- es. "Singleton"
    difficulty       TEXT        NOT NULL,  -- "easy" | "medium" | "hard"
    scenario_text    TEXT        NOT NULL,  -- testo del problema/scenario
    code_snippet     TEXT,                  -- (opzionale) frammento di codice
    options          JSONB       NOT NULL,  -- array di opzioni [{id, label}, ...]
    correct_option   TEXT        NOT NULL,  -- id dell'opzione corretta
    explanation      TEXT        NOT NULL   -- spiegazione didattica per il debriefing
);


-- ─────────────────────────────────────────────────────────────
-- SEED: 8 Sfide precaricate
-- Coprono i pattern richiesti dal progetto:
-- Singleton, Factory Method, Strategy, Observer,
-- Decorator, Adapter, State, Command
-- ─────────────────────────────────────────────────────────────

INSERT INTO challenges (pattern_name, difficulty, scenario_text, code_snippet, options, correct_option, explanation) VALUES

-- ── 1. SINGLETON ──────────────────────────────────────────────
(
  'Singleton',
  'easy',
  'Stai progettando un sistema di logging per un''applicazione enterprise. Hai bisogno che esista UNA SOLA istanza del logger condivisa da tutti i moduli. Quale pattern applichi?',
  'class Logger:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def log(self, message: str):
        print(f"[LOG] {message}")',
  '[
    {"id": "A", "label": "Factory Method — crea istanze diverse di logger"},
    {"id": "B", "label": "Singleton — garantisce una sola istanza globale"},
    {"id": "C", "label": "Prototype — clona un logger esistente"},
    {"id": "D", "label": "Builder — costruisce il logger passo passo"}
  ]',
  'B',
  'Il Singleton garantisce che una classe abbia una sola istanza e fornisce un punto di accesso globale. Il metodo __new__ controlla se _instance è None: solo al primo accesso crea l''oggetto, poi restituisce sempre lo stesso. Attenzione: il Singleton crea accoppiamento globale, va usato con parsimonia (logging, configurazione, connection pool).'
),

-- ── 2. FACTORY METHOD ─────────────────────────────────────────
(
  'Factory Method',
  'easy',
  'Stai costruendo un framework per notifiche. Vuoi che le sottoclassi decidano quale tipo di notifica creare (Email, SMS, Push) senza che il codice client debba conoscere le classi concrete. Quale pattern usi?',
  'from abc import ABC, abstractmethod

class NotificationFactory(ABC):
    @abstractmethod
    def create_notification(self) -> "Notification":
        pass

    def send(self, message: str):
        notif = self.create_notification()
        notif.deliver(message)

class EmailFactory(NotificationFactory):
    def create_notification(self):
        return EmailNotification()',
  '[
    {"id": "A", "label": "Abstract Factory — crea famiglie di oggetti correlati"},
    {"id": "B", "label": "Builder — costruisce oggetti complessi passo passo"},
    {"id": "C", "label": "Factory Method — delega la creazione alle sottoclassi"},
    {"id": "D", "label": "Prototype — clona oggetti esistenti"}
  ]',
  'C',
  'Il Factory Method definisce un''interfaccia per creare oggetti, ma lascia alle sottoclassi la decisione su quale classe concreta istanziare. Il metodo astratto create_notification() è il "factory method": ogni sottoclasse (EmailFactory, SMSFactory) lo implementa a modo suo. Il codice client usa solo l''interfaccia astratta, rispettando il principio Open/Closed.'
),

-- ── 3. STRATEGY ───────────────────────────────────────────────
(
  'Strategy',
  'medium',
  'Hai un sistema di ordinamento dati che deve supportare algoritmi diversi (BubbleSort, QuickSort, MergeSort) intercambiabili a runtime in base alle preferenze dell''utente. Come eviti un gigantesco if/elif?',
  'from abc import ABC, abstractmethod

class SortStrategy(ABC):
    @abstractmethod
    def sort(self, data: list) -> list:
        pass

class QuickSort(SortStrategy):
    def sort(self, data: list) -> list:
        # implementazione quicksort...
        return sorted(data)

class Sorter:
    def __init__(self, strategy: SortStrategy):
        self._strategy = strategy

    def set_strategy(self, strategy: SortStrategy):
        self._strategy = strategy

    def execute(self, data: list) -> list:
        return self._strategy.sort(data)',
  '[
    {"id": "A", "label": "Template Method — definisce lo scheletro in una superclasse"},
    {"id": "B", "label": "Strategy — incapsula algoritmi intercambiabili"},
    {"id": "C", "label": "Command — incapsula richieste come oggetti"},
    {"id": "D", "label": "State — cambia comportamento al cambio di stato"}
  ]',
  'B',
  'Lo Strategy definisce una famiglia di algoritmi, li incapsula e li rende intercambiabili. Il Context (Sorter) delega l''esecuzione alla strategia corrente senza sapere i dettagli implementativi. Questo elimina i rami condizionali e rispetta il principio Open/Closed: aggiungere MergeSort significa solo creare una nuova classe senza toccare Sorter.'
),

-- ── 4. OBSERVER ───────────────────────────────────────────────
(
  'Observer',
  'medium',
  'Nel tuo sistema di e-commerce, quando un ordine cambia stato (es. "spedito"), molteplici moduli devono reagire: invia email, aggiorna magazzino, notifica app mobile. Come eviti l''accoppiamento diretto tra il modulo ordini e gli altri?',
  'class OrderSubject:
    def __init__(self):
        self._observers = []
        self._state = None

    def attach(self, observer):
        self._observers.append(observer)

    def notify(self):
        for obs in self._observers:
            obs.update(self._state)

    def set_state(self, state: str):
        self._state = state
        self.notify()',
  '[
    {"id": "A", "label": "Mediator — un oggetto centrale coordina le comunicazioni"},
    {"id": "B", "label": "Observer — soggetto notifica automaticamente i suoi osservatori"},
    {"id": "C", "label": "Chain of Responsibility — passa la richiesta lungo una catena"},
    {"id": "D", "label": "Facade — semplifica un''interfaccia complessa"}
  ]',
  'B',
  'L''Observer (o Publish-Subscribe) definisce una dipendenza 1-a-molti: quando il Subject cambia stato, tutti gli Observer registrati vengono notificati automaticamente. Il Subject non conosce le classi concrete degli osservatori (solo l''interfaccia). È la base degli event system, dei framework reactive e del pattern WebSocket usato in questo stesso progetto!'
),

-- ── 5. DECORATOR ──────────────────────────────────────────────
(
  'Decorator',
  'medium',
  'Stai costruendo un sistema di bevande per un bar. Hai un Coffee base e vuoi aggiungere opzionalmente Milk, Sugar, Whip in qualsiasi combinazione senza creare una sottoclasse per ogni combinazione possibile. Quale pattern usi?',
  'class Beverage(ABC):
    @abstractmethod
    def cost(self) -> float: pass
    @abstractmethod
    def description(self) -> str: pass

class Coffee(Beverage):
    def cost(self): return 1.0
    def description(self): return "Coffee"

class MilkDecorator(Beverage):
    def __init__(self, beverage: Beverage):
        self._beverage = beverage
    def cost(self): return self._beverage.cost() + 0.3
    def description(self): return self._beverage.description() + ", Milk"',
  '[
    {"id": "A", "label": "Composite — tratta oggetti singoli e composizioni uniformemente"},
    {"id": "B", "label": "Proxy — controlla l''accesso a un altro oggetto"},
    {"id": "C", "label": "Decorator — aggiunge responsabilità dinamicamente"},
    {"id": "D", "label": "Bridge — separa astrazione da implementazione"}
  ]',
  'C',
  'Il Decorator avvolge un oggetto aggiungendo comportamento dinamicamente senza modificarlo né usare l''ereditarietà multipla. Ogni decorator implementa la stessa interfaccia del componente e contiene un riferimento ad esso. coffee_with_milk = MilkDecorator(Coffee()) aggiunge il latte senza toccare la classe Coffee. Questo è anche il meccanismo dietro i decoratori Python (@functools.wraps, @property).'
),

-- ── 6. ADAPTER ────────────────────────────────────────────────
(
  'Adapter',
  'easy',
  'Stai integrando una libreria di pagamento legacy che espone il metodo process_payment(amount, currency). Il tuo sistema chiama pay(total: float). Come rendi compatibili le due interfacce senza modificare la libreria?',
  'class LegacyPaymentGateway:
    """Interfaccia legacy che non puoi modificare."""
    def process_payment(self, amount: float, currency: str):
        print(f"Processing {amount} {currency}")

class PaymentAdapter:
    """Adatta l''interfaccia legacy alla nuova interfaccia attesa."""
    def __init__(self, legacy: LegacyPaymentGateway):
        self._legacy = legacy

    def pay(self, total: float):
        self._legacy.process_payment(total, "EUR")',
  '[
    {"id": "A", "label": "Facade — fornisce un''interfaccia semplificata"},
    {"id": "B", "label": "Adapter — converte l''interfaccia di una classe in un''altra"},
    {"id": "C", "label": "Bridge — separa astrazione da implementazione"},
    {"id": "D", "label": "Proxy — aggiunge controllo di accesso"}
  ]',
  'B',
  'L''Adapter (o Wrapper) converte l''interfaccia di una classe in un''altra interfaccia che il client si aspetta. È indispensabile per integrare codice legacy, librerie di terze parti o API esterne senza modificarle. Rispetta il principio Open/Closed. È identico all''adattatore elettrico: stesso concetto, oggetti diversi.'
),

-- ── 7. STATE ──────────────────────────────────────────────────
(
  'State',
  'hard',
  'Stai modellando un distributore automatico. Ha stati: IDLE, HAS_MONEY, DISPENSING. Il comportamento dei metodi insert_coin() e press_button() cambia radicalmente in base allo stato corrente. Come eviti un if/elif gigantesco?',
  'class VendingMachine:
    def __init__(self):
        self.state = IdleState(self)

    def insert_coin(self):
        self.state.insert_coin()

    def press_button(self):
        self.state.press_button()

class IdleState:
    def __init__(self, machine): self.machine = machine
    def insert_coin(self):
        print("Moneta accettata")
        self.machine.state = HasMoneyState(self.machine)
    def press_button(self):
        print("Inserisci prima una moneta")',
  '[
    {"id": "A", "label": "Strategy — algoritmi intercambiabili per lo stesso contesto"},
    {"id": "B", "label": "State — il comportamento cambia al cambio di stato interno"},
    {"id": "C", "label": "Command — incapsula azioni come oggetti"},
    {"id": "D", "label": "Template Method — scheletro fisso con step variabili"}
  ]',
  'B',
  'Lo State permette a un oggetto di alterare il proprio comportamento quando il suo stato interno cambia, apparendo come se cambiasse classe. Ogni stato è una classe separata con la stessa interfaccia. Il Context (VendingMachine) delega al suo stato corrente, che può transitare ad altri stati. Elimina catene di if/elif e rispetta il principio Single Responsibility. Il match in questo progetto usa esattamente questo: CREATED → RUNNING → FINISHED.'
),

-- ── 8. COMMAND ────────────────────────────────────────────────
(
  'Command',
  'hard',
  'Stai costruendo un editor di testo con operazioni Undo/Redo. Hai operazioni come TypeText, DeleteText, FormatBold. Come strutturi il codice per supportare l''annullamento arbitrario di qualsiasi operazione?',
  'from abc import ABC, abstractmethod

class Command(ABC):
    @abstractmethod
    def execute(self): pass
    @abstractmethod
    def undo(self): pass

class TypeTextCommand(Command):
    def __init__(self, editor, text: str):
        self.editor = editor
        self.text = text
    def execute(self): self.editor.text += self.text
    def undo(self): self.editor.text = self.editor.text[:-len(self.text)]

class Editor:
    def __init__(self): self.text = ""; self.history = []
    def execute(self, cmd: Command):
        cmd.execute(); self.history.append(cmd)
    def undo(self):
        if self.history: self.history.pop().undo()',
  '[
    {"id": "A", "label": "Memento — salva e ripristina lo stato interno di un oggetto"},
    {"id": "B", "label": "Command — incapsula richieste come oggetti con undo/redo"},
    {"id": "C", "label": "Chain of Responsibility — catena di handler per una richiesta"},
    {"id": "D", "label": "Iterator — accede sequenzialmente agli elementi di una collezione"}
  ]',
  'B',
  'Il Command incapsula una richiesta come oggetto, permettendo di parametrizzare i client, fare coda di operazioni, loggare le richieste e supportare undo/redo. La storia dei comandi è una lista ordinata: undo() chiama il metodo inverso dell''ultimo comando. CQRS (l''architettura di questo progetto!) è un''evoluzione del Command pattern: ogni comando genera un evento immutabile anziché modificare direttamente lo stato.'
);


-- ─────────────────────────────────────────────────────────────
-- VISTA: v_leaderboard
-- Esempio di PROIEZIONE lato CQRS Read.
-- Aggrega gli eventi "AnswerEvaluated" per calcolare
-- la classifica corrente di un match SENZA toccare
-- la logica di dominio Python.
-- ─────────────────────────────────────────────────────────────
CREATE OR REPLACE VIEW v_leaderboard AS
SELECT
    match_id,
    payload->>'team_id'   AS team_id,
    payload->>'team_name' AS team_name,
    SUM((payload->>'points_delta')::INTEGER) AS total_score,
    COUNT(*) FILTER (WHERE (payload->>'is_correct')::BOOLEAN = TRUE) AS correct_answers
FROM events
WHERE event_type = 'AnswerEvaluated'
GROUP BY match_id, payload->>'team_id', payload->>'team_name'
ORDER BY total_score DESC;


-- ─────────────────────────────────────────────────────────────
-- VISTA: v_match_timeline
-- Timeline completa degli eventi per il Replay/Debriefing.
-- Ogni riga è uno "step" della partita ricostruibile.
-- ─────────────────────────────────────────────────────────────
CREATE OR REPLACE VIEW v_match_timeline AS
SELECT
    id,
    match_id,
    sequence_number  AS step,
    event_type,
    occurred_at,
    payload,
    -- Descrizione human-readable per l'UI di debriefing
    CASE event_type
        WHEN 'MatchCreated'    THEN 'Partita creata: ' || (payload->>'title')
        WHEN 'PlayerJoined'    THEN (payload->>'player_name') || ' entra in ' || (payload->>'team_name')
        WHEN 'MatchStarted'    THEN 'Partita avviata!'
        WHEN 'RoundStarted'    THEN 'Inizia il Round ' || (payload->>'round_number')
        WHEN 'AnswerSubmitted' THEN 'Squadra ' || (payload->>'team_name') || ' risponde al Round ' || (payload->>'round_number')
        WHEN 'AnswerEvaluated' THEN 'Risposta valutata: ' || CASE WHEN (payload->>'is_correct')::BOOLEAN THEN '✓ Corretta' ELSE '✗ Errata' END || ' (' || (payload->>'points_delta') || ' pt)'
        WHEN 'RoundEnded'      THEN 'Round ' || (payload->>'round_number') || ' terminato'
        WHEN 'MatchFinished'   THEN 'Partita conclusa — Debriefing disponibile'
        ELSE event_type
    END AS human_description
FROM events
ORDER BY match_id, sequence_number;
