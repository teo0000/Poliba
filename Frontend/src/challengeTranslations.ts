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
      A: 'Factory Method — creates different logger instances',
      B: 'Singleton — guarantees a single shared instance',
      C: 'Prototype — clones an existing logger',
      D: 'Builder — constructs the logger step by step',
    },
    explanation: 'Singleton ensures that a class has only one instance and provides a global access point to it. The __new__ method checks whether _instance is None: it creates the object only on the first access and returns the same object thereafter. Use this pattern sparingly, since it introduces global coupling; common examples include logging, configuration, and connection pools.',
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
      A: 'Abstract Factory — creates families of related objects',
      B: 'Builder — constructs complex objects step by step',
      C: 'Factory Method — delegates object creation to subclasses',
      D: 'Prototype — clones existing objects',
    },
    explanation: 'Factory Method defines an interface for creating an object while leaving subclasses to decide which concrete class to instantiate. The abstract create_notification() method is the factory method: each subclass, such as EmailFactory or SMSFactory, implements it differently. Client code depends on the abstraction, supporting the Open/Closed Principle.',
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
      A: 'Template Method — defines an algorithm skeleton in a superclass',
      B: 'Strategy — encapsulates interchangeable algorithms',
      C: 'Command — encapsulates requests as objects',
      D: 'State — changes behavior when the state changes',
    },
    explanation: 'Strategy defines a family of algorithms, encapsulates each one, and makes them interchangeable. The context (Sorter) delegates execution to the current strategy without knowing its implementation details. Adding MergeSort then requires a new strategy rather than changes to Sorter, supporting the Open/Closed Principle.',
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
      A: 'Mediator — a central object coordinates communication',
      B: 'Observer — a subject automatically notifies its observers',
      C: 'Chain of Responsibility — passes a request along a chain',
      D: 'Facade — simplifies a complex interface',
    },
    explanation: 'Observer (also known as Publish-Subscribe) defines a one-to-many dependency: when the subject changes state, all registered observers are notified automatically. The subject does not need to know the concrete observer classes, only their interface. This is the basis of event systems, reactive frameworks, and the WebSocket updates used by this project.',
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
      A: 'Composite — treats individual objects and compositions uniformly',
      B: 'Proxy — controls access to another object',
      C: 'Decorator — dynamically adds responsibilities',
      D: 'Bridge — separates abstraction from implementation',
    },
    explanation: 'Decorator wraps an object to add behavior dynamically without modifying it or relying on multiple inheritance. Each decorator implements the same interface as the component and holds a reference to it. MilkDecorator(Coffee()) adds milk without changing Coffee. Python decorators such as @property use a related wrapping idea.',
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
      A: 'Facade — provides a simplified interface',
      B: 'Adapter — converts one class interface into another',
      C: 'Bridge — separates abstraction from implementation',
      D: 'Proxy — adds access control',
    },
    explanation: 'Adapter converts a class interface into another interface expected by the client. It is useful for integrating legacy code, third-party libraries, or external APIs without modifying them, and supports the Open/Closed Principle. Like a travel plug adapter, it makes incompatible interfaces work together.',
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
    scenario: 'You are modelling a vending machine with states IDLE, HAS_MONEY, and DISPENSING. The behavior of insert_coin() and press_button() changes depending on the current state. How can you avoid a huge if/elif statement?',
    options: {
      A: 'Strategy — interchangeable algorithms for the same context',
      B: 'State — behavior changes when the internal state changes',
      C: 'Command — encapsulates actions as objects',
      D: 'Template Method — fixed algorithm skeleton with variable steps',
    },
    explanation: 'The State pattern lets an object change its behavior when its internal state changes, as if its class had changed. Each state is a separate class with the same interface. The context delegates to its current state, which can transition to another state. In this project, the match also follows the states WAITING → RUNNING → FINISHED, although it uses a state machine rather than the classic class-based GoF implementation.',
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
    scenario: 'You are building a text editor with Undo/Redo operations such as TypeText, DeleteText, and FormatBold. How can you structure the code to support undoing operations?',
    options: {
      A: 'Memento — saves and restores an object’s internal state',
      B: 'Command — encapsulates requests as objects that can support undo/redo',
      C: 'Chain of Responsibility — chains request handlers',
      D: 'Iterator — accesses collection elements sequentially',
    },
    explanation: 'Command encapsulates a request as an object, making it possible to parameterize clients, queue or log operations, and support undo/redo. A command history can store the operations and call undo() on the latest one. CQRS, used architecturally in this project, also represents operations as commands, but it is not the same as implementing the classic GoF Command pattern.',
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
