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
            {"id": "A", "label": "Factory Method"},
            {"id": "B", "label": "Singleton"},
            {"id": "C", "label": "Prototype"},
            {"id": "D", "label": "Builder"},
        ),
        correct_option = "B",
        explanation    = (
            "Il Singleton mantiene un'unica istanza condivisa e controlla la sua creazione. "
            "In questo esempio, __new__ crea il logger solo al primo accesso e restituisce "
            "la stessa istanza alle chiamate successive."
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
            {"id": "A", "label": "Abstract Factory"},
            {"id": "B", "label": "Builder"},
            {"id": "C", "label": "Factory Method"},
            {"id": "D", "label": "Prototype"},
        ),
        correct_option = "C",
        explanation    = (
            "Il Factory Method dichiara un metodo di creazione nell'interfaccia della fabbrica "
            "e ne affida l'implementazione alle sottoclassi. EmailFactory e SMSFactory possono "
            "così creare notifiche diverse senza modificare il codice che le invia."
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
            {"id": "A", "label": "Template Method"},
            {"id": "B", "label": "Strategy"},
            {"id": "C", "label": "Command"},
            {"id": "D", "label": "State"},
        ),
        correct_option = "B",
        explanation    = (
            "Strategy incapsula ogni algoritmo dietro la stessa interfaccia. Sorter delega "
            "l'ordinamento alla strategia selezionata, che può essere sostituita a runtime "
            "senza aggiungere condizioni al codice di Sorter."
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
            {"id": "A", "label": "Mediator"},
            {"id": "B", "label": "Observer"},
            {"id": "C", "label": "Chain of Responsibility"},
            {"id": "D", "label": "Facade"},
        ),
        correct_option = "B",
        explanation    = (
            "Observer crea una relazione uno-a-molti: i moduli interessati si registrano "
            "presso il soggetto e ricevono una notifica quando cambia stato. Il soggetto "
            "dipende dall'interfaccia degli osservatori, non dalle loro classi concrete."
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
            {"id": "A", "label": "Composite"},
            {"id": "B", "label": "Proxy"},
            {"id": "C", "label": "Decorator"},
            {"id": "D", "label": "Bridge"},
        ),
        correct_option = "C",
        explanation    = (
            "Decorator avvolge un oggetto e implementa la stessa interfaccia del componente. "
            "Ogni involucro aggiunge una funzione, come costo o ingrediente, e può essere "
            "composto con altri senza creare una sottoclasse per ogni combinazione."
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
            {"id": "A", "label": "Facade"},
            {"id": "B", "label": "Adapter"},
            {"id": "C", "label": "Bridge"},
            {"id": "D", "label": "Proxy"},
        ),
        correct_option = "B",
        explanation    = (
            "Adapter implementa l'interfaccia richiesta dal sistema e traduce le chiamate "
            "nel formato atteso dalla libreria esistente. In questo caso, pay(total) viene "
            "convertito in process_payment(amount, currency) senza modificare la libreria."
        ),
    ),

    # ── 7. STATE ─────────────────────────────────────────────────────────────
    Challenge(
        id            = 7,
        pattern_name  = "State",
        difficulty    = "hard",
        scenario_text = (
            "Stai modellando un distributore automatico. "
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
            {"id": "A", "label": "Strategy"},
            {"id": "B", "label": "State"},
            {"id": "C", "label": "Command"},
            {"id": "D", "label": "Template Method"},
        ),
        correct_option = "B",
        explanation    = (
            "State rappresenta ogni condizione con un oggetto che implementa le azioni possibili. "
            "La macchina delega l'azione allo stato corrente; le transizioni sostituiscono "
            "l'oggetto stato, evitando condizioni ripetute nei metodi della macchina."
        ),
    ),

    # ── 8. COMMAND ───────────────────────────────────────────────────────────
    Challenge(
        id            = 8,
        pattern_name  = "Command",
        difficulty    = "hard",
        scenario_text = (
            "Stai costruendo un editor di testo. Come puoi annullare operazioni "
            "come inserire o eliminare una parte di testo?"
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
            {"id": "A", "label": "Memento"},
            {"id": "B", "label": "Command"},
            {"id": "C", "label": "Chain of Responsibility"},
            {"id": "D", "label": "Iterator"},
        ),
        correct_option = "B",
        explanation    = (
            "Command rappresenta ogni operazione con un oggetto che contiene i dati necessari "
            "e i metodi execute() e undo(). L'editor conserva la cronologia dei comandi e "
            "richiama undo() sull'ultimo per annullare la modifica."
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
