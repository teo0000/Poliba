"""
challenges.py — Catalogo delle Sfide Design Pattern
====================================================

RUOLO ARCHITETTURALE:
  Questo modulo è un "catalogo di riferimento" — dati statici che
  descrivono le sfide del gioco. NON fa parte del dominio Event-Sourced:
  le sfide non cambiano durante una partita, quindi non vengono salvate
  nell'Event Store. Vengono caricate una volta in memoria all'avvio.

  Gli ID corrispondono ai record inseriti in database/init.sql.

  Ogni sfida ha:
    - id               → chiave primaria (corrisponde all'ID nel DB seed)
    - pattern_name     → nome del design pattern da riconoscere
    - difficulty       → "easy" | "medium" | "hard"
    - scenario_text    → testo del problema/scenario presentato allo studente
    - code_snippet     → (opzionale) frammento di codice da analizzare
    - options          → lista di opzioni multiple choice [{id, label}, ...]
    - correct_option   → id dell'opzione corretta (es. "B")
    - explanation      → spiegazione didattica mostrata nel debriefing
    - points_base      → punti base per risposta corretta
    - speed_bonus      → punti bonus se si risponde nella prima metà del timer
"""

from dataclasses import dataclass
from typing import Dict, List, Optional


# ─────────────────────────────────────────────────────────────────────────────
# MODELLO DATI — Challenge
# ─────────────────────────────────────────────────────────────────────────────

@dataclass(frozen=True)
class Challenge:
    """Rappresenta una singola sfida del catalogo (immutabile)."""
    id:             int
    pattern_name:   str
    difficulty:     str          # "easy" | "medium" | "hard"
    scenario_text:  str
    code_snippet:   Optional[str]
    options:        tuple         # tuple di dict {id, label}
    correct_option: str           # es. "B"
    explanation:    str
    points_base:    int = 100     # punti per risposta corretta
    speed_bonus:    int = 50      # bonus se si risponde entro metà del timer


# ─────────────────────────────────────────────────────────────────────────────
# CATALOGO — 8 sfide precaricate (IDs 1-8 → corrispondono al DB seed)
# ─────────────────────────────────────────────────────────────────────────────

