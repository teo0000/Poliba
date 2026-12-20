export interface EnglishChallenge {
  scenario: string;
  options: Record<string, string>;
  explanation: string;
  code?: string;
}

export const englishChallenges: Record<number, EnglishChallenge> = {
  1: {
    scenario: 'You are designing a logging system for an enterprise application. Exactly one logger instance must be shared by all modules. Which pattern would you apply?',
    options: {
      A: 'Factory Method',
      B: 'Singleton',
      C: 'Prototype',
      D: 'Builder',
    },
    explanation: 'Singleton keeps one shared instance and controls its creation. Here, __new__ creates the logger on the first access and returns that same instance on subsequent calls.',
    code: `class Logger:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def log(self, message: str):
        print(f"[LOG] {message}")`,
  },
  2: {
    scenario: 'You are building a notification framework. Subclasses should choose which notification type to create (Email, SMS, Push), without client code knowing the concrete classes. Which pattern would you use?',
    options: {
      A: 'Abstract Factory',
      B: 'Builder',
      C: 'Factory Method',
      D: 'Prototype',
    },
    explanation: 'Factory Method declares a creation method in the factory interface and lets subclasses implement it. EmailFactory and SMSFactory can create different notifications without changing the code that sends them.',
    code: `from abc import ABC, abstractmethod

class NotificationFactory(ABC):
    @abstractmethod
    def create_notification(self) -> "Notification":
        pass

    def send(self, message: str):
        notification = self.create_notification()
        notification.deliver(message)

class EmailFactory(NotificationFactory):
    def create_notification(self):
        return EmailNotification()`,
  },
  3: {
    scenario: 'A data-sorting system must support different algorithms (BubbleSort, QuickSort, MergeSort) that can be swapped at runtime according to user preferences. How can you avoid a large if/elif statement?',
    options: {
      A: 'Template Method',
      B: 'Strategy',
      C: 'Command',
      D: 'State',
    },
    explanation: 'Strategy encapsulates each algorithm behind the same interface. Sorter delegates sorting to the selected strategy, which can be replaced at runtime without adding conditions to Sorter.',
    code: `from abc import ABC, abstractmethod

class SortStrategy(ABC):
    @abstractmethod
    def sort(self, data: list) -> list:
        pass

class QuickSort(SortStrategy):
    def sort(self, data: list) -> list:
        return sorted(data)  # simplified

class Sorter:
    def __init__(self, strategy: SortStrategy):
        self._strategy = strategy

    def set_strategy(self, strategy: SortStrategy):
        self._strategy = strategy

    def execute(self, data: list) -> list:
        return self._strategy.sort(data)`,
  },
  4: {
    scenario: 'In an e-commerce system, when an order changes state (for example, when it is shipped), several modules must react: send an email, update inventory, and notify the mobile app. How can you avoid direct coupling between the order module and the others?',
    options: {
      A: 'Mediator',
      B: 'Observer',
      C: 'Chain of Responsibility',
      D: 'Facade',
    },
    explanation: 'Observer creates a one-to-many relationship: interested modules subscribe to a subject and receive a notification when its state changes. The subject depends on the observers’ interface, not their concrete classes.',
    code: `class OrderSubject:
    def __init__(self):
        self._observers = []
        self._state = None

    def attach(self, observer):
        self._observers.append(observer)

    def notify(self):
        for observer in self._observers:
            observer.update(self._state)

    def set_state(self, state: str):
        self._state = state
        self.notify()`,
  },
  5: {
    scenario: 'You are building a beverage system for a café. Starting with a Coffee, customers should be able to add Milk, Sugar, or Whipped Cream in any combination, without creating a subclass for every possible combination. Which pattern would you use?',
    options: {
      A: 'Composite',
      B: 'Proxy',
      C: 'Decorator',
      D: 'Bridge',
    },
    explanation: 'Decorator wraps an object and implements the same interface as the component. Each wrapper adds a feature, such as a cost or ingredient, and can be combined with others without creating a subclass for every combination.',
    code: `from abc import ABC, abstractmethod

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

# Example: coffee_with_milk = MilkDecorator(Coffee())`,
  },
  6: {
    scenario: 'You are integrating a legacy payment library that exposes process_payment(amount, currency). Your system calls pay(total: float). How can you make the interfaces compatible without modifying the library?',
    options: {
      A: 'Facade',
      B: 'Adapter',
      C: 'Bridge',
      D: 'Proxy',
    },
    explanation: 'Adapter implements the interface the system expects and translates calls into the format required by an existing library. Here, pay(total) becomes process_payment(amount, currency) without changing the library.',
    code: `class LegacyPaymentGateway:
    """A legacy interface that cannot be changed."""
    def process_payment(self, amount: float, currency: str):
        print(f"Processing {amount} {currency}")

class PaymentAdapter:
    """Adapts the legacy interface to the one expected by the client."""
    def __init__(self, legacy: LegacyPaymentGateway):
        self._legacy = legacy

    def pay(self, total: float):
        self._legacy.process_payment(total, "EUR")`,
  },
  7: {
    scenario: 'You are modelling a vending machine. The behavior of insert_coin() and press_button() changes depending on its current state. How can you avoid a huge if/elif statement?',
    options: {
      A: 'Strategy',
      B: 'State',
      C: 'Command',
      D: 'Template Method',
    },
    explanation: 'State represents each condition with an object that implements the available actions. The machine delegates an action to its current state; transitions replace that state object, avoiding repeated conditions in the machine’s methods.',
    code: `class VendingMachine:
    def __init__(self):
        self.state = IdleState(self)

    def insert_coin(self):
        self.state.insert_coin()

    def press_button(self):
        self.state.press_button()

class IdleState:
    def __init__(self, machine): self.machine = machine
    def insert_coin(self):
        print("Coin accepted")
        self.machine.state = HasMoneyState(self.machine)
    def press_button(self):
        print("Insert a coin first")`,
  },
  8: {
    scenario: 'You are building a text editor. How can you undo actions such as inserting or deleting text?',
    options: {
      A: 'Memento',
      B: 'Command',
      C: 'Chain of Responsibility',
      D: 'Iterator',
    },
    explanation: 'Command represents each operation with an object containing the required data and execute() and undo() methods. The editor keeps a command history and calls undo() on the latest command to reverse the change.',
    code: `from abc import ABC, abstractmethod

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
    def run(self, command: Command):
        command.execute(); self.history.append(command)
    def undo(self):
        if self.history: self.history.pop().undo()`,
  },
};
