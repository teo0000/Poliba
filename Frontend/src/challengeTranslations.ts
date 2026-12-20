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
    explanation: 'Singleton is correct because every module needs to use the same logger. The program creates it once and reuses it.',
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
    explanation: 'Factory Method is correct because each notification type is chosen by its own class. The rest of the program does not need to know the details.',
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
    explanation: 'Strategy is correct because it lets you choose which sorting method to use without changing the rest of the program.',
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
    explanation: 'Observer is correct because when the order changes, all registered modules are notified without calling them one by one.',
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
    explanation: 'Decorator is correct because you can add ingredients to a drink without changing the basic recipe or creating a class for every combination.',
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
    explanation: 'Adapter is correct because it converts your system’s request into the format the payment library expects, without changing the library.',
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
    explanation: 'State is correct because the vending machine behaves differently depending on its situation, such as before or after a coin is inserted.',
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
    explanation: 'Command is correct because each change is saved as an action. The editor can then undo the latest action and restore the text.',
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