CHALLENGES: List[Challenge] = [

    # ── 1. SINGLETON ─────────────────────────────────────────────────────────
    Challenge(
        id            = 1,
        pattern_name  = "Singleton",
        difficulty    = "easy",
        scenario_text = (
            "Stai progettando un sistema di logging per un'applicazione enterprise. "
            "Hai bisogno che esista UNA SOLA istanza del logger condivisa da tutti i moduli. "
            "Quale pattern applichi?"
        ),
        code_snippet  = """\
class Logger:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def log(self, message: str):
        print(f"[LOG] {message}")""",
        options       = (
            {"id": "A", "label": "Factory Method — crea istanze diverse di logger"},
            {"id": "B", "label": "Singleton — garantisce una sola istanza globale"},
            {"id": "C", "label": "Prototype — clona un logger esistente"},
            {"id": "D", "label": "Builder — costruisce il logger passo passo"},
        ),
        correct_option = "B",
        explanation    = (
            "Il Singleton garantisce che una classe abbia una sola istanza e fornisce un punto "
            "di accesso globale. Il metodo __new__ controlla se _instance è None: solo al primo "
            "accesso crea l'oggetto, poi restituisce sempre lo stesso. "
            "⚠️ Attenzione: il Singleton crea accoppiamento globale — usalo solo per "
            "logging, configurazione e connection pool."
        ),
    ),

    # ── 2. FACTORY METHOD ────────────────────────────────────────────────────
    Challenge(
        id            = 2,
        pattern_name  = "Factory Method",
        difficulty    = "easy",
        scenario_text = (
            "Stai costruendo un framework per notifiche. Vuoi che le sottoclassi decidano "
            "quale tipo di notifica creare (Email, SMS, Push) senza che il codice client "
            "debba conoscere le classi concrete. Quale pattern usi?"
        ),
        code_snippet  = """\
from abc import ABC, abstractmethod

class NotificationFactory(ABC):
    @abstractmethod
    def create_notification(self) -> "Notification":
        pass

    def send(self, message: str):
        notif = self.create_notification()
        notif.deliver(message)

class EmailFactory(NotificationFactory):
    def create_notification(self):
        return EmailNotification()""",
        options       = (
            {"id": "A", "label": "Abstract Factory — crea famiglie di oggetti correlati"},
            {"id": "B", "label": "Builder — costruisce oggetti complessi passo passo"},
            {"id": "C", "label": "Factory Method — delega la creazione alle sottoclassi"},
            {"id": "D", "label": "Prototype — clona oggetti esistenti"},
        ),
        correct_option = "C",
        explanation    = (
            "Il Factory Method definisce un'interfaccia per creare oggetti, ma lascia alle "
            "sottoclassi la decisione su quale classe concreta istanziare. "
            "Il metodo astratto create_notification() è il 'factory method': ogni sottoclasse "
            "(EmailFactory, SMSFactory) lo implementa a modo suo. "
            "Il codice client usa solo l'interfaccia astratta → principio Open/Closed."
        ),
    ),

    # ── 3. STRATEGY ──────────────────────────────────────────────────────────
    Challenge(
        id            = 3,
        pattern_name  = "Strategy",
        difficulty    = "medium",
        scenario_text = (
            "Hai un sistema di ordinamento dati che deve supportare algoritmi diversi "
            "(BubbleSort, QuickSort, MergeSort) intercambiabili a runtime in base alle "
            "preferenze dell'utente. Come eviti un gigantesco if/elif?"
        ),
        code_snippet  = """\
from abc import ABC, abstractmethod

class SortStrategy(ABC):
    @abstractmethod
    def sort(self, data: list) -> list:
        pass

class QuickSort(SortStrategy):
    def sort(self, data: list) -> list:
        return sorted(data)  # semplificato

class Sorter:
    def __init__(self, strategy: SortStrategy):
        self._strategy = strategy

    def set_strategy(self, strategy: SortStrategy):
        self._strategy = strategy

    def execute(self, data: list) -> list:
        return self._strategy.sort(data)""",
        options       = (
            {"id": "A", "label": "Template Method — definisce lo scheletro in una superclasse"},
            {"id": "B", "label": "Strategy — incapsula algoritmi intercambiabili"},
            {"id": "C", "label": "Command — incapsula richieste come oggetti"},
            {"id": "D", "label": "State — cambia comportamento al cambio di stato"},
        ),
        correct_option = "B",
        explanation    = (
            "Lo Strategy definisce una famiglia di algoritmi, li incapsula e li rende "
            "intercambiabili. Il Context (Sorter) delega l'esecuzione alla strategia corrente "
            "senza sapere i dettagli implementativi. "
            "Elimina i rami condizionali e rispetta Open/Closed: aggiungere MergeSort significa "
            "solo creare una nuova classe senza toccare Sorter."
        ),
    ),

    # ── 4. OBSERVER ──────────────────────────────────────────────────────────
    Challenge(
        id            = 4,
        pattern_name  = "Observer",
        difficulty    = "medium",
        scenario_text = (
            "Nel tuo sistema di e-commerce, quando un ordine cambia stato (es. 'spedito'), "
            "molteplici moduli devono reagire: invia email, aggiorna magazzino, notifica app mobile. "
            "Come eviti l'accoppiamento diretto tra il modulo ordini e gli altri?"
        ),
        code_snippet  = """\
class OrderSubject:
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
        self.notify()""",
        options       = (
            {"id": "A", "label": "Mediator — un oggetto centrale coordina le comunicazioni"},
            {"id": "B", "label": "Observer — soggetto notifica automaticamente i suoi osservatori"},
            {"id": "C", "label": "Chain of Responsibility — passa la richiesta lungo una catena"},
            {"id": "D", "label": "Facade — semplifica un'interfaccia complessa"},
        ),
        correct_option = "B",
        explanation    = (
            "L'Observer (Publish-Subscribe) definisce una dipendenza 1-a-molti: quando il Subject "
            "cambia stato, tutti gli Observer registrati vengono notificati automaticamente. "
            "Il Subject non conosce le classi concrete degli osservatori (solo l'interfaccia). "
            "💡 È la base degli event system, dei framework reactive e del WebSocket "
            "usato in questo stesso progetto!"
        ),
    ),

    # ── 5. DECORATOR ─────────────────────────────────────────────────────────
    Challenge(
        id            = 5,
        pattern_name  = "Decorator",
        difficulty    = "medium",
        scenario_text = (
            "Stai costruendo un sistema di bevande per un bar. Hai un Coffee base e vuoi "
            "aggiungere opzionalmente Milk, Sugar, Whip in qualsiasi combinazione senza "
            "creare una sottoclasse per ogni combinazione possibile. Quale pattern usi?"
        ),
        code_snippet  = """\
from abc import ABC, abstractmethod

class Beverage(ABC):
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
    def description(self): return self._beverage.description() + ", Milk"

# Uso: coffee_with_milk = MilkDecorator(Coffee())""",
        options       = (
            {"id": "A", "label": "Composite — tratta oggetti singoli e composizioni uniformemente"},
            {"id": "B", "label": "Proxy — controlla l'accesso a un altro oggetto"},
            {"id": "C", "label": "Decorator — aggiunge responsabilità dinamicamente"},
            {"id": "D", "label": "Bridge — separa astrazione da implementazione"},
        ),
        correct_option = "C",
        explanation    = (
            "Il Decorator avvolge un oggetto aggiungendo comportamento dinamicamente senza "
            "modificarlo né usare l'ereditarietà multipla. Ogni decorator implementa la stessa "
            "interfaccia del componente e contiene un riferimento ad esso. "
            "MilkDecorator(Coffee()) aggiunge il latte senza toccare Coffee. "
            "💡 È lo stesso meccanismo dei decoratori Python (@functools.wraps, @property)."
        ),
    ),

    # ── 6. ADAPTER ───────────────────────────────────────────────────────────
    Challenge(
        id            = 6,
        pattern_name  = "Adapter",
        difficulty    = "easy",
        scenario_text = (
            "Stai integrando una libreria di pagamento legacy che espone il metodo "
            "process_payment(amount, currency). Il tuo sistema chiama pay(total: float). "
            "Come rendi compatibili le due interfacce senza modificare la libreria?"
        ),
        code_snippet  = """\
class LegacyPaymentGateway:
    \"\"\"Interfaccia legacy che non puoi modificare.\"\"\"
    def process_payment(self, amount: float, currency: str):
        print(f"Processing {amount} {currency}")

class PaymentAdapter:
    \"\"\"Adatta l'interfaccia legacy alla nuova interfaccia attesa.\"\"\"
    def __init__(self, legacy: LegacyPaymentGateway):
        self._legacy = legacy

    def pay(self, total: float):
        self._legacy.process_payment(total, "EUR")""",
        options       = (
            {"id": "A", "label": "Facade — fornisce un'interfaccia semplificata"},
            {"id": "B", "label": "Adapter — converte l'interfaccia di una classe in un'altra"},
            {"id": "C", "label": "Bridge — separa astrazione da implementazione"},
            {"id": "D", "label": "Proxy — aggiunge controllo di accesso"},
        ),
        correct_option = "B",
        explanation    = (
            "L'Adapter (Wrapper) converte l'interfaccia di una classe in un'altra interfaccia "
            "che il client si aspetta. È indispensabile per integrare codice legacy, librerie "
            "di terze parti o API esterne senza modificarle. "
            "Rispetta Open/Closed. È identico all'adattatore elettrico da viaggio: "
            "stesso concetto fisico, applicato al software."
        ),
    ),

    # ── 7. STATE ─────────────────────────────────────────────────────────────
    Challenge(
        id            = 7,
        pattern_name  = "State",
        difficulty    = "hard",
        scenario_text = (
            "Stai modellando un distributore automatico. Ha stati: IDLE, HAS_MONEY, DISPENSING. "
            "Il comportamento dei metodi insert_coin() e press_button() cambia radicalmente "
            "in base allo stato corrente. Come eviti un if/elif gigantesco?"
        ),
        code_snippet  = """\
class VendingMachine:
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
        print("Inserisci prima una moneta")""",
        options       = (
            {"id": "A", "label": "Strategy — algoritmi intercambiabili per lo stesso contesto"},
            {"id": "B", "label": "State — il comportamento cambia al cambio di stato interno"},
            {"id": "C", "label": "Command — incapsula azioni come oggetti"},
            {"id": "D", "label": "Template Method — scheletro fisso con step variabili"},
        ),
        correct_option = "B",
        explanation    = (
            "Lo State permette a un oggetto di alterare il proprio comportamento quando il suo "
            "stato interno cambia, apparendo come se cambiasse classe. Ogni stato è una classe "
            "separata con la stessa interfaccia. Il Context delega al suo stato corrente, che "
            "può transitare ad altri stati. "
            "💡 Il match in questo progetto usa esattamente questo: WAITING → RUNNING → FINISHED."
        ),
    ),

    # ── 8. COMMAND ───────────────────────────────────────────────────────────
    Challenge(
        id            = 8,
        pattern_name  = "Command",
        difficulty    = "hard",
        scenario_text = (
            "Stai costruendo un editor di testo con operazioni Undo/Redo. "
            "Hai operazioni come TypeText, DeleteText, FormatBold. Come strutturi il codice "
            "per supportare l'annullamento arbitrario di qualsiasi operazione?"
        ),
        code_snippet  = """\
from abc import ABC, abstractmethod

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
    def run(self, cmd: Command):
        cmd.execute(); self.history.append(cmd)
    def undo(self):
        if self.history: self.history.pop().undo()""",
        options       = (
            {"id": "A", "label": "Memento — salva e ripristina lo stato interno di un oggetto"},
            {"id": "B", "label": "Command — incapsula richieste come oggetti con undo/redo"},
            {"id": "C", "label": "Chain of Responsibility — catena di handler per una richiesta"},
            {"id": "D", "label": "Iterator — accede sequenzialmente agli elementi di una collezione"},
        ),
        correct_option = "B",
        explanation    = (
            "Il Command incapsula una richiesta come oggetto, permettendo di parametrizzare "
            "i client, fare coda di operazioni, loggare e supportare undo/redo. "
            "La storia dei comandi è una lista: undo() chiama il metodo inverso dell'ultimo. "
            "💡 CQRS (l'architettura di questo progetto!) è un'evoluzione del Command: ogni "
            "comando genera un evento immutabile anziché modificare direttamente lo stato."
        ),
    ),
]


# ─────────────────────────────────────────────────────────────────────────────
# INTERFACCIA PUBBLICA
# ─────────────────────────────────────────────────────────────────────────────

# Indice per accesso O(1) per ID
_CHALLENGE_INDEX: Dict[int, Challenge] = {c.id: c for c in CHALLENGES}


def get_challenge(challenge_id: int) -> Optional[Challenge]:
    """
    Recupera una sfida per ID.

    Args:
        challenge_id: ID della sfida (1-8)

    Returns:
        Challenge oppure None se non trovata
    """
    return _CHALLENGE_INDEX.get(challenge_id)


def get_all_challenges() -> List[Challenge]:
    """
    Restituisce tutte le sfide disponibili nel catalogo.
    Usato dall'endpoint GET /challenges per la preview del catalogo.
    """
    return CHALLENGES


def challenge_to_dict(challenge: Challenge, hide_answer: bool = True) -> Dict:
    """
    Serializza una Challenge in dizionario JSON.

    Args:
        challenge:   oggetto Challenge
        hide_answer: se True (default), nasconde la risposta corretta e la spiegazione.
                     Usato durante il gioco per non svelare la soluzione.
                     False solo nel debriefing/replay.

    Returns:
        Dizionario JSON-serializzabile
    """
    base = {
        "id":            challenge.id,
        "pattern_name":  challenge.pattern_name,
        "difficulty":    challenge.difficulty,
        "scenario_text": challenge.scenario_text,
        "code_snippet":  challenge.code_snippet,
        "options":       list(challenge.options),
        "points_base":   challenge.points_base,
        "speed_bonus":   challenge.speed_bonus,
    }

    if not hide_answer:
        # Aggiunge risposta e spiegazione solo per il debriefing
        base["correct_option"] = challenge.correct_option
        base["explanation"]    = challenge.explanation

    return base
